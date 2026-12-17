import { lstat, readFile } from "node:fs/promises";
import { isAbsolute } from "node:path";
import { z } from "zod";

// Only a deliberately separate, non-secret receipt can be mounted into the API.
const receipt = z.strictObject({
  checkedAt: z.iso.datetime(),
  scheduleUtc: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
    .nullable(),
  retention: z.number().int().positive().max(365).nullable(),
  restoredAt: z.iso.datetime().nullable(),
  items: z
    .array(
      z.strictObject({
        at: z.iso.datetime(),
        database: z.number().int().nonnegative(),
        media: z.number().int().nonnegative(),
        complete: z.boolean(),
        verified: z.boolean().nullable()
      })
    )
    .max(100)
});
export async function backupStatus(path = process.env.TASKEDIN_BACKUP_STATUS_FILE) {
  if (!path) return { state: "unconfigured" };
  try {
    if (!isAbsolute(path)) throw new Error();
    const file = await lstat(path);
    if (!file.isFile() || file.size > 65536) throw new Error();
    const data = receipt.parse(JSON.parse(await readFile(path, "utf8")));
    const age = Date.now() - Date.parse(data.checkedAt);
    if (
      age < -300000 ||
      (data.restoredAt && Date.parse(data.restoredAt) > Date.parse(data.checkedAt)) ||
      data.items.some(
        (i) => Date.parse(i.at) > Date.parse(data.checkedAt) || (i.verified && !i.complete)
      )
    )
      throw new Error();
    const items = data.items.sort((a, b) => b.at.localeCompare(a.at));
    const state =
      age > 36 * 3600000
        ? "stale"
        : !items.length
          ? "empty"
          : items[0]?.verified === false
            ? "corrupt"
            : !items[0]?.complete
              ? "incomplete"
              : Date.now() - Date.parse(items[0].at) > 36 * 3600000
                ? "overdue"
                : items[0].verified
                  ? "verified"
                  : "recorded";
    return { ...data, items, state };
  } catch {
    return { state: "unavailable" };
  }
}
