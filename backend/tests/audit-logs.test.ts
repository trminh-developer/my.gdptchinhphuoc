import { beforeEach, describe, expect, it, vi } from "vitest";

const { findManyMock, countMock } = vi.hoisted(() => ({
  findManyMock: vi.fn(),
  countMock: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    auditLog: {
      findMany: findManyMock,
      count: countMock,
    },
  },
}));

import {
  buildAuditLogWhere,
  listAuditLogs,
} from "../src/modules/audit-logs/audit-logs.service";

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

describe("listAuditLogs", () => {
  beforeEach(() => {
    findManyMock.mockReset();
    countMock.mockReset();
  });

  it("returns paginated items with actual total count", async () => {
    const fakeItems = [{ id: "1" }, { id: "2" }];
    findManyMock.mockResolvedValue(fakeItems);
    countMock.mockResolvedValue(425);

    const result = await listAuditLogs({ limit: 50, page: 3, from: "2026-12-01" });

    expect(findManyMock).toHaveBeenCalledWith(
      expect.objectContaining({
        take: 50,
        skip: 100,
        orderBy: { createdAt: "desc" },
      }),
    );
    expect(countMock).toHaveBeenCalledWith({
      where: expect.objectContaining({
        createdAt: expect.objectContaining({ gte: expect.any(Date) }),
      }),
    });
    expect(result).toEqual({
      items: fakeItems,
      total: 425,
      page: 3,
      limit: 50,
      totalPages: 9,
    });
  });

  it("clamps limit to 200 and page to 1", async () => {
    findManyMock.mockResolvedValue([]);
    countMock.mockResolvedValue(0);

    const result = await listAuditLogs({ limit: 999, page: 0 });

    expect(findManyMock).toHaveBeenCalledWith(
      expect.objectContaining({ take: 200, skip: 0 }),
    );
    expect(result).toEqual({
      items: [],
      total: 0,
      page: 1,
      limit: 200,
      totalPages: 1,
    });
  });
});
