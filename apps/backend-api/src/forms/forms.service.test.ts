import { Prisma } from "@taskedin/database/client";
import { describe, expect, it, vi } from "vitest";
import type { AuditService } from "../audit/audit.service.js";
import { classifyPublicMutation } from "../common/cache/public-content-mutation.js";
import type { PrismaService } from "../database/prisma.service.js";
import { FormsService } from "./forms.service.js";

const type = { key: "demo_request", labelAr: "طلب تجربة", labelEn: "Demo", ordering: 4 };
const updatedAt = "2026-12-15T09:10:15.012Z";
const row = { ...type, id: "demo", updatedAt: new Date(updatedAt), isActive: true };

function requestTypes() {
  const tx = {
    requestType: {
      create: vi.fn().mockResolvedValue(row),
      findUnique: vi.fn().mockResolvedValue(row),
      update: vi.fn().mockResolvedValue(row)
    },
    pricingPlan: { count: vi.fn().mockResolvedValue(0) }
  };
  const db = { $transaction: vi.fn((write) => write(tx)) };
  const audit = { write: vi.fn() };
  const service = new FormsService(
    db as unknown as PrismaService,
    audit as unknown as AuditService
  );
  return { service, audit, tx, db };
}

describe("Request type mutations", () => {
  it("saves the order and audit identity in one transaction", async () => {
    const { service, tx, audit } = requestTypes();
    await expect(service.createRequestType(type, "staff")).resolves.toEqual(row);
    expect(tx.requestType.create).toHaveBeenCalledWith({ data: type });
    expect(audit.write).toHaveBeenCalledWith(
      {
        actorId: "staff",
        action: "request_type.create",
        entityType: "RequestType",
        entityId: "demo"
      },
      tx
    );
  });

  it("does not acknowledge a write if audit fails", async () => {
    const { service, audit } = requestTypes();
    audit.write.mockRejectedValueOnce(new Error("Audit unavailable"));
    await expect(service.createRequestType(type)).rejects.toThrow("Audit unavailable");
  });

  it("uses the timestamp only as an atomic precondition", async () => {
    const { service, tx, audit, db } = requestTypes();
    const changes = { ...type, ordering: 0, isActive: false };
    await service.updateRequestType(row.id, { ...changes, updatedAt }, "staff");
    expect(tx.requestType.update).toHaveBeenCalledWith({
      where: { id: row.id, updatedAt: row.updatedAt },
      data: changes
    });
    expect(db.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: "Serializable"
    });
    expect(audit.write).toHaveBeenCalledWith(
      {
        actorId: "staff",
        action: "request_type.update",
        entityType: "RequestType",
        entityId: row.id
      },
      tx
    );
  });

  it("accepts older clients and unchanged legacy keys, but rejects invalid renames", async () => {
    const { service, tx } = requestTypes();
    tx.requestType.findUnique.mockResolvedValue({ ...row, key: "Old.Key" });
    await service.updateRequestType(row.id, { ...type, key: "Old.Key" });
    await expect(
      service.updateRequestType(row.id, { ...type, key: "New.Key" })
    ).rejects.toMatchObject({
      status: 400,
      response: { code: "VALIDATION_FAILED" }
    });
    expect(tx.requestType.update).toHaveBeenCalledTimes(1);
  });

  it("rejects stale form values or missing rows before writing", async () => {
    const { service, tx, audit } = requestTypes();
    await expect(
      service.updateRequestType(row.id, {
        ...type,
        updatedAt: "2026-12-15T09:10:15.011Z"
      })
    ).rejects.toMatchObject({ status: 409, response: { code: "REQUEST_TYPE_STALE" } });
    tx.requestType.findUnique.mockResolvedValueOnce(null);
    await expect(service.updateRequestType(row.id, type)).rejects.toMatchObject({ status: 404 });
    expect(tx.requestType.update).not.toHaveBeenCalled();
    expect(audit.write).not.toHaveBeenCalled();
  });

  it.each([
    ["P2002", "REQUEST_TYPE_KEY_TAKEN"],
    ["P2025", "REQUEST_TYPE_STALE"],
    ["P2034", "REQUEST_TYPE_STALE"]
  ])("maps a database race %s to a safe conflict", async (code, expected) => {
    const { service, tx, audit } = requestTypes();
    const failure = new Prisma.PrismaClientKnownRequestError("private data", {
      code,
      clientVersion: "6.11.1"
    });
    tx.requestType.update.mockRejectedValueOnce(failure);
    await expect(service.updateRequestType(row.id, { ...type, updatedAt })).rejects.toMatchObject({
      status: 409,
      response: { code: expected, message: expect.not.stringContaining("private data") }
    });
    expect(audit.write).not.toHaveBeenCalled();
  });

  it("protects the default quote type and types used by quote plans", async () => {
    const { service, tx, audit } = requestTypes();
    tx.requestType.findUnique.mockResolvedValue({ ...row, key: "pricing_quote" });
    for (const change of [{ key: "pricing_quote", isActive: false }, { key: "rename" }]) {
      await expect(service.updateRequestType(row.id, { ...type, ...change })).rejects.toMatchObject(
        {
          status: 409,
          response: { code: "REQUEST_TYPE_RESERVED" }
        }
      );
    }
    tx.requestType.findUnique.mockResolvedValue(row);
    tx.pricingPlan.count.mockResolvedValue(1);
    await expect(
      service.updateRequestType(row.id, { ...type, isActive: false })
    ).rejects.toMatchObject({
      status: 409,
      response: { code: "REQUEST_TYPE_LINKED" }
    });
    expect(tx.requestType.update).not.toHaveBeenCalled();
    expect(audit.write).not.toHaveBeenCalled();
  });

  it("invalidates the public request type collection after either mutation", () => {
    for (const [method, path] of [
      ["POST", ""],
      ["PATCH", "/demo"]
    ]) {
      expect(classifyPublicMutation(method, "/api/v1/forms/request-types" + path)).toMatchObject({
        scope: "collections",
        collections: ["requestTypes"]
      });
    }
  });
});

describe("FormsService CSV export", () => {
  it("neutralizes spreadsheet formulas before applying CSV quoting", async () => {
    const prisma = {
      formSubmission: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: "submission-1",
            fullName: '=HYPERLINK("https://attacker.example")',
            companyName: "+SUM(1,1)",
            email: "-2+3@example.test",
            phone: " @malicious",
            country: "EG",
            city: "Cairo",
            requestType: { key: "demo" },
            status: "NEW",
            odooSyncStatus: "PENDING",
            _count: { odooLogs: 1 },
            createdAt: new Date("2026-10-07T06:00:00.000Z")
          }
        ])
      }
    };
    const service = new FormsService(
      prisma as unknown as PrismaService,
      { write: vi.fn() } as unknown as AuditService
    );

    const csv = await service.exportSubmissionsCsv();
    expect(csv).toContain("SIMULATION_PENDING");
    expect(prisma.formSubmission.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { odooTest: false, quoteStatus: null } })
    );

    expect(csv).toContain('"\'=HYPERLINK(""https://attacker.example"")"');
    expect(csv).toContain('"\'+SUM(1,1)"');
    expect(csv).toContain('"\'-2+3@example.test"');
    expect(csv).toContain('"\' @malicious"');
    expect(csv).not.toContain('\n"=HYPERLINK');
  });
});
