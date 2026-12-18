import { describe, it, expect, vi, beforeEach } from "vitest";

const findManyMock = vi.fn();

vi.mock("@/lib/prisma", () => ({
  prisma: { user: { findMany: (...args: unknown[]) => findManyMock(...args) } },
}));

import { buildBaseUsername, generateUniqueUsername } from "../src/common/utils/username";

describe("buildBaseUsername", () => {
  it("builds firstName + initials for Vietnamese names with diacritics and Đ", () => {
    expect(buildBaseUsername("Trần Đức Minh")).toBe("minhtd");
    expect(buildBaseUsername("Nguyễn Thị Thanh Hương")).toBe("huongntt");
    expect(buildBaseUsername("Lê Văn An")).toBe("anlv");
    expect(buildBaseUsername("Đặng Quốc Bảo")).toBe("baodq");
  });

  it("handles extra whitespace and single-word names", () => {
    expect(buildBaseUsername("  Trần   Đức   Minh  ")).toBe("minhtd");
    expect(buildBaseUsername("Minh")).toBe("minh");
  });

  it("falls back to code when fullName has no alphanumeric characters", () => {
    expect(buildBaseUsername("   ", "DS001")).toBe("ds001");
  });
});

describe("generateUniqueUsername", () => {
  beforeEach(() => {
    findManyMock.mockReset();
  });

  it("returns base username when not taken", async () => {
    findManyMock.mockResolvedValue([]);
    await expect(generateUniqueUsername("Trần Đức Minh")).resolves.toBe("minhtd");
  });

  it("appends incrementing number starting from 2 on collision", async () => {
    findManyMock.mockResolvedValue([{ username: "minhtd" }]);
    await expect(generateUniqueUsername("Trần Đức Minh")).resolves.toBe("minhtd2");

    findManyMock.mockResolvedValue([{ username: "minhtd" }, { username: "minhtd2" }]);
    await expect(generateUniqueUsername("Trần Đức Minh")).resolves.toBe("minhtd3");
  });
});
