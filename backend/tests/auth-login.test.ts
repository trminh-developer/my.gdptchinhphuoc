import { beforeEach, describe, expect, it, vi } from "vitest";
import bcrypt from "bcryptjs";

const { mockFindUnique, mockFindMany, mockRecordAuditLog } = vi.hoisted(() => ({
  mockFindUnique: vi.fn(),
  mockFindMany: vi.fn(),
  mockRecordAuditLog: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: {
      findUnique: mockFindUnique,
      findMany: mockFindMany,
    },
  },
  getDbProviderSafe: () => "postgres",
}));

vi.mock("@/common/decorators/audit", () => ({
  recordAuditLog: mockRecordAuditLog,
}));

import { loginSchema } from "../src/common/validators/schemas";
import { login } from "../src/modules/auth/auth.service";

describe("loginSchema", () => {
  it("accepts username or email in username/email fields", () => {
    expect(loginSchema.parse({ username: " admin ", password: "secret" })).toEqual({
      identifier: "admin",
      password: "secret",
    });

    expect(
      loginSchema.parse({ username: "user@example.com", password: "secret" }),
    ).toEqual({
      identifier: "user@example.com",
      password: "secret",
    });

    expect(
      loginSchema.parse({ email: "user@example.com", password: "secret" }),
    ).toEqual({
      identifier: "user@example.com",
      password: "secret",
    });
  });

  it("rejects when both username and email are missing or empty", () => {
    expect(() => loginSchema.parse({ username: "  ", password: "secret" })).toThrow();
    expect(() => loginSchema.parse({ password: "secret" })).toThrow();
  });
});

describe("login service", () => {
  let passwordHash: string;

  beforeEach(async () => {
    vi.clearAllMocks();
    passwordHash = await bcrypt.hash("123456", 4);
    mockRecordAuditLog.mockResolvedValue(undefined);
  });

  const sampleUser = {
    id: "user_1",
    username: "nguyen_a",
    fullName: "Nguyễn Văn A",
    role: "DOAN_SINH",
    branchId: "b1",
    teamId: "t1",
    personId: "p1",
    isActive: true,
    branch: { id: "b1", code: "THNAM", name: "Thiếu Nam" },
    team: { id: "t1", code: "D1", name: "Đội 1" },
  };

  it("logs in by username without querying email", async () => {
    mockFindUnique.mockResolvedValueOnce({ ...sampleUser, passwordHash });

    const res = await login("nguyen_a", "123456");

    expect(res.user.username).toBe("nguyen_a");
    expect(res.token).toBeTruthy();
    expect(mockFindMany).not.toHaveBeenCalled();
    expect(mockRecordAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: "user_1",
        action: "LOGIN",
        details: expect.objectContaining({ loginBy: "username" }),
      }),
    );
  });

  it("logs in by linked person email when username is not found", async () => {
    mockFindUnique.mockResolvedValueOnce(null);
    mockFindMany.mockResolvedValueOnce([{ ...sampleUser, passwordHash }]);

    const res = await login("nguyenvana@example.com", "123456");

    expect(res.user.username).toBe("nguyen_a");
    expect(res.token).toBeTruthy();
    expect(mockFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          person: {
            email: { equals: "nguyenvana@example.com", mode: "insensitive" },
          },
        },
        take: 2,
      }),
    );
    expect(mockRecordAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({
        details: expect.objectContaining({ loginBy: "email" }),
      }),
    );
  });

  it("throws AMBIGUOUS_EMAIL when multiple users share the same email", async () => {
    mockFindUnique.mockResolvedValueOnce(null);
    mockFindMany.mockResolvedValueOnce([
      { ...sampleUser, id: "u1", passwordHash },
      { ...sampleUser, id: "u2", passwordHash },
    ]);

    await expect(login("shared@example.com", "123456")).rejects.toMatchObject({
      status: 409,
      code: "AMBIGUOUS_EMAIL",
    });
  });

  it("throws INVALID_CREDENTIALS when password is wrong", async () => {
    mockFindUnique.mockResolvedValueOnce(null);
    mockFindMany.mockResolvedValueOnce([{ ...sampleUser, passwordHash }]);

    await expect(login("nguyenvana@example.com", "wrong")).rejects.toMatchObject({
      status: 401,
      code: "INVALID_CREDENTIALS",
    });
  });
});
