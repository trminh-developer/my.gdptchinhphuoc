import { describe, expect, it, vi } from "vitest";
import { AttendanceStatus } from "@prisma/client";

vi.mock("@/lib/prisma", () => ({ prisma: {} }));

import { resolveQrAttendanceStatus } from "../src/modules/attendance/attendance.service";

describe("resolveQrAttendanceStatus", () => {
  const startTime = "2026-12-20T05:00:00.000Z";

  it("marks PRESENT when checking in before startTime", () => {
    const now = new Date("2026-12-20T04:55:00.000Z");
    expect(resolveQrAttendanceStatus(startTime, now)).toBe(AttendanceStatus.PRESENT);
  });

  it("marks PRESENT within 10 minutes after startTime (inclusive)", () => {
    const atStart = new Date("2026-12-20T05:00:00.000Z");
    const atTenMin = new Date("2026-12-20T05:10:00.000Z");
    expect(resolveQrAttendanceStatus(startTime, atStart)).toBe(AttendanceStatus.PRESENT);
    expect(resolveQrAttendanceStatus(startTime, atTenMin)).toBe(AttendanceStatus.PRESENT);
  });

  it("marks LATE when checking in more than 10 minutes after startTime", () => {
    const overTenMin = new Date("2026-12-20T05:10:01.000Z");
    expect(resolveQrAttendanceStatus(startTime, overTenMin)).toBe(AttendanceStatus.LATE);
  });
});
