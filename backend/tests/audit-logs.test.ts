import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({ prisma: {} }));

import { buildAuditLogWhere } from "../src/modules/audit-logs/audit-logs.service";

describe("buildAuditLogWhere", () => {
  it("returns empty filter when no options are provided", () => {
    expect(buildAuditLogWhere()).toEqual({});
  });

  it("builds full-day UTC+7 range when date is YYYY-MM-DD", () => {
    const where = buildAuditLogWhere({ date: "2026-12-20" });
    expect(where.createdAt?.gte?.toISOString()).toBe("2026-12-19T17:00:00.000Z");
    expect(where.createdAt?.lte?.toISOString()).toBe("2026-12-20T16:59:59.999Z");
  });

  it("builds from/to range and action filter", () => {
    const where = buildAuditLogWhere({
      from: "2026-12-01",
      to: "2026-12-20",
      action: "LOGIN",
    });
    expect(where.action).toBe("LOGIN");
    expect(where.createdAt?.gte?.toISOString()).toBe("2026-11-30T17:00:00.000Z");
    expect(where.createdAt?.lte?.toISOString()).toBe("2026-12-20T16:59:59.999Z");
  });

  it("throws 400 when from > to or date is invalid", () => {
    expect(() =>
      buildAuditLogWhere({ from: "2026-12-21", to: "2026-12-20" }),
    ).toThrow(/lớn hơn/);

    expect(() => buildAuditLogWhere({ from: "not-a-date" })).toThrow(/không hợp lệ/);
  });
});
