import { describe, it, expect, vi } from "vitest";
import { ActivityScope, UserRole } from "@prisma/client";

vi.mock("@/lib/prisma", () => ({ prisma: {} }));
vi.mock("@/common/filters/api-error", () => ({
  ApiError: class ApiError extends Error {},
}));

import { buildActivityRecipientWhere } from "../src/modules/notifications/notifications.service";

describe("buildActivityRecipientWhere", () => {
  it("targets all active users (except actor) for UNIT activities", () => {
    const where = buildActivityRecipientWhere(
      {
        scopeType: ActivityScope.UNIT,
        branchId: null,
        teamId: null,
        picPersonId: null,
      },
      "actor-1",
    );

    expect(where).toEqual({
      isActive: true,
      id: { not: "actor-1" },
    });
  });

  it("targets unit-level roles, branch users, and PIC for BRANCH activities", () => {
    const where = buildActivityRecipientWhere(
      {
        scopeType: ActivityScope.BRANCH,
        branchId: "branch-thieu-nam",
        teamId: null,
        picPersonId: "person-pic",
      },
      "actor-1",
    );

    expect(where).toEqual({
      isActive: true,
      id: { not: "actor-1" },
      OR: [
        {
          role: {
            in: [
              UserRole.ADMIN,
              UserRole.GIA_TRUONG,
              UserRole.BAN_THUONG_VU,
            ],
          },
        },
        { branchId: "branch-thieu-nam" },
        { personId: "person-pic" },
      ],
    });
  });

  it("targets unit-level roles, branch leaders, team users, and PIC for TEAM activities", () => {
    const where = buildActivityRecipientWhere({
      scopeType: ActivityScope.TEAM,
      branchId: "branch-oanh-vu",
      teamId: "team-1",
      picPersonId: null,
    });

    expect(where).toEqual({
      isActive: true,
      OR: [
        {
          role: {
            in: [
              UserRole.ADMIN,
              UserRole.GIA_TRUONG,
              UserRole.BAN_THUONG_VU,
            ],
          },
        },
        { teamId: "team-1" },
        { branchId: "branch-oanh-vu", teamId: null },
      ],
    });
  });
});
