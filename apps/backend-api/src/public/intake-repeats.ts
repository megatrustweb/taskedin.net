import { ConflictException } from "@nestjs/common";
import type { Prisma } from "@taskedin/database/client";
import { createHash } from "node:crypto";

type Tx = Prisma.TransactionClient;
type Intent = { idempotencyKey: string; fingerprint: string; dedupeHash: string };
type Original = { id: string; createdAt: Date };

export const formReceipt = { id: true, status: true, odooSyncStatus: true } as const;
export const popupReceipt = { id: true, status: true, createdAt: true } as const;

// Customer identity alone never collapses distinct messages, campaigns, plans or routes.
export function intakeHash(
  source: "contact" | "quote" | "popup",
  contact: { email: string; phone?: string },
  fields: readonly (string | number | undefined | null | string[])[]
) {
  return createHash("sha256")
    .update(
      JSON.stringify([
        source,
        contact.email.trim().toLowerCase(),
        contact.phone?.replace(/[\s().-]/gu, "") || "",
        ...fields.map((field) =>
          typeof field === "string" ? field.normalize("NFC").trim() : field
        )
      ])
    )
    .digest("hex");
}

// Take the request-key lock first, then the content lock, always in disjoint namespaces.
// Each lookup after a wait needs a fresh READ COMMITTED snapshot. A lock collision can
// only serialize two transactions: comparisons below always use the full key or hash.
async function lock(tx: Tx, namespace: number, value: string) {
  const key = createHash("sha256").update(value).digest().readInt32BE();
  const [row] = await tx.$queryRaw<{ now: Date }[]>`
    SELECT clock_timestamp() AS "now"
    FROM pg_advisory_xact_lock(${namespace}::integer, ${key}::integer)
  `;
  return row!.now;
}

// A new request ID that previously coalesced into another submission is a permanent
// alias. Its retry must not increment the repeat counter, even after the window expires.
export async function lockIntake(tx: Tx, intent: Pick<Intent, "idempotencyKey" | "fingerprint">) {
  await lock(tx, 10746, intent.idempotencyKey);
  const alias = await tx.intakeRepeat.findUnique({
    where: { idempotencyKey: intent.idempotencyKey },
    select: {
      fingerprint: true,
      formSubmission: { select: formReceipt },
      popupLeadSubmission: { select: popupReceipt }
    }
  });
  if (alias && alias.fingerprint !== intent.fingerprint)
    throw new ConflictException("Request key conflict.");
  return alias;
}

async function windowFor(tx: Tx, { dedupeHash }: Intent) {
  const now = await lock(tx, 10747, dedupeHash);
  const { dedupeMinutes, repeatHours } = await tx.odooSettings.findUniqueOrThrow({
    where: { id: "odoo" },
    select: { dedupeMinutes: true, repeatHours: true }
  });
  const short = dedupeMinutes * 60_000;
  const length = Math.max(short, repeatHours * 3_600_000);
  if (!length) return;
  return {
    now,
    short,
    where: { dedupeHash, createdAt: { gt: new Date(now.getTime() - length) } },
    orderBy: { createdAt: "desc" } as const
  };
}

async function record(
  tx: Tx,
  { idempotencyKey, fingerprint }: Intent,
  { now, short }: NonNullable<Awaited<ReturnType<typeof windowFor>>>,
  source: "form" | "popup",
  original: Original
) {
  const mode = now.getTime() - original.createdAt.getTime() < short ? "SHORT" : "REPEAT";
  const where = { id: original.id };
  await tx.intakeRepeat.create({
    data: {
      idempotencyKey,
      fingerprint,
      mode,
      createdAt: now,
      ...(source === "form"
        ? { formSubmissionId: original.id }
        : { popupLeadSubmissionId: original.id })
    }
  });
  if (mode === "SHORT") return;
  const data = { repeatCount: { increment: 1 }, lastRepeatAt: now };
  const select = { id: true };
  if (source === "form") await tx.formSubmission.update({ where, data, select });
  else await tx.popupLeadSubmission.update({ where, data, select });
}

export async function repeatedForm(tx: Tx, intent: Intent) {
  const window = await windowFor(tx, intent);
  if (!window) return;
  const { where, orderBy } = window;
  const row = await tx.formSubmission.findFirst({
    where: { ...where, odooTest: false },
    orderBy,
    select: { ...formReceipt, createdAt: true }
  });
  if (!row) return;
  await record(tx, intent, window, "form", row);
  return { id: row.id, status: row.status, odooSyncStatus: row.odooSyncStatus };
}

export async function repeatedPopup(tx: Tx, intent: Intent) {
  const window = await windowFor(tx, intent);
  if (!window) return;
  const { where, orderBy } = window;
  const row = await tx.popupLeadSubmission.findFirst({ where, orderBy, select: popupReceipt });
  if (!row) return;
  await record(tx, intent, window, "popup", row);
  return row;
}
