import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  mockFindUnique,
  mockUserUpdate,
  mockPersonUpdate,
  mockNotificationCreate,
  mockTransaction,
  mockRecordAuditLog,
} = vi.hoisted(() => ({
  mockFindUnique: vi.fn(),
  mockUserUpdate: vi.fn(),
  mockPersonUpdate: vi.fn(),
  mockNotificationCreate: vi.fn(),
  mockTransaction: vi.fn(),
  mockRecordAuditLog: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: {
      findUnique: mockFindUnique,
    },
    $transaction: mockTransaction,
  },
  getDbProviderSafe: () => "postgres",
}));

vi.mock("@/common/decorators/audit", () => ({
  recordAuditLog: mockRecordAuditLog,
}));

import {
  removeUserAvatarSchema,
  updateProfileSchema,
} from "../src/common/validators/schemas";
import { updateProfile } from "../src/modules/auth/auth.service";
import { removeUserAvatar } from "../src/modules/users/users.service";

describe("updateProfileSchema avatarUrl validation", () => {
  it("accepts valid image data URLs, http(s) URLs, empty string, and null", () => {
    expect(
      updateProfileSchema.parse({
        avatarUrl: "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQ==",
      }),
    ).toEqual({
      avatarUrl: "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQ==",
    });

    expect(
      updateProfileSchema.parse({
        avatarUrl: "https://example.com/avatar.png",
      }),
    ).toEqual({
      avatarUrl: "https://example.com/avatar.png",
    });

    expect(updateProfileSchema.parse({ avatarUrl: null })).toEqual({
      avatarUrl: null,
    });

    expect(updateProfileSchema.parse({ avatarUrl: "" })).toEqual({
      avatarUrl: "",
    });
  });

  it("rejects invalid avatarUrl formats and oversized payloads", () => {
    expect(() =>
      updateProfileSchema.parse({ avatarUrl: "javascript:alert(1)" }),
    ).toThrow();

    expect(() =>
      updateProfileSchema.parse({
        avatarUrl: "data:text/html;base64,PHNjcmlwdD4=",
      }),
    ).toThrow();

    const oversized = `data:image/png;base64,${"A".repeat(500_000)}`;
    expect(() =>
      updateProfileSchema.parse({ avatarUrl: oversized }),
    ).toThrow();
  });
});

describe("updateProfile avatarUrl service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRecordAuditLog.mockResolvedValue(undefined);
    mockTransaction.mockImplementation(async (cb) =>
      cb({
        user: { update: mockUserUpdate },
        person: { update: mockPersonUpdate },
        notification: { create: mockNotificationCreate },
      }),
    );
  });

  it("updates avatarUrl without requiring fullName", async () => {
    const dataUrl = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQ==";
    mockFindUnique
      .mockResolvedValueOnce({
        id: "user_1",
        personId: null,
        isActive: true,
        username: "nguyen_a",
        fullName: "Nguyễn Văn A",
      })
      .mockResolvedValueOnce({
        id: "user_1",
        username: "nguyen_a",
        fullName: "Nguyễn Văn A",
        avatarUrl: dataUrl,
        role: "DOAN_SINH",
        branchId: null,
        teamId: null,
        personId: null,
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
        branch: null,
        team: null,
        person: null,
      });

    const result = await updateProfile("user_1", { avatarUrl: dataUrl });

    expect(mockUserUpdate).toHaveBeenCalledWith({
      where: { id: "user_1" },
      data: { avatarUrl: dataUrl },
    });
    expect(result.avatarUrl).toBe(dataUrl);
  });

  it("clears avatarUrl when null is passed", async () => {
    mockFindUnique
      .mockResolvedValueOnce({
        id: "user_1",
        personId: null,
        isActive: true,
        username: "nguyen_a",
        fullName: "Nguyễn Văn A",
      })
      .mockResolvedValueOnce({
        id: "user_1",
        username: "nguyen_a",
        fullName: "Nguyễn Văn A",
        avatarUrl: null,
        role: "DOAN_SINH",
        branchId: null,
        teamId: null,
        personId: null,
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
        branch: null,
        team: null,
        person: null,
      });

    const result = await updateProfile("user_1", { avatarUrl: null });

    expect(mockUserUpdate).toHaveBeenCalledWith({
      where: { id: "user_1" },
      data: { avatarUrl: null },
    });
    expect(result.avatarUrl).toBeNull();
  });
});

describe("removeUserAvatar (admin)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRecordAuditLog.mockResolvedValue(undefined);
    mockTransaction.mockImplementation(async (cb) =>
      cb({
        user: { update: mockUserUpdate },
        person: { update: mockPersonUpdate },
        notification: { create: mockNotificationCreate },
      }),
    );
  });

  it("validates non-empty deletion reason", () => {
    expect(removeUserAvatarSchema.parse({ reason: "  Ảnh không phù hợp  " })).toEqual({
      reason: "Ảnh không phù hợp",
    });
    expect(() => removeUserAvatarSchema.parse({ reason: "   " })).toThrow();
  });

  it("clears user avatar, notifies user with reason, and records audit log", async () => {
    mockFindUnique.mockResolvedValueOnce({
      id: "user_2",
      username: "doan_sinh_1",
      fullName: "Đoàn Sinh A",
      role: "DOAN_SINH",
      avatarUrl: "data:image/jpeg;base64,/9j/4AAQ==",
    });

    const result = await removeUserAvatar("user_2", "Vi phạm nội quy", {
      id: "admin_1",
      username: "admin",
      fullName: "Quản trị viên",
      role: "ADMIN",
      branchId: null,
      teamId: null,
      personId: null,
    });

    expect(mockUserUpdate).toHaveBeenCalledWith({
      where: { id: "user_2" },
      data: { avatarUrl: null },
    });
    expect(mockNotificationCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: "user_2",
        title: "Ảnh đại diện đã bị xóa",
        message: expect.stringContaining("Vi phạm nội quy"),
      }),
    });
    expect(mockRecordAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: "admin_1",
        action: "REMOVE_USER_AVATAR",
        entityId: "user_2",
        details: { username: "doan_sinh_1", reason: "Vi phạm nội quy" },
      }),
    );
    expect(result.avatarUrl).toBeNull();
  });
});
