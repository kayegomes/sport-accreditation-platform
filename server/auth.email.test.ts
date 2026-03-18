import { describe, expect, it, vi, beforeEach } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

type AuthenticatedUser = NonNullable<TrpcContext["user"]>;

function createAdminContext(): TrpcContext {
  const user: AuthenticatedUser = {
    id: 1,
    openId: "admin-user",
    email: "admin@example.com",
    name: "Admin User",
    loginMethod: "email",
    role: "admin",
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
  };
  return {
    user,
    req: { protocol: "https", headers: {}, socket: {} } as TrpcContext["req"],
    res: {
      cookie: vi.fn(),
      clearCookie: vi.fn(),
    } as unknown as TrpcContext["res"],
  };
}

function createUnauthenticatedContext(): TrpcContext {
  return {
    user: null,
    req: { protocol: "https", headers: {}, socket: {} } as TrpcContext["req"],
    res: {
      cookie: vi.fn(),
      clearCookie: vi.fn(),
    } as unknown as TrpcContext["res"],
  };
}

describe("auth.changePassword", () => {
  it("throws UNAUTHORIZED when user is not authenticated", async () => {
    const ctx = createUnauthenticatedContext();
    const caller = appRouter.createCaller(ctx);
    await expect(
      caller.auth.changePassword({
        currentPassword: "oldpass",
        newPassword: "newpass123",
      })
    ).rejects.toThrow();
  });
});

describe("auth.createUser (admin only)", () => {
  it("throws UNAUTHORIZED when user is not authenticated", async () => {
    const ctx = createUnauthenticatedContext();
    const caller = appRouter.createCaller(ctx);
    await expect(
      caller.auth.createUser({
        email: "new@example.com",
        name: "New User",
        role: "user",
        password: "password123",
      })
    ).rejects.toThrow();
  });

  it("throws FORBIDDEN when user is not admin", async () => {
    const user: AuthenticatedUser = {
      id: 2,
      openId: "supplier-user",
      email: "supplier@example.com",
      name: "Supplier User",
      loginMethod: "email",
      role: "fornecedor",
      createdAt: new Date(),
      updatedAt: new Date(),
      lastSignedIn: new Date(),
    };
    const ctx: TrpcContext = {
      user,
      req: { protocol: "https", headers: {}, socket: {} } as TrpcContext["req"],
      res: { cookie: vi.fn(), clearCookie: vi.fn() } as unknown as TrpcContext["res"],
    };
    const caller = appRouter.createCaller(ctx);
    await expect(
      caller.auth.createUser({
        email: "new@example.com",
        name: "New User",
        role: "user",
        password: "password123",
      })
    ).rejects.toThrow();
  });
});

describe("auth.me", () => {
  it("returns null when unauthenticated", async () => {
    const ctx = createUnauthenticatedContext();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.auth.me();
    expect(result).toBeNull();
  });

  it("returns user data when authenticated", async () => {
    const ctx = createAdminContext();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.auth.me();
    expect(result).not.toBeNull();
    expect(result?.email).toBe("admin@example.com");
    expect(result?.role).toBe("admin");
  });
});
