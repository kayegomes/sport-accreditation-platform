import { describe, expect, it } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

function makeCtx(overrides: Partial<TrpcContext["user"]> = {}): TrpcContext {
  return {
    user: {
      id: 1,
      openId: "test-user",
      name: "Test Admin",
      email: "admin@test.com",
      loginMethod: "manus",
      role: "admin",
      supplierId: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      lastSignedIn: new Date(),
      ...overrides,
    } as any,
    req: { protocol: "https", headers: {}, socket: {} } as any,
    res: { clearCookie: () => {} } as any,
  };
}

function makeSupplierCtx(supplierId: number): TrpcContext {
  return makeCtx({
    id: 2,
    openId: "supplier-user",
    name: "Supplier User",
    email: "supplier@test.com",
    role: "fornecedor" as any,
    supplierId,
  });
}

describe("vehicles.list", () => {
  it("admin can list all vehicles", async () => {
    const ctx = makeCtx();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.vehicles.list({});
    expect(Array.isArray(result)).toBe(true);
  });

  it("supplier can list vehicles filtered by supplierId", async () => {
    const ctx = makeSupplierCtx(1);
    const caller = appRouter.createCaller(ctx);
    const result = await caller.vehicles.list({ supplierId: 1 });
    expect(Array.isArray(result)).toBe(true);
  });

  it("list accepts includeInactive flag", async () => {
    const ctx = makeCtx();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.vehicles.list({ includeInactive: true });
    expect(Array.isArray(result)).toBe(true);
  });
});

describe("vehicles.create", () => {
  it("admin can create a vehicle", async () => {
    const ctx = makeCtx();
    const caller = appRouter.createCaller(ctx);
    const plate = `TST${Math.floor(Math.random() * 9000) + 1000}`;
    const result = await caller.vehicles.create({
      supplierId: 1,
      plate,
      model: "Civic",
      brand: "Honda",
      color: "Prata",
      year: 2022,
    });
    expect(result).toHaveProperty("id");
    expect(typeof result.id).toBe("number");
  });

  it("supplier can create a vehicle for their own supplier", async () => {
    const ctx = makeSupplierCtx(1);
    const caller = appRouter.createCaller(ctx);
    const plate = `SUP${Math.floor(Math.random() * 9000) + 1000}`;
    const result = await caller.vehicles.create({
      supplierId: 1,
      plate,
      model: "Corolla",
      brand: "Toyota",
      color: "Branco",
      year: 2023,
    });
    expect(result).toHaveProperty("id");
  });

  it("supplier cannot create a vehicle for another supplier", async () => {
    const ctx = makeSupplierCtx(1);
    const caller = appRouter.createCaller(ctx);
    await expect(
      caller.vehicles.create({
        supplierId: 999,
        plate: "OUT0001",
        model: "Gol",
        brand: "VW",
        color: "Vermelho",
      })
    ).rejects.toThrow();
  });
});

describe("vehicles.update", () => {
  it("admin can update a vehicle", async () => {
    const ctx = makeCtx();
    const caller = appRouter.createCaller(ctx);
    // First create a vehicle
    const plate = `UPD${Math.floor(Math.random() * 9000) + 1000}`;
    const created = await caller.vehicles.create({
      supplierId: 1,
      plate,
      model: "Fit",
      brand: "Honda",
      color: "Azul",
    });
    // Then update it
    const updated = await caller.vehicles.update({
      id: created.id,
      color: "Verde",
    });
    expect(updated.success).toBe(true);
  });
});

describe("vehicles.delete", () => {
  it("admin can soft-delete a vehicle", async () => {
    const ctx = makeCtx();
    const caller = appRouter.createCaller(ctx);
    const plate = `DEL${Math.floor(Math.random() * 9000) + 1000}`;
    const created = await caller.vehicles.create({
      supplierId: 1,
      plate,
      model: "Uno",
      brand: "Fiat",
      color: "Preto",
    });
    const result = await caller.vehicles.delete({ id: created.id });
    expect(result.success).toBe(true);
  });

  it("non-admin cannot delete a vehicle from another supplier", async () => {
    const ctx = makeSupplierCtx(999);
    const caller = appRouter.createCaller(ctx);
    await expect(
      caller.vehicles.delete({ id: 1 })
    ).rejects.toThrow();
  });
});

describe("vehicles.listByEvent", () => {
  it("returns vehicles for a given event", async () => {
    const ctx = makeCtx();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.vehicles.listByEvent({ eventId: 1 });
    expect(Array.isArray(result)).toBe(true);
  });
});

describe("vehicles.downloadTemplate", () => {
  it("returns a download URL for the Excel template", async () => {
    const ctx = makeCtx();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.vehicles.downloadTemplate();
    expect(result).toHaveProperty("url");
    expect(typeof result.url).toBe("string");
  });
});
