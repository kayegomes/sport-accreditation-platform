import { describe, it, expect } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";
import * as db from "./db";

type AuthenticatedUser = NonNullable<TrpcContext["user"]>;

function createAdminContext(id = 9001): TrpcContext {
  const user: AuthenticatedUser = {
    id,
    openId: `admin-test-${id}`,
    email: "admin@test.com",
    name: "Admin Test",
    loginMethod: "manus",
    role: "admin",
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
  };
  return {
    user,
    req: { protocol: "https", headers: {}, ip: "127.0.0.1" } as TrpcContext["req"],
    res: {} as TrpcContext["res"],
  };
}

function createFornecedorContext(): TrpcContext {
  const user: AuthenticatedUser = {
    id: 9002,
    openId: "fornecedor-test-9002",
    email: "fornecedor@test.com",
    name: "Fornecedor Test",
    loginMethod: "manus",
    role: "fornecedor",
    supplierId: 1,
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
  };
  return {
    user,
    req: { protocol: "https", headers: {}, ip: "127.0.0.1" } as TrpcContext["req"],
    res: {} as TrpcContext["res"],
  };
}

function createConsultaContext(): TrpcContext {
  const user: AuthenticatedUser = {
    id: 9003,
    openId: "consulta-test-9003",
    email: "consulta@test.com",
    name: "Consulta Test",
    loginMethod: "manus",
    role: "consulta",
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
  };
  return {
    user,
    req: { protocol: "https", headers: {}, ip: "127.0.0.1" } as TrpcContext["req"],
    res: {} as TrpcContext["res"],
  };
}

describe("User Management", () => {
  describe("users.list", () => {
    it("should allow admin to list users", async () => {
      const caller = appRouter.createCaller(createAdminContext());
      const users = await caller.users.list();
      expect(Array.isArray(users)).toBe(true);
    });

    it("should reject fornecedor from listing users", async () => {
      const caller = appRouter.createCaller(createFornecedorContext());
      await expect(caller.users.list()).rejects.toThrow();
    });

    it("should reject consulta from listing users", async () => {
      const caller = appRouter.createCaller(createConsultaContext());
      await expect(caller.users.list()).rejects.toThrow();
    });

    it("should return users with expected fields", async () => {
      const caller = appRouter.createCaller(createAdminContext());
      const users = await caller.users.list();
      if (users.length > 0) {
        const u = users[0];
        expect(u).toHaveProperty("id");
        expect(u).toHaveProperty("role");
        expect(u).toHaveProperty("active");
        expect("supplierName" in u).toBe(true);
        expect("lastSignedIn" in u).toBe(true);
      }
    });
  });

  describe("users.update", () => {
    it("should reject fornecedor from updating users", async () => {
      const caller = appRouter.createCaller(createFornecedorContext());
      await expect(
        caller.users.update({ userId: 1, role: "consulta" })
      ).rejects.toThrow();
    });

    it("should reject consulta from updating users", async () => {
      const caller = appRouter.createCaller(createConsultaContext());
      await expect(
        caller.users.update({ userId: 1, role: "fornecedor" })
      ).rejects.toThrow();
    });

    it("should prevent admin from deactivating their own account", async () => {
      const caller = appRouter.createCaller(createAdminContext(9001));
      await expect(
        caller.users.update({ userId: 9001, active: false })
      ).rejects.toThrow("Você não pode desativar sua própria conta");
    });

    it("should prevent admin from changing their own role", async () => {
      const caller = appRouter.createCaller(createAdminContext(9001));
      await expect(
        caller.users.update({ userId: 9001, role: "fornecedor" })
      ).rejects.toThrow("Você não pode alterar seu próprio perfil");
    });
  });

  describe("getAllUsersWithSupplier db helper", () => {
    it("should return an array", async () => {
      const users = await db.getAllUsersWithSupplier();
      expect(Array.isArray(users)).toBe(true);
    });

    it("should return users with expected fields", async () => {
      const users = await db.getAllUsersWithSupplier();
      if (users.length > 0) {
        const u = users[0];
        expect(u).toHaveProperty("id");
        expect(u).toHaveProperty("name");
        expect(u).toHaveProperty("email");
        expect(u).toHaveProperty("role");
        expect(u).toHaveProperty("active");
        expect(u).toHaveProperty("supplierId");
        expect(u).toHaveProperty("supplierName");
        expect(u).toHaveProperty("createdAt");
        expect(u).toHaveProperty("lastSignedIn");
      }
    });
  });
});
