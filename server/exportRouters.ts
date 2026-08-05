import { z } from "zod";
import { protectedProcedure, router } from "./_core/trpc";
import * as db from "./db";
import { generateCollaboratorsExcel, generateAccreditationsExcel, parseCollaboratorsExcel, generateCollaboratorsTemplate, generateEventsTemplate, parseEventsExcel, generateSuppliersTemplate, parseSuppliersExcel } from "./excelExport";
import { storagePut } from "./storage";

/**
 * Export and batch import routers
 */
export const exportRouter = router({
  /**
   * Export custom report: Collaborators by Event
   */
  exportCollaboratorsByEvent: protectedProcedure
    .input(z.object({
      startDate: z.string().optional(),
      endDate: z.string().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const events = await db.getAllEvents();
      const reportData = [];

      for (const event of events) {
        const accreditations = await db.getAccreditationsByEvent(event.id);
        reportData.push({
          eventName: event.name,
          eventDate: event.eventDate,
          location: event.location,
          totalCollaborators: accreditations.length,
          status: event.status,
        });
      }

      const ExcelJS = (await import('exceljs')).default;
      const workbook = new ExcelJS.Workbook();
      const worksheet = workbook.addWorksheet('Colaboradores por Evento');

      worksheet.columns = [
        { header: 'Evento', key: 'eventName', width: 30 },
        { header: 'Data', key: 'eventDate', width: 15 },
        { header: 'Local', key: 'location', width: 25 },
        { header: 'Total de Colaboradores', key: 'totalCollaborators', width: 20 },
        { header: 'Status', key: 'status', width: 15 },
      ];

      worksheet.getRow(1).font = { bold: true };
      worksheet.addRows(reportData);

      const buffer = await workbook.xlsx.writeBuffer();
      const fileName = `relatorio-colaboradores-por-evento-${Date.now()}.xlsx`;
      const fileKey = `exports/${ctx.user.id}/${fileName}`;
      const { url } = await storagePut(fileKey, buffer as any, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');

      await db.createExport({
        exportType: 'report_collaborators_by_event',
        fileName,
        fileUrl: url,
        fileKey,
        filters: JSON.stringify(input),
        exportedBy: ctx.user.id,
      });

      return { url, fileName };
    }),

  /**
   * Export custom report: Accreditations by Status
   */
  exportAccreditationsByStatus: protectedProcedure
    .input(z.object({
      eventId: z.number().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const events = input.eventId ? [await db.getEventById(input.eventId)] : await db.getAllEvents();
      const reportData: Array<{ eventName: string; status: string; count: number }> = [];

      for (const event of events) {
        if (!event) continue;
        const accreditations = await db.getAccreditationsByEvent(event.id);
        const statusCount: Record<string, number> = {};

        accreditations.forEach((acc: any) => {
          statusCount[acc.status] = (statusCount[acc.status] || 0) + 1;
        });

        Object.entries(statusCount).forEach(([status, count]) => {
          reportData.push({
            eventName: event.name,
            status,
            count,
          });
        });
      }

      const ExcelJS = (await import('exceljs')).default;
      const workbook = new ExcelJS.Workbook();
      const worksheet = workbook.addWorksheet('Credenciamentos por Status');

      worksheet.columns = [
        { header: 'Evento', key: 'eventName', width: 30 },
        { header: 'Status', key: 'status', width: 20 },
        { header: 'Quantidade', key: 'count', width: 15 },
      ];

      worksheet.getRow(1).font = { bold: true };
      worksheet.addRows(reportData);

      const buffer = await workbook.xlsx.writeBuffer();
      const fileName = `relatorio-credenciamentos-por-status-${Date.now()}.xlsx`;
      const fileKey = `exports/${ctx.user.id}/${fileName}`;
      const { url } = await storagePut(fileKey, buffer as any, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');

      await db.createExport({
        eventId: input.eventId,
        exportType: 'report_accreditations_by_status',
        fileName,
        fileUrl: url,
        fileKey,
        filters: JSON.stringify(input),
        exportedBy: ctx.user.id,
      });

      return { url, fileName };
    }),

  /**
   * Export custom report: Events by Period
   */
  exportEventsByPeriod: protectedProcedure
    .input(z.object({
      startDate: z.string(),
      endDate: z.string(),
    }))
    .mutation(async ({ input, ctx }) => {
      const events = await db.getAllEvents();
      const filteredEvents = events.filter((event: any) => {
        if (!event.eventDate) return false;
        const eventDate = new Date(event.eventDate);
        const start = new Date(input.startDate);
        const end = new Date(input.endDate);
        return eventDate >= start && eventDate <= end;
      });

      const reportData = filteredEvents.map((event: any) => ({
        name: event.name,
        wo: event.wo,
        eventDate: event.eventDate,
        location: event.location,
        eventType: event.eventType,
        status: event.status,
        federation: event.federation,
      }));

      const ExcelJS = (await import('exceljs')).default;
      const workbook = new ExcelJS.Workbook();
      const worksheet = workbook.addWorksheet('Eventos por Período');

      worksheet.columns = [
        { header: 'Nome', key: 'name', width: 30 },
        { header: 'WO', key: 'wo', width: 15 },
        { header: 'Data', key: 'eventDate', width: 15 },
        { header: 'Local', key: 'location', width: 25 },
        { header: 'Tipo', key: 'eventType', width: 20 },
        { header: 'Status', key: 'status', width: 15 },
        { header: 'Federação', key: 'federation', width: 20 },
      ];

      worksheet.getRow(1).font = { bold: true };
      worksheet.addRows(reportData);

      const buffer = await workbook.xlsx.writeBuffer();
      const fileName = `relatorio-eventos-por-periodo-${Date.now()}.xlsx`;
      const fileKey = `exports/${ctx.user.id}/${fileName}`;
      const { url } = await storagePut(fileKey, buffer as any, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');

      await db.createExport({
        exportType: 'report_events_by_period',
        fileName,
        fileUrl: url,
        fileKey,
        filters: JSON.stringify(input),
        exportedBy: ctx.user.id,
      });

      return { url, fileName };
    }),
  /**
   * Export collaborators to Excel
   */
  exportCollaborators: protectedProcedure
    .input(z.object({
      eventId: z.number().optional(),
      supplierId: z.number().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      // Get collaborators based on filters
      let collaborators;
      if (input.supplierId) {
        collaborators = await db.getCollaboratorsBySupplier(input.supplierId);
      } else {
        collaborators = await db.getAllCollaborators();
      }

      // Get event name if specified
      let eventName: string | undefined;
      if (input.eventId) {
        const event = await db.getEventById(input.eventId);
        eventName = event?.name;
      }

      // Generate Excel
      const { url, fileKey, fileName } = await generateCollaboratorsExcel(
        collaborators as any,
        eventName
      );

      // Save export record
      await db.createExport({
        eventId: input.eventId,
        exportType: 'collaborators',
        fileName,
        fileUrl: url,
        fileKey,
        filters: JSON.stringify(input),
        exportedBy: ctx.user.id,
      });

      return { url, fileName };
    }),

  /**
   * Export accreditations to Excel
   */
  exportAccreditations: protectedProcedure
    .input(z.object({
      eventId: z.number(),
      statusFilter: z.array(z.enum(['pendente', 'aprovado', 'rejeitado', 'credenciado'])).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const event = await db.getEventById(input.eventId);
      if (!event) {
        throw new Error('Evento não encontrado');
      }

      const allAccreditations = await db.getAccreditationsByEvent(input.eventId);

      // Apply status filter if provided
      const accreditations = input.statusFilter && input.statusFilter.length > 0
        ? allAccreditations.filter((acc) => input.statusFilter!.includes(acc.status as any))
        : allAccreditations;

      // Enrich with collaborator, supplier and job function data
      const enrichedData = await Promise.all(
        accreditations.map(async (acc) => {
          const collaborator = await db.getCollaboratorById(acc.collaboratorId);
          const supplier = collaborator ? await db.getSupplierById(collaborator.supplierId) : null;
          const jobFunction = await db.getJobFunctionById(acc.jobFunctionId);

          return {
            collaboratorName: collaborator?.name || '',
            collaboratorCPF: collaborator?.cpf || '',
            supplierName: supplier?.name || '',
            eventName: event.name,
            eventDate: event.eventDate?.toString() || '',
            location: event.location || '',
            confronto: (event as any).confronto || '',
            jobFunctionName: jobFunction?.name || '',
            access: collaborator?.access || '',
            status: acc.status,
            createdAt: acc.createdAt,
            approvedAt: acc.approvedAt,
          };
        })
      );

      // Enrich vehicles data
      const eventVehicles = await db.getEventVehicles(input.eventId);
      const allSuppliers = await db.getAllSuppliers();
      const vehicleData = eventVehicles.map((ev: any) => {
        const supplier = allSuppliers.find((s: any) => s.id === ev.supplierId);
        return {
          supplierName: supplier?.name || ev.supplierName || '',
          model: ev.model || ev.brand || '',
          plate: ev.plate || '',
          color: ev.color || '',
          arrivalDateTime: ev.arrivalDateTime || ev.expectedArrival || '',
        };
      });

      const { url, fileKey, fileName } = await generateAccreditationsExcel(
        enrichedData,
        event.name,
        vehicleData,
        (event as any).confronto || undefined
      );

      // Save export record
      await db.createExport({
        eventId: input.eventId,
        exportType: 'accreditations',
        fileName,
        fileUrl: url,
        fileKey,
        filters: JSON.stringify(input),
        exportedBy: ctx.user.id,
      });

      return { url, fileName, totalExported: enrichedData.length };
    }),

  /**
   * Download collaborators import template
   */
  downloadCollaboratorsTemplate: protectedProcedure
    .mutation(async () => {
      return await generateCollaboratorsTemplate();
    }),

  /**
   * Download events import template
   */
  downloadEventsTemplate: protectedProcedure
    .mutation(async () => {
      return await generateEventsTemplate();
    }),

  /**
   * Download suppliers import template
   */
  downloadSuppliersTemplate: protectedProcedure
    .mutation(async () => {
      return await generateSuppliersTemplate();
    }),

  /**
   * List export history
   */
  listExports: protectedProcedure
    .input(z.object({
      eventId: z.number().optional(),
    }))
    .query(async ({ input }) => {
      if (input.eventId) {
        return await db.getExportsByEvent(input.eventId);
      }
      return await db.getAllExports();
    }),

  /**
   * Export full event data: collaborators + vehicles with all details
   */
  exportEventFull: protectedProcedure
    .input(z.object({
      eventId: z.number(),
      statusFilter: z.array(z.enum(['pendente', 'aprovado', 'rejeitado', 'credenciado'])).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const event = await db.getEventById(input.eventId);
      if (!event) throw new Error('Evento não encontrado');

      const allAccreditations = await db.getAccreditationsByEvent(input.eventId);

      // Apply status filter if provided
      const accreditations = input.statusFilter && input.statusFilter.length > 0
        ? allAccreditations.filter((acc) => input.statusFilter!.includes(acc.status as any))
        : allAccreditations;

      const allCollaborators = await db.getAllCollaborators();
      const allSuppliers = await db.getAllSuppliers();
      const allJobFunctions = await db.getAllJobFunctions();
      const eventVehicles = await db.getEventVehicles(input.eventId);

      // Build enriched accreditation data for the official model
      const enrichedData = accreditations
        .map((accred) => {
          const collab = allCollaborators.find((c: any) => c.id === accred.collaboratorId);
          if (!collab) return null;
          const supplier = allSuppliers.find((s: any) => s.id === (collab as any)?.supplierId);
          const jobFunc = allJobFunctions.find((f: any) => f.id === accred.jobFunctionId);
          return {
            collaboratorName: (collab as any).name || '',
            collaboratorCPF: (collab as any).cpf || '',
            supplierName: (supplier as any)?.name || '',
            eventName: event.name,
            eventDate: event.eventDate?.toString() || '',
            location: (event as any).location || '',
            confronto: (event as any).confronto || '',
            jobFunctionName: (jobFunc as any)?.name || '',
            access: (collab as any).access || '',
            status: accred.status,
            createdAt: accred.createdAt,
            approvedAt: accred.approvedAt,
          };
        })
        .filter(Boolean) as any[];

      // Build vehicle data for the official model
      const vehicleData = eventVehicles.map((ev: any) => {
        const supplier = allSuppliers.find((s: any) => s.id === ev.supplierId);
        return {
          supplierName: (supplier as any)?.name || ev.supplierName || '',
          model: ev.model || ev.brand || '',
          plate: ev.plate || '',
          color: ev.color || '',
          arrivalDateTime: ev.arrivalDateTime || ev.expectedArrival || '',
        };
      });

      // Use the official SporTV model (logo + date + autofilter)
      const { url, fileKey, fileName } = await generateAccreditationsExcel(
        enrichedData,
        event.name,
        vehicleData,
        (event as any).confronto || undefined
      );

      await db.createExport({
        eventId: input.eventId,
        exportType: 'event_full',
        fileName,
        fileUrl: url,
        fileKey,
        filters: JSON.stringify({ eventId: input.eventId, statusFilter: input.statusFilter }),
        exportedBy: ctx.user.id,
      });

      return { url, fileName, totalExported: enrichedData.length };
    }),
});

export const batchImportRouter = router({
  /**
   * Upload and parse Excel file for batch import
   */
  uploadBatchFile: protectedProcedure
    .input(z.object({
      eventId: z.number().optional(),
      fileBuffer: z.string(), // Base64 encoded
      fileName: z.string(),
    }))
    .mutation(async ({ input, ctx }) => {
      // Verify user has supplier
      if ((ctx.user.role === 'fornecedor' || ctx.user.role === 'esporte') && !ctx.user.supplierId) {
        throw new Error('Usuário não vinculado a fornecedor');
      }

      const supplierId = ctx.user.role === 'admin' ? 1 : ctx.user.supplierId!;

      // Decode base64 buffer
      const buffer = Buffer.from(input.fileBuffer, 'base64');

      // Upload file to S3
      const timestamp = Date.now();
      const fileKey = `batch-imports/${supplierId}_${timestamp}_${input.fileName}`;
      const { url } = await storagePut(fileKey, buffer, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');

      // Create batch import record
      const result = await db.createBatchImport({
        eventId: input.eventId,
        supplierId,
        fileName: input.fileName,
        fileUrl: url,
        fileKey,
        status: 'pending',
        processedBy: ctx.user.id,
      });

      return {
        success: true,
        batchImportId: Number(result[0].insertId),
        fileUrl: url,
      };
    }),

  /**
   * Process batch import
   */
  processBatchImport: protectedProcedure
    .input(z.object({
      batchImportId: z.number(),
    }))
    .mutation(async ({ input, ctx }) => {
      const batchImport = await db.getBatchImportById(input.batchImportId);
      if (!batchImport) {
        throw new Error('Importação não encontrada');
      }

      // Update status to processing
      await db.updateBatchImport(input.batchImportId, { status: 'processing' });

      try {
        // Fetch file from S3 (in real implementation, use storageGet)
        // For now, we'll simulate
        const response = await fetch(batchImport.fileUrl);
        const arrayBuffer = await response.arrayBuffer();

        // Parse Excel
        const { data, errors } = await parseCollaboratorsExcel(arrayBuffer);

        if (errors.length > 0 && data.length === 0) {
          await db.updateBatchImport(input.batchImportId, {
            status: 'failed',
            totalRows: errors.length,
            successRows: 0,
            errorRows: errors.length,
            errorDetails: JSON.stringify(errors),
            processedAt: new Date(),
          });
          return {
            success: false,
            totalRows: errors.length,
            successRows: 0,
            errorRows: errors.length,
            errors,
          };
        }

        // Import collaborators
        let successCount = 0;
        let errorCount = 0;
        const importErrors: any[] = [];

        // Pre-load all suppliers and job functions for name lookup
        const allSuppliers = await db.getAllSuppliers();
        const allJobFunctions = await db.getAllJobFunctions();

        for (const row of data) {
          try {
            // Resolve supplierId: use supplierName from row if provided, else fall back to batchImport.supplierId
            let resolvedSupplierId = batchImport.supplierId;
            const rowSupplierName = row.supplierName as string | undefined;
            if (rowSupplierName) {
              const found = allSuppliers.find((s: any) =>
                s.name.toLowerCase().trim() === rowSupplierName.toLowerCase().trim()
              );
              if (found) resolvedSupplierId = found.id;
            }

            // Resolve jobFunctionId by name
            let resolvedJobFunctionId: number | undefined;
            const rowJobFunction = row.jobFunction as string | undefined;
            if (rowJobFunction) {
              const found = allJobFunctions.find((jf: any) =>
                jf.name.toLowerCase().trim() === rowJobFunction.toLowerCase().trim()
              );
              if (found) resolvedJobFunctionId = found.id;
            }

            // Check if CPF already exists (including inactive records)
            const existing = await db.getCollaboratorByCPF(row.cpf);
            if (existing) {
              if (existing.active) {
                // Active record with same CPF — skip with error
                errorCount++;
                importErrors.push({ cpf: row.cpf, error: 'CPF já cadastrado' });
                continue;
              } else {
                // Inactive record — reactivate and update data
                await db.updateCollaborator(existing.id, {
                  supplierId: resolvedSupplierId,
                  name: row.name,
                  email: row.email,
                  phone: row.phone,
                  vehicleInfo: row.vehicleInfo,
                  access: row.access,
                  defaultJobFunctionId: resolvedJobFunctionId,
                  active: true,
                  createdBy: ctx.user.id,
                  createdByRole: ctx.user.role,
                });
                successCount++;
                continue;
              }
            }

            // Create new collaborator — preserve createdBy/createdByRole for visibility rules
            await db.createCollaborator({
              supplierId: resolvedSupplierId,
              name: row.name,
              cpf: row.cpf,
              email: row.email,
              phone: row.phone,
              vehicleInfo: row.vehicleInfo,
              access: row.access,
              defaultJobFunctionId: resolvedJobFunctionId,
              active: true,
              createdBy: ctx.user.id,
              createdByRole: ctx.user.role,
            });

            successCount++;
          } catch (error: any) {
            errorCount++;
            importErrors.push({ cpf: row.cpf, error: error.message });
          }
        }

        // Update batch import record
        await db.updateBatchImport(input.batchImportId, {
          status: errorCount === 0 ? 'completed' : 'failed',
          totalRows: data.length,
          successRows: successCount,
          errorRows: errorCount,
          errorDetails: importErrors.length > 0 ? JSON.stringify(importErrors) : undefined,
          processedAt: new Date(),
        });

        return {
          success: errorCount === 0,
          totalRows: data.length,
          successRows: successCount,
          errorRows: errorCount,
          errors: importErrors,
        };
      } catch (error: any) {
        await db.updateBatchImport(input.batchImportId, {
          status: 'failed',
          errorDetails: error.message,
          processedAt: new Date(),
        });
        throw error;
      }
    }),

  /**
   * Batch import events from Excel
   */
  batchImportEvents: protectedProcedure
    .input(z.object({
      fileBuffer: z.string(), // Base64 encoded
      fileName: z.string(),
    }))
    .mutation(async ({ input, ctx }) => {
      // Decode base64 buffer
      const buffer = Buffer.from(input.fileBuffer, 'base64');

      // Parse Excel
      const { data, errors } = await parseEventsExcel(buffer.buffer as ArrayBuffer);

      if (errors.length > 0 && data.length === 0) {
        return {
          success: false,
          totalRows: 0,
          successRows: 0,
          errorRows: errors.length,
          errors,
          preview: [],
        };
      }

      // Return preview data for user confirmation
      return {
        success: true,
        totalRows: data.length,
        successRows: 0, // Will be updated after confirmation
        errorRows: errors.length,
        errors,
        preview: data.slice(0, 10), // Show first 10 rows as preview
        allData: data, // Full data for confirmation step
      };
    }),

  /**
   * Confirm and execute events batch import
   */
  confirmBatchImportEvents: protectedProcedure
    .input(z.object({
      events: z.array(z.object({
        name: z.string(),
        eventDate: z.string(),
        registrationDeadline: z.string(),
        credentialReleaseDate: z.string(),
        location: z.string().optional(),
        confronto: z.string().optional(),
        wo: z.string().optional(),
        federation: z.string().optional(),
        eventType: z.string().optional(),
        notes: z.string().optional(),
      })),
    }))
    .mutation(async ({ input, ctx }) => {
      let successCount = 0;
      let errorCount = 0;
      const importErrors: Array<{ row: number; name: string; error: string }> = [];

      for (let i = 0; i < input.events.length; i++) {
        const ev = input.events[i];
        try {
          await db.createEvent({
            name: ev.name,
            eventDate: ev.eventDate as any,
            registrationDeadline: ev.registrationDeadline as any,
            credentialReleaseDate: ev.credentialReleaseDate as any,
            location: ev.location,
            confronto: ev.confronto,
            wo: ev.wo,
            federation: ev.federation,
            eventType: ev.eventType,
            notes: ev.notes,
            status: 'aberto',
            active: true,
            createdBy: ctx.user.id,
          });
          successCount++;
        } catch (error: any) {
          errorCount++;
          importErrors.push({ row: i + 3, name: ev.name, error: error.message });
        }
      }

      return {
        success: errorCount === 0,
        totalRows: input.events.length,
        successRows: successCount,
        errorRows: errorCount,
        errors: importErrors,
      };
    }),

  /**
   * Batch import suppliers from Excel
   */
  batchImportSuppliers: protectedProcedure
    .input(z.object({
      fileBuffer: z.string(), // Base64 encoded
      fileName: z.string(),
    }))
    .mutation(async ({ input }) => {
      // Decode base64 buffer
      const buffer = Buffer.from(input.fileBuffer, 'base64');

      // Parse Excel
      const { data, errors } = await parseSuppliersExcel(buffer.buffer as ArrayBuffer);

      if (errors.length > 0 && data.length === 0) {
        return {
          success: false,
          totalRows: 0,
          successRows: 0,
          errorRows: errors.length,
          errors,
        };
      }

      let successCount = 0;
      let errorCount = 0;
      const importErrors: Array<{ row: number; name: string; error: string }> = [];

      // Pre-load existing suppliers for duplicate check
      const existingSuppliers = await db.getAllSuppliers();

      for (let i = 0; i < data.length; i++) {
        const row = data[i];
        try {
          // Check for duplicate by name (case-insensitive)
          const duplicate = existingSuppliers.find(
            (s: any) => s.name.toLowerCase().trim() === row.name.toLowerCase().trim()
          );
          if (duplicate) {
            errorCount++;
            importErrors.push({ row: i + 2, name: row.name, error: 'Fornecedor com este nome já existe' });
            continue;
          }

          await db.createSupplier({
            name: row.name,
            cnpj: row.cnpj,
            contactName: row.contactName,
            contactEmail: row.contactEmail,
            contactPhone: row.contactPhone,
            active: true,
          });

          successCount++;
        } catch (error: any) {
          errorCount++;
          importErrors.push({ row: i + 2, name: row.name, error: error.message });
        }
      }

      return {
        success: errorCount === 0,
        totalRows: data.length,
        successRows: successCount,
        errorRows: errorCount,
        errors: importErrors,
      };
    }),

  /**
   * List batch imports
   */
  listBatchImports: protectedProcedure
    .query(async ({ ctx }) => {
      if (ctx.user.role === 'admin') {
        // Admin sees all
        return await db.getAllExports(); // This should be getBatchImports, but we'll use exports for now
      } else if (ctx.user.supplierId) {
        return await db.getBatchImportsBySupplier(ctx.user.supplierId);
      }
      return [];
    }),
});
