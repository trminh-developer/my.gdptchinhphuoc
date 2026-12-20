import { describe, expect, it, vi } from "vitest";
import { ActivityStatus } from "@prisma/client";

vi.mock("@/lib/prisma", () => ({ prisma: {} }));

import { resolveActivityStatus } from "../src/modules/activities/activities.service";

describe("resolveActivityStatus", () => {
  const start = "2026-12-20T05:00:00.000Z";
  const end = "2026-12-20T07:00:00.000Z";

  it("keeps PLANNED before startTime", () => {
    const now = new Date("2026-12-20T04:59:00.000Z");
    expect(resolveActivityStatus(ActivityStatus.PLANNED, start, end, now)).toBe(
      ActivityStatus.PLANNED,
    );
  });

  it("transitions PLANNED to ONGOING at exact startTime and before endTime", () => {
    const atStart = new Date("2026-12-20T05:00:00.000Z");
    expect(resolveActivityStatus(ActivityStatus.PLANNED, start, end, atStart)).toBe(
      ActivityStatus.ONGOING,
    );

    const mid = new Date("2026-12-20T06:00:00.000Z");
    expect(resolveActivityStatus(ActivityStatus.PLANNED, start, end, mid)).toBe(
      ActivityStatus.ONGOING,
    );
  });

  it("transitions PLANNED and ONGOING to COMPLETED at/after endTime", () => {
    const atEnd = new Date("2026-12-20T07:00:00.000Z");
    expect(resolveActivityStatus(ActivityStatus.PLANNED, start, end, atEnd)).toBe(
      ActivityStatus.COMPLETED,
    );
    expect(resolveActivityStatus(ActivityStatus.ONGOING, start, end, atEnd)).toBe(
      ActivityStatus.COMPLETED,
    );
  });

  it("uses 2-hour default window when endTime is omitted", () => {
    const withinWindow = new Date("2026-12-20T06:30:00.000Z");
    const afterWindow = new Date("2026-12-20T07:00:00.000Z");
    expect(resolveActivityStatus(ActivityStatus.PLANNED, start, null, withinWindow)).toBe(
      ActivityStatus.ONGOING,
    );
    expect(resolveActivityStatus(ActivityStatus.ONGOING, start, null, afterWindow)).toBe(
      ActivityStatus.COMPLETED,
    );
  });

  it("never overrides CANCELLED", () => {
    const afterEnd = new Date("2026-12-20T08:00:00.000Z");
    expect(resolveActivityStatus(ActivityStatus.CANCELLED, start, end, afterEnd)).toBe(
      ActivityStatus.CANCELLED,
    );
  });
});
