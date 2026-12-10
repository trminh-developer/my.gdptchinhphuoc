import { describe, it, expect } from "vitest";
import { prisma } from "../src/lib/prisma";

describe("GDPT Organizational Structure & Seed Verification", () => {
  it("should have 1 organization, 5 branches, and 20 teams", async () => {
    const orgCount = await prisma.organization.count();
    const branchCount = await prisma.branch.count();
    const teamCount = await prisma.team.count();

    expect(orgCount).toBe(1);
    expect(branchCount).toBe(5);
    expect(teamCount).toBe(20);
  });

  it("should have exactly 4 teams per branch", async () => {
    const branches = await prisma.branch.findMany({
      include: { _count: { select: { teams: true } } },
    });
    expect(branches).toHaveLength(5);
    for (const b of branches) {
      expect(b._count.teams).toBe(4);
    }
  });
});
