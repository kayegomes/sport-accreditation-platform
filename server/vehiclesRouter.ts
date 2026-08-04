import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { protectedProcedure, router } from "./_core/trpc";
import {
  getVehicles,
  getVehicleById,
  createVehicle,
  updateVehicle,
  deleteVehicle,
  getEventVehicles,
  getEventVehicleById,
  addVehicleToEvent,
  updateEventVehicle,
  removeVehicleFromEvent,
  createAuditLog,
  createBatchImport,
  updateBatchImport,
  getBatchImportById,
  getBatchImportsBySupplier,
} from "./db";
import {
  generateVehiclesTemplate,
  generateVehiclesExcel,
  parseVehiclesExcel,
} from "./excelExport";
import { storagePut } from "./storage";

// Helper to check if user can manage a vehicle (admin or same supplier)
function canManageVehicle(userRole: string, userSupplierId: number | null | undefined, vehicleSupplierId: number) {
  if (userRole === "admin") return true;
  return userSupplierId === vehicleSupplierId;
}

export const vehiclesRouter = router({
  // List vehicles (admin sees all, supplier sees own)
  list: protectedProcedure
    .input(z.object({
      supplierId: z.number().optional(),
      includeInactive: z.boolean().optional().default(false),
    }).optional())
    .query(async ({ ctx, input }) => {
      const { user } = ctx;
      let supplierId = input?.supplierId;

      // Fornecedor can only see their own vehicles
      if (user.role === "fornecedor" || user.role === "esporte") {
        supplierId = user.supplierId ?? undefined;
      }

      return await getVehicles(supplierId, input?.includeInactive ?? false);
    }),

  // Get single vehicle by ID
  getById: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ ctx, input }) => {
      const vehicle = await getVehicleById(input.id);
      if (!vehicle) throw new TRPCError({ code: "NOT_FOUND", message: "Veículo não encontrado" });

      if ((ctx.user.role === "fornecedor" || ctx.user.role === "esporte") && vehicle.supplierId !== ctx.user.supplierId) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Acesso negado" });
      }

      return vehicle;
    }),

  // Create vehicle
  create: protectedProcedure
    .input(z.object({
      supplierId: z.number(),
      plate: z.string().min(7).max(8),
      model: z.string().min(1).max(100),
      brand: z.string().max(100).optional(),
      color: z.string().max(50).optional(),
      year: z.number().min(1900).max(new Date().getFullYear() + 1).optional(),
      notes: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const { user } = ctx;

      // Fornecedor can only create vehicles for their own supplier
      if (user.role === "fornecedor" || user.role === "esporte") {
        if (!user.supplierId || user.supplierId !== input.supplierId) {
          throw new TRPCError({ code: "FORBIDDEN", message: "Você só pode cadastrar veículos para seu próprio fornecedor" });
        }
      } else if (user.role === "consulta") {
        throw new TRPCError({ code: "FORBIDDEN", message: "Perfil de consulta não pode criar veículos" });
      }

      // Normalize plate (remove hyphens, uppercase)
      const plate = input.plate.replace(/[-\s]/g, "").toUpperCase();

      const id = await createVehicle({
        supplierId: input.supplierId,
        plate,
        model: input.model,
        brand: input.brand,
        color: input.color,
        year: input.year,
        notes: input.notes,
      });

      await createAuditLog({
        userId: user.id,
        userName: user.name ?? user.email ?? "Usuário",
        action: "CREATE",
        entityType: "VEHICLE",
        entityId: id,
        details: JSON.stringify({ plate, model: input.model, supplierId: input.supplierId }),
        ipAddress: ctx.req.headers["x-forwarded-for"] as string ?? ctx.req.socket?.remoteAddress,
      });

      return { id };
    }),

  // Update vehicle
  update: protectedProcedure
    .input(z.object({
      id: z.number(),
      plate: z.string().min(7).max(8).optional(),
      model: z.string().min(1).max(100).optional(),
      brand: z.string().max(100).optional(),
      color: z.string().max(50).optional(),
      year: z.number().min(1900).max(new Date().getFullYear() + 1).optional(),
      notes: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const { user } = ctx;
      const vehicle = await getVehicleById(input.id);
      if (!vehicle) throw new TRPCError({ code: "NOT_FOUND", message: "Veículo não encontrado" });

      if (!canManageVehicle(user.role, user.supplierId, vehicle.supplierId)) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Acesso negado" });
      }
      if (user.role === "consulta") throw new TRPCError({ code: "FORBIDDEN" });

      const plate = input.plate ? input.plate.replace(/[-\s]/g, "").toUpperCase() : undefined;

      await updateVehicle(input.id, {
        ...(plate && { plate }),
        ...(input.model && { model: input.model }),
        ...(input.brand !== undefined && { brand: input.brand }),
        ...(input.color !== undefined && { color: input.color }),
        ...(input.year !== undefined && { year: input.year }),
        ...(input.notes !== undefined && { notes: input.notes }),
      });

      await createAuditLog({
        userId: user.id,
        userName: user.name ?? user.email ?? "Usuário",
        action: "UPDATE",
        entityType: "VEHICLE",
        entityId: input.id,
        details: JSON.stringify({ before: vehicle, after: input }),
        ipAddress: ctx.req.headers["x-forwarded-for"] as string ?? ctx.req.socket?.remoteAddress,
      });

      return { success: true };
    }),

  // Delete vehicle (soft delete)
  delete: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const { user } = ctx;
      const vehicle = await getVehicleById(input.id);
      if (!vehicle) throw new TRPCError({ code: "NOT_FOUND", message: "Veículo não encontrado" });

      if (!canManageVehicle(user.role, user.supplierId, vehicle.supplierId)) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Acesso negado" });
      }
      if (user.role === "consulta") throw new TRPCError({ code: "FORBIDDEN" });

      await deleteVehicle(input.id);

      await createAuditLog({
        userId: user.id,
        userName: user.name ?? user.email ?? "Usuário",
        action: "DELETE",
        entityType: "VEHICLE",
        entityId: input.id,
        details: JSON.stringify({ plate: vehicle.plate, model: vehicle.model }),
        ipAddress: ctx.req.headers["x-forwarded-for"] as string ?? ctx.req.socket?.remoteAddress,
      });

      return { success: true };
    }),

  // ============================================================================
  // EVENT VEHICLES
  // ============================================================================

  // List vehicles in an event
  listByEvent: protectedProcedure
    .input(z.object({ eventId: z.number() }))
    .query(async ({ ctx, input }) => {
      const { user } = ctx;
      const allVehicles = await getEventVehicles(input.eventId);
      // Fornecedor só vê os veículos do próprio fornecedor vinculados ao evento
      if (user.role === "fornecedor") {
        return allVehicles.filter((v: any) => v.supplierId === user.supplierId);
      }
      return allVehicles;
    }),

  // Add vehicle to event
  addToEvent: protectedProcedure
    .input(z.object({
      eventId: z.number(),
      vehicleId: z.number(),
      driverName: z.string().max(255).optional(),
      driverCpf: z.string().max(14).optional(),
      arrivalDateTime: z.string().max(50).optional(),
      notes: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const { user } = ctx;
      if (user.role === "consulta") throw new TRPCError({ code: "FORBIDDEN" });

      // Verify vehicle belongs to user's supplier (if fornecedor)
      if (user.role === "fornecedor" || user.role === "esporte") {
        const vehicle = await getVehicleById(input.vehicleId);
        if (!vehicle || vehicle.supplierId !== user.supplierId) {
          throw new TRPCError({ code: "FORBIDDEN", message: "Veículo não pertence ao seu fornecedor" });
        }
      }

      const id = await addVehicleToEvent({
        eventId: input.eventId,
        vehicleId: input.vehicleId,
        driverName: input.driverName,
        driverCpf: input.driverCpf,
        arrivalDateTime: input.arrivalDateTime,
        notes: input.notes,
        createdBy: user.id,
        status: 'aprovado',
      });

      await createAuditLog({
        userId: user.id,
        userName: user.name ?? user.email ?? "Usuário",
        action: "CREATE",
        entityType: "EVENT_VEHICLE",
        entityId: id,
        details: JSON.stringify({ eventId: input.eventId, vehicleId: input.vehicleId }),
        ipAddress: ctx.req.headers["x-forwarded-for"] as string ?? ctx.req.socket?.remoteAddress,
      });

      return { id };
    }),

  // Update vehicle in event (status, driver info)
  updateInEvent: protectedProcedure
    .input(z.object({
      id: z.number(),
      driverName: z.string().max(255).optional(),
      driverCpf: z.string().max(14).optional(),
      arrivalDateTime: z.string().max(50).optional(),
      status: z.enum(["aprovado", "credenciado"]).optional(),
      notes: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const { user } = ctx;
      if (user.role === "consulta") throw new TRPCError({ code: "FORBIDDEN" });

      await updateEventVehicle(input.id, {
        ...(input.driverName !== undefined && { driverName: input.driverName }),
        ...(input.driverCpf !== undefined && { driverCpf: input.driverCpf }),
        ...(input.arrivalDateTime !== undefined && { arrivalDateTime: input.arrivalDateTime }),
        ...(input.status && { status: input.status }),
        ...(input.notes !== undefined && { notes: input.notes }),
      });

      await createAuditLog({
        userId: user.id,
        userName: user.name ?? user.email ?? "Usuário",
        action: "UPDATE",
        entityType: "EVENT_VEHICLE",
        entityId: input.id,
        details: JSON.stringify(input),
        ipAddress: ctx.req.headers["x-forwarded-for"] as string ?? ctx.req.socket?.remoteAddress,
      });

      return { success: true };
    }),

  // Remove vehicle from event
  removeFromEvent: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const { user } = ctx;
      if (user.role === "consulta") throw new TRPCError({ code: "FORBIDDEN" });

      // Fornecedor só pode remover veículos do próprio fornecedor
      if (user.role === "fornecedor") {
        const ev = await getEventVehicleById(input.id);
        if (!ev || ev.supplierId !== user.supplierId) {
          throw new TRPCError({ code: "FORBIDDEN", message: "Você não pode remover veículos de outros fornecedores" });
        }
      }

      await removeVehicleFromEvent(input.id);

      await createAuditLog({
        userId: user.id,
        userName: user.name ?? user.email ?? "Usuário",
        action: "DELETE",
        entityType: "EVENT_VEHICLE",
        entityId: input.id,
        details: JSON.stringify({ removedFromEvent: true }),
        ipAddress: ctx.req.headers["x-forwarded-for"] as string ?? ctx.req.socket?.remoteAddress,
      });

      return { success: true };
    }),

  // ============================================================================
  // EXCEL TEMPLATES & BATCH IMPORT
  // ============================================================================

  // Download template Excel for vehicles
  downloadTemplate: protectedProcedure
    .mutation(async () => {
      return await generateVehiclesTemplate();
    }),

  // Export vehicles to Excel
  exportToExcel: protectedProcedure
    .input(z.object({
      eventId: z.number().optional(),
      supplierId: z.number().optional(),
    }).optional())
    .mutation(async ({ ctx, input }) => {
      const { user } = ctx;
      let supplierId = input?.supplierId;
      if (user.role === "fornecedor" || user.role === "esporte") supplierId = user.supplierId ?? undefined;

      const vehicles = await getVehicles(supplierId, false);

      // Enrich with event vehicle info if eventId given
      let enriched: any[] = [];
      if (input?.eventId) {
        const eventVehicles = await getEventVehicles(input.eventId);
        enriched = eventVehicles.map((ev: any) => ({
          plate: ev.plate,
          model: ev.model,
          brand: ev.brand,
          color: ev.color,
          year: ev.year,
          driverName: ev.driverName,
          driverCpf: ev.driverCpf,
          status: ev.status,
        }));
      } else {
        enriched = vehicles.map((v: any) => ({
          plate: v.plate,
          model: v.model,
          brand: v.brand,
          color: v.color,
          year: v.year,
        }));
      }

      return await generateVehiclesExcel(enriched);
    }),

  // Upload batch file for vehicles
  uploadBatchFile: protectedProcedure
    .input(z.object({
      eventId: z.number().optional(),
      fileBuffer: z.string(), // base64
      fileName: z.string(),
    }))
    .mutation(async ({ ctx, input }) => {
      const { user } = ctx;
      if (user.role === "consulta") throw new TRPCError({ code: "FORBIDDEN" });
      if ((user.role === "fornecedor" || user.role === "esporte") && !user.supplierId) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Usuário não vinculado a fornecedor" });
      }

      const supplierId = user.role === "admin" ? (input.eventId ? 1 : 1) : user.supplierId!;
      const buffer = Buffer.from(input.fileBuffer, "base64");
      const timestamp = Date.now();
      const fileKey = `batch-imports/vehicles/${supplierId}_${timestamp}_${input.fileName}`;
      const { url } = await storagePut(fileKey, buffer, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");

      const result = await createBatchImport({
        eventId: input.eventId,
        supplierId,
        fileName: input.fileName,
        fileUrl: url,
        fileKey,
        status: "pending",
        processedBy: user.id,
      });

      return {
        success: true,
        batchImportId: Number((result[0] as any).insertId),
        fileUrl: url,
      };
    }),

  // Process batch import of vehicles
  processBatchImport: protectedProcedure
    .input(z.object({
      batchImportId: z.number(),
      eventId: z.number().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const { user } = ctx;
      const batchImport = await getBatchImportById(input.batchImportId);
      if (!batchImport) throw new TRPCError({ code: "NOT_FOUND", message: "Importação não encontrada" });

      await updateBatchImport(input.batchImportId, { status: "processing" });

      try {
        const response = await fetch(batchImport.fileUrl);
        const arrayBuffer = await response.arrayBuffer();
        const { data, errors } = await parseVehiclesExcel(arrayBuffer);

        if (errors.length > 0) {
          await updateBatchImport(input.batchImportId, {
            status: "failed",
            errorDetails: JSON.stringify(errors),
            processedAt: new Date(),
          });
          return { success: false, errors };
        }

        let successCount = 0;
        let errorCount = 0;
        const importErrors: any[] = [];

        for (const row of data) {
          try {
            const vehicleId = await createVehicle({
              supplierId: batchImport.supplierId,
              plate: row.plate,
              model: row.model,
              brand: row.brand,
              color: row.color,
              year: row.year,
              notes: row.notes,
            });

            // If eventId provided, also link to event
            if (input.eventId) {
              await addVehicleToEvent({
                eventId: input.eventId,
                vehicleId,
                driverName: row.driverName,
                driverCpf: row.driverCpf,
                createdBy: user.id,
              });
            }

            successCount++;
          } catch (error: any) {
            errorCount++;
            importErrors.push({ plate: row.plate, error: error.message });
          }
        }

        await updateBatchImport(input.batchImportId, {
          status: errorCount === 0 ? "completed" : "failed",
          totalRows: data.length,
          successRows: successCount,
          errorRows: errorCount,
          errorDetails: importErrors.length > 0 ? JSON.stringify(importErrors) : undefined,
          processedAt: new Date(),
        });

        await createAuditLog({
          userId: user.id,
          userName: user.name ?? user.email ?? "Usuário",
          action: "CREATE",
          entityType: "BATCH_IMPORT_VEHICLES",
          entityId: input.batchImportId,
          details: JSON.stringify({ successCount, errorCount, eventId: input.eventId }),
          ipAddress: ctx.req.headers["x-forwarded-for"] as string ?? ctx.req.socket?.remoteAddress,
        });

        return {
          success: errorCount === 0,
          totalRows: data.length,
          successRows: successCount,
          errorRows: errorCount,
          errors: importErrors,
        };
      } catch (error: any) {
        await updateBatchImport(input.batchImportId, {
          status: "failed",
          errorDetails: error.message,
          processedAt: new Date(),
        });
        throw error;
      }
    }),

  // List batch imports for vehicles
  listBatchImports: protectedProcedure
    .query(async ({ ctx }) => {
      const { user } = ctx;
      if (user.role === "admin") return await getBatchImportsBySupplier(0); // 0 = all
      if (user.supplierId) return await getBatchImportsBySupplier(user.supplierId);
      return [];
    }),
});
