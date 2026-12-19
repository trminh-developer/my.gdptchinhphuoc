import { describe, it, expect, vi, beforeEach } from "vitest";

const findManyMock = vi.fn();

vi.mock("@/lib/prisma", () => ({
  prisma: { user: { findMany: (...args: unknown[]) => findManyMock(...args) } },
}));

import {
  buildBaseUsername,
  generateUniqueUsername,
  resolveUpdatedUsername,
} from "../src/common/utils/username";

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

  it("passes excludeUserId filter when provided", async () => {
    findManyMock.mockResolvedValue([]);
    await generateUniqueUsername("Trần Duy Minh", undefined, { excludeUserId: "u1" });
    expect(findManyMock).toHaveBeenCalledWith({
      where: {
        username: { startsWith: "minhtd" },
        id: { not: "u1" },
      },
      select: { username: true },
    });
  });
});

describe("resolveUpdatedUsername", () => {
  beforeEach(() => {
    findManyMock.mockReset();
  });

  it("returns undefined when fullName is unchanged or empty or user is admin", async () => {
    await expect(
      resolveUpdatedUsername({
        currentUsername: "minhtd",
        currentFullName: "Trần Đức Minh",
        nextFullName: "  Trần Đức Minh  ",
        userId: "u1",
      }),
    ).resolves.toBeUndefined();

    await expect(
      resolveUpdatedUsername({
        currentUsername: "admin",
        currentFullName: "Quản trị viên",
        nextFullName: "Nguyễn Văn A",
        userId: "u0",
      }),
    ).resolves.toBeUndefined();

    expect(findManyMock).not.toHaveBeenCalled();
  });

  it("generates a new unique username when fullName changes", async () => {
    findManyMock.mockResolvedValue([]);
    await expect(
      resolveUpdatedUsername({
        currentUsername: "minhtd",
        currentFullName: "Trần Đức Minh",
        nextFullName: "Nguyễn Hoàng Nam",
        userId: "u1",
      }),
    ).resolves.toBe("namnh");
  });

  it("regenerates username when currentUsername is out of sync with fullName", async () => {
    findManyMock.mockResolvedValue([]);
    await expect(
      resolveUpdatedUsername({
        currentUsername: "duyenttm",
        currentFullName: "Hồ Thị Mỹ Duyên",
        nextFullName: "Hồ Thị Mỹ Duyên",
        userId: "u2",
      }),
    ).resolves.toBe("duyenhtm");
  });
});
