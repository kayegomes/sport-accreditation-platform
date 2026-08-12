import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, protectedProcedure, router } from "./_core/trpc";
import * as db from "./db";
import { exportRouter, batchImportRouter } from "./exportRouters";
import { eventSupplierRouter } from "./eventSupplierRouter";
import { vehiclesRouter } from "./vehiclesRouter";

// ============================================================================
// MIDDLEWARE: Role-based Access Control
// ============================================================================

const adminProcedure = protectedProcedure.use(({ ctx, next }) => {
  if (ctx.user.role !== 'admin') {
    throw new TRPCError({ code: 'FORBIDDEN', message: 'Acesso restrito a administradores' });
  }
  return next({ ctx });
});

// Tecnologia: acesso a Usuários, Eventos e Fornecedores (sem aprovação de credenciamentos)
const tecnologiaOrAdminProcedure = protectedProcedure.use(({ ctx, next }) => {
  if (ctx.user.role !== 'admin' && ctx.user.role !== 'tecnologia') {
    throw new TRPCError({ code: 'FORBIDDEN', message: 'Acesso restrito a tecnologia e administradores' });
  }
  return next({ ctx });
});

const fornecedorProcedure = protectedProcedure.use(({ ctx, next }) => {
  if (ctx.user.role !== 'fornecedor' && ctx.user.role !== 'esporte' && ctx.user.role !== 'admin' && ctx.user.role !== 'tecnologia') {
    throw new TRPCError({ code: 'FORBIDDEN', message: 'Acesso restrito a fornecedores' });
  }
  return next({ ctx });
});

// ============================================================================
// HELPER: Audit Log
// ============================================================================

async function logAction(
  userId: number,
  userName: string | null,
  action: string,
  entityType: string,
  entityId?: number,
  details?: any,
  req?: any
) {
  await db.createAuditLog({
    userId,
    userName: userName || undefined,
    action,
    entityType,
    entityId,
    details: details ? JSON.stringify(details) : undefined,
    ipAddress: req?.ip || req?.headers?.['x-forwarded-for'] || undefined,
    userAgent: req?.headers?.['user-agent'] || undefined,
  });
}

// ============================================================================
// ROUTERS
// ============================================================================

export const appRouter = router({
  system: systemRouter,
  eventSuppliers: eventSupplierRouter,
  vehicles: vehiclesRouter,
  
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),

    changePassword: protectedProcedure
      .input(z.object({
        currentPassword: z.string().min(1),
        newPassword: z.string().min(8, 'A senha deve ter no mínimo 8 caracteres'),
      }))
      .mutation(async ({ ctx, input }) => {
        const { hashPassword, verifyPassword } = await import('./auth');
        const user = await db.getUserById(ctx.user.id);
        if (!user) throw new TRPCError({ code: 'NOT_FOUND' });
        if (user.passwordHash) {
          const valid = await verifyPassword(input.currentPassword, user.passwordHash);
          if (!valid) throw new TRPCError({ code: 'UNAUTHORIZED', message: 'Senha atual incorreta' });
        }
        const newHash = await hashPassword(input.newPassword);
        await db.updateUserProfile(ctx.user.id, { passwordHash: newHash, mustChangePassword: false });
        await logAction(ctx.user.id, ctx.user.name, 'UPDATE', 'USER', ctx.user.id, { action: 'change_password' }, ctx.req);
        return { success: true };
      }),

    // Forgot password: generates a reset token and sends email
    forgotPassword: publicProcedure
      .input(z.object({
        email: z.string().email(),
        origin: z.string().url().optional(),
      }))
      .mutation(async ({ input }) => {
        // Always return success to avoid email enumeration
        try {
          const user = await db.getUserByEmail(input.email.toLowerCase());
          if (user && user.active && user.email) {
            const { randomBytes } = await import('crypto');
            const token = randomBytes(32).toString('hex');
            const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour
            await db.createPasswordResetToken(user.id, token, expiresAt);
            const origin = input.origin ?? 'https://sportv-cred-hpvfuojj.manus.space';
            const resetUrl = `${origin}/redefinir-senha?token=${token}`;
            const emailService = await import('./emailService');
            await emailService.sendPasswordResetEmail({
              to: user.email,
              name: user.name ?? user.email,
              resetUrl,
            });
          }
        } catch (err) {
          console.error('[ForgotPassword] Error:', err);
        }
        return { success: true };
      }),

    // Reset password: validates token and sets new password
    resetPassword: publicProcedure
      .input(z.object({
        token: z.string().min(1),
        newPassword: z.string().min(8, 'A senha deve ter no mínimo 8 caracteres'),
      }))
      .mutation(async ({ input }) => {
        const tokenRecord = await db.getPasswordResetToken(input.token);
        if (!tokenRecord) {
          throw new TRPCError({ code: 'BAD_REQUEST', message: 'Link inválido ou expirado.' });
        }
        if (tokenRecord.usedAt) {
          throw new TRPCError({ code: 'BAD_REQUEST', message: 'Este link já foi utilizado.' });
        }
        if (new Date() > tokenRecord.expiresAt) {
          throw new TRPCError({ code: 'BAD_REQUEST', message: 'Este link expirou. Solicite um novo.' });
        }
        const { hashPassword } = await import('./auth');
        const newHash = await hashPassword(input.newPassword);
        await db.updateUserProfile(tokenRecord.userId, { passwordHash: newHash, mustChangePassword: false });
        await db.markPasswordResetTokenUsed(tokenRecord.id);
        return { success: true };
      }),

    // Admin creates a new user with email+password
    createUser: adminProcedure
      .input(z.object({
        name: z.string().min(1),
        email: z.string().email(),
        password: z.string().min(8),
        role: z.enum(['admin', 'tecnologia', 'fornecedor', 'esporte', 'consulta']).default('fornecedor'),
        supplierId: z.number().nullable().optional(),
        mustChangePassword: z.boolean().default(true),
        sendWelcomeEmail: z.boolean().default(true),
        loginUrl: z.string().optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        const { hashPassword } = await import('./auth');
        const emailService = await import('./emailService');
        // Check if email already exists
        const existing = await db.getUserByEmail(input.email.toLowerCase());
        if (existing) throw new TRPCError({ code: 'CONFLICT', message: 'Email já cadastrado' });
        const passwordHash = await hashPassword(input.password);
        // openId is required by schema; use email as unique identifier for local users
        await db.upsertUser({
          openId: `local:${input.email.toLowerCase()}`,
          name: input.name,
          email: input.email.toLowerCase(),
          loginMethod: 'email',
          role: input.role,
          supplierId: input.supplierId ?? null,
          passwordHash,
          mustChangePassword: input.mustChangePassword,
          lastSignedIn: new Date(),
        });
        const newUser = await db.getUserByEmail(input.email.toLowerCase());
        await logAction(ctx.user.id, ctx.user.name, 'CREATE', 'USER', newUser?.id, { email: input.email, role: input.role }, ctx.req);
        // Send welcome email if requested
        let emailSent = false;
        if (input.sendWelcomeEmail) {
          const loginUrl = input.loginUrl ?? 'https://sportv-cred-hpvfuojj.manus.space/login';
          emailSent = await emailService.sendWelcomeEmail({
            to: input.email.toLowerCase(),
            name: input.name,
            temporaryPassword: input.password,
            loginUrl,
          });
        }
        return { success: true, userId: newUser?.id, emailSent };
      }),
  }),

  // ==========================================================================
  // SUPPLIERS
  // ==========================================================================
  
  suppliers: router({
    list: protectedProcedure.query(async () => {
      return await db.getAllSuppliers();
    }),
    
    getById: protectedProcedure
      .input(z.object({ id: z.number() }))
      .query(async ({ input }) => {
        return await db.getSupplierById(input.id);
      }),
    
    create: tecnologiaOrAdminProcedure
      .input(z.object({
        name: z.string().min(1),
        cnpj: z.string().optional(),
        contactName: z.string().optional(),
        contactEmail: z.string().email().optional(),
        contactPhone: z.string().optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        const result = await db.createSupplier({
          ...input,
          active: true,
        });
        
        await logAction(ctx.user.id, ctx.user.name, 'CREATE', 'SUPPLIER', undefined, input, ctx.req);
        
        return { success: true, id: Number(result[0].insertId) };
      }),
    
    update: tecnologiaOrAdminProcedure
      .input(z.object({
        id: z.number(),
        name: z.string().min(1).optional(),
        cnpj: z.string().optional(),
        contactName: z.string().optional(),
        contactEmail: z.string().email().optional(),
        contactPhone: z.string().optional(),
        active: z.boolean().optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        const { id, ...data } = input;
        await db.updateSupplier(id, data);
        
        await logAction(ctx.user.id, ctx.user.name, 'UPDATE', 'SUPPLIER', id, data, ctx.req);
        
        return { success: true };
      }),
    
    delete: tecnologiaOrAdminProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input, ctx }) => {
        await db.deleteSupplier(input.id);
        
        await logAction(ctx.user.id, ctx.user.name, 'DELETE', 'SUPPLIER', input.id, undefined, ctx.req);
        
        return { success: true };
      }),
  }),

  // ==========================================================================
  // JOB FUNCTIONS
  // ==========================================================================
  
  jobFunctions: router({
    list: protectedProcedure.query(async () => {
      return await db.getAllJobFunctions();
    }),
    
    create: adminProcedure
      .input(z.object({
        name: z.string().min(1),
        description: z.string().optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        const result = await db.createJobFunction({
          ...input,
          active: true,
        });
        
        await logAction(ctx.user.id, ctx.user.name, 'CREATE', 'JOB_FUNCTION', undefined, input, ctx.req);
        
        return { success: true, id: Number(result[0].insertId) };
      }),
    
    update: adminProcedure
      .input(z.object({
        id: z.number(),
        name: z.string().min(1).optional(),
        description: z.string().optional(),
        active: z.boolean().optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        const { id, ...data } = input;
        await db.updateJobFunction(id, data);
        
        await logAction(ctx.user.id, ctx.user.name, 'UPDATE', 'JOB_FUNCTION', id, data, ctx.req);
        
        return { success: true };
      }),
    
    delete: adminProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input, ctx }) => {
        await db.deleteJobFunction(input.id);
        
        await logAction(ctx.user.id, ctx.user.name, 'DELETE', 'JOB_FUNCTION', input.id, undefined, ctx.req);
        
        return { success: true };
      }),
  }),

  // ==========================================================================
  // EVENTS
  // ==========================================================================
  
  events: router({
    list: protectedProcedure.query(async ({ ctx }) => {
      // Use access-controlled event listing
      return await db.getAccessibleEvents(ctx.user.id, false, { role: ctx.user.role, supplierId: ctx.user.supplierId });
    }),
    
    getById: protectedProcedure
      .input(z.object({ id: z.number() }))
      .query(async ({ input, ctx }) => {
        // Check access before returning event
        const canAccess = await db.canUserAccessEvent(ctx.user.id, input.id, { role: ctx.user.role, supplierId: ctx.user.supplierId });
        if (!canAccess) {
          // Log the denied access attempt
          await db.createAuditLog({
            userId: ctx.user.id,
            userName: ctx.user.name || 'Unknown',
            action: 'ACCESS_DENIED',
            entityType: 'EVENT',
            entityId: input.id,
            details: JSON.stringify({ reason: 'Supplier not linked to event' }),
            ipAddress: (ctx.req.headers['x-forwarded-for'] as string) || ctx.req.ip || 'unknown',
            userAgent: ctx.req.headers['user-agent'] || 'unknown',
          });
          throw new TRPCError({ 
            code: 'FORBIDDEN', 
            message: 'Acesso negado. Seu fornecedor não está vinculado a este evento.' 
          });
        }
        return await db.getEventById(input.id);
      }),
    
    getByStatus: protectedProcedure
      .input(z.object({ status: z.string() }))
      .query(async ({ input }) => {
        return await db.getEventsByStatus(input.status);
      }),
    
    search: protectedProcedure
      .input(z.object({
        wo: z.string().optional(),
        federation: z.string().optional(),
        status: z.string().optional(),
        eventType: z.string().optional(),
      }))
      .query(async ({ input }) => {
        return await db.searchEvents(input);
      }),
    
    create: tecnologiaOrAdminProcedure
      .input(z.object({
        name: z.string().min(1),
        wo: z.string().optional(),
        eventDate: z.string(), // ISO date string
        registrationDeadline: z.string(),
        credentialReleaseDate: z.string(),
        location: z.string().optional(),
        confronto: z.string().optional(),
        eventType: z.string().optional(),
        federation: z.string().optional(),
        notes: z.string().optional(),
        isConfidential: z.boolean().optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        const result = await db.createEvent({
          ...input,
          eventDate: input.eventDate as any,
          registrationDeadline: input.registrationDeadline as any,
          credentialReleaseDate: input.credentialReleaseDate as any,
          status: 'aberto',
          active: true,
          createdBy: ctx.user.id,
        });
        
        await logAction(ctx.user.id, ctx.user.name, 'CREATE', 'EVENT', undefined, input, ctx.req);
        
        return { success: true, id: Number(result[0].insertId) };
      }),
    
    update: tecnologiaOrAdminProcedure
      .input(z.object({
        id: z.number(),
        name: z.string().min(1).optional(),
        wo: z.string().optional(),
        eventDate: z.string().optional(),
        registrationDeadline: z.string().optional(),
        credentialReleaseDate: z.string().optional(),
        location: z.string().optional(),
        confronto: z.string().optional(),
        eventType: z.string().optional(),
        federation: z.string().optional(),
        status: z.enum(['aberto', 'em_verificacao', 'extraido', 'enviado', 'concluido']).optional(),
        notes: z.string().optional(),
        active: z.boolean().optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        const { id, ...data } = input;
        
        // Convert date strings to proper format
        const updateData: any = { ...data };
        if (data.eventDate) updateData.eventDate = data.eventDate as any;
        if (data.registrationDeadline) updateData.registrationDeadline = data.registrationDeadline as any;
        if (data.credentialReleaseDate) updateData.credentialReleaseDate = data.credentialReleaseDate as any;
        
        await db.updateEvent(id, updateData);
        
        await logAction(ctx.user.id, ctx.user.name, 'UPDATE', 'EVENT', id, data, ctx.req);
        
        return { success: true };
      }),
    
    getFunctionLimits: protectedProcedure
      .input(z.object({ eventId: z.number() }))
      .query(async ({ input }) => {
        return await db.getEventFunctionLimits(input.eventId);
      }),
    
    setFunctionLimit: tecnologiaOrAdminProcedure
      .input(z.object({
        eventId: z.number(),
        jobFunctionId: z.number(),
        maxCount: z.number().min(0),
      }))
      .mutation(async ({ input, ctx }) => {
        const result = await db.setEventFunctionLimit(input);
        
        await logAction(ctx.user.id, ctx.user.name, 'SET_LIMIT', 'EVENT_FUNCTION_LIMIT', undefined, input, ctx.req);
        
        return { success: true, id: Number(result[0].insertId) };
      }),
    
    delete: tecnologiaOrAdminProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input, ctx }) => {
        await db.deleteEvent(input.id);
        await logAction(ctx.user.id, ctx.user.name, 'DELETE', 'EVENT', input.id, {}, ctx.req);
        return { success: true };
      }),

    /**
     * Returns accreditation status per supplier for a given event.
     * Shows which suppliers have already submitted accreditations (filled)
     * and which are still pending.
     */
    supplierStatus: tecnologiaOrAdminProcedure
      .input(z.object({ eventId: z.number() }))
      .query(async ({ input }) => {
        return await db.getSupplierAccreditationStatus(input.eventId);
      }),
  }),

  // ==========================================================================
  // COLLABORATORS
  // ==========================================================================
  
  collaborators: router({
    list: protectedProcedure.query(async ({ ctx }) => {
      // Admin sees all collaborators
      // Tecnologia sees only collaborators they created (by userId)
      // Esporte sees collaborators created by 'esporte' or 'admin' roles
      // Fornecedor sees only their own supplier's collaborators
      if (ctx.user.role === 'admin') {
        return await db.getAllCollaborators();
      } else if (ctx.user.role === 'tecnologia') {
        // Tecnologia sees collaborators created by 'tecnologia' or 'fornecedor' (not admin, not esporte)
        return await db.getCollaboratorsByCreatedByRoles(['tecnologia', 'fornecedor']);
      } else if (ctx.user.role === 'esporte') {
        return await db.getCollaboratorsByCreatedByRoles(['esporte', 'admin']);
      } else if (ctx.user.supplierId) {
        return await db.getCollaboratorsBySupplier(ctx.user.supplierId);
      }
      return [];
    }),
    
    getById: protectedProcedure
      .input(z.object({ id: z.number() }))
      .query(async ({ input, ctx }) => {
        const collaborator = await db.getCollaboratorById(input.id);
        
        // Fornecedor can only see their own supplier's collaborators
        // Tecnologia can only see collaborators they created
        // Admin can see all
        // Esporte can see collaborators created by 'esporte' or 'admin'
        if (ctx.user.role === 'fornecedor') {
          if (collaborator?.supplierId !== ctx.user.supplierId) {
            throw new TRPCError({ code: 'FORBIDDEN' });
          }
        } else if (ctx.user.role === 'tecnologia') {
          if (collaborator?.createdByRole !== 'tecnologia' && collaborator?.createdByRole !== 'fornecedor') {
            throw new TRPCError({ code: 'FORBIDDEN' });
          }
        } else if (ctx.user.role === 'esporte') {
          if (collaborator?.createdByRole !== 'esporte' && collaborator?.createdByRole !== 'admin') {
            throw new TRPCError({ code: 'FORBIDDEN' });
          }
        }
        
        return collaborator;
      }),
    
    getByCPF: protectedProcedure
      .input(z.object({ cpf: z.string() }))
      .query(async ({ input }) => {
        return await db.getCollaboratorByCPF(input.cpf);
      }),
    
    search: protectedProcedure
      .input(z.object({
        name: z.string().optional(),
        cpf: z.string().optional(),
        email: z.string().optional(),
      }))
      .query(async ({ input, ctx }) => {
        const filters = { ...input };
        
        // Fornecedor can only search their own supplier's collaborators
        // Tecnologia searches only collaborators they created
        // Admin can search all
        // Esporte searches among collaborators created by 'esporte' or 'admin'
        if (ctx.user.role === 'fornecedor' && ctx.user.supplierId) {
          (filters as any).supplierId = ctx.user.supplierId;
        } else if (ctx.user.role === 'tecnologia') {
          // Tecnologia searches among collaborators created by 'tecnologia' or 'fornecedor'
          (filters as any).createdByRoles = ['tecnologia', 'fornecedor'];
        } else if (ctx.user.role === 'esporte') {
          (filters as any).createdByRoles = ['esporte', 'admin'];
        }
        
        return await db.searchCollaborators(filters);
      }),
    
    create: fornecedorProcedure
      .input(z.object({
        supplierId: z.number().optional(),
        name: z.string().min(1),
        cpf: z.string().min(11),
        email: z.union([z.string().email(), z.literal('')]).optional().transform(v => v === '' ? undefined : v),
        phone: z.string().optional(),
        photoUrl: z.string().optional(),
        defaultJobFunctionId: z.number().optional(),
        vehicleInfo: z.string().optional(),
        access: z.string().optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        // Fornecedor/Esporte: must use their own supplierId
        // Tecnologia/Admin: can pass supplierId explicitly in input
        let supplierId = input.supplierId;
        if (ctx.user.role === 'fornecedor' || ctx.user.role === 'esporte') {
          if (!ctx.user.supplierId) {
            throw new TRPCError({ code: 'BAD_REQUEST', message: 'Usuário não vinculado a fornecedor' });
          }
          supplierId = ctx.user.supplierId;
        } else if (ctx.user.role === 'tecnologia') {
          // Tecnologia can use their own supplierId if linked, or pass one explicitly
          if (!supplierId && ctx.user.supplierId) {
            supplierId = ctx.user.supplierId;
          }
        }
        
        if (!supplierId) {
          throw new TRPCError({ code: 'BAD_REQUEST', message: 'Fornecedor é obrigatório' });
        }
        
        // CPF ativo permanece único no sistema. Um cadastro inativo é reativado
        // para evitar que registros ocultos bloqueiem uma nova inclusão manual.
        const existing = await db.getCollaboratorByCPF(input.cpf);
        if (existing) {
          if (existing.active) {
            throw new TRPCError({ code: 'CONFLICT', message: 'CPF já cadastrado' });
          }

          await db.updateCollaborator(existing.id, {
            ...input,
            supplierId,
            active: true,
            createdByRole: ctx.user.role,
            createdBy: ctx.user.id,
          });

          await logAction(ctx.user.id, ctx.user.name, 'UPDATE', 'COLLABORATOR', existing.id, {
            ...input,
            supplierId,
            reactivated: true,
          }, ctx.req);

          return { success: true, id: existing.id, reactivated: true };
        }
        
        const result = await db.createCollaborator({
          ...input,
          supplierId,
          active: true,
          createdByRole: ctx.user.role, // Grava o role do criador para controle de visibilidade
          createdBy: ctx.user.id, // Grava o userId do criador para filtro de tecnologia
        });
        
        await logAction(ctx.user.id, ctx.user.name, 'CREATE', 'COLLABORATOR', undefined, input, ctx.req);
        
        return { success: true, id: Number(result[0].insertId) };
      }),
    
    update: fornecedorProcedure
      .input(z.object({
        id: z.number(),
        name: z.string().min(1).optional(),
        cpf: z.string().min(11).optional(),
        email: z.union([z.string().email(), z.literal('')]).optional().transform(v => v === '' ? undefined : v),
        phone: z.string().optional(),
        supplierId: z.number().optional(),      // allow admin to change supplier
        photoUrl: z.string().optional(),
        photo: z.string().optional(),           // alias from CollaboratorForm
        defaultJobFunctionId: z.number().optional(),
        jobFunctionId: z.number().optional(),   // alias from CollaboratorForm
        vehicleInfo: z.string().optional(),
        access: z.string().optional(),
        active: z.boolean().optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        const { id, photo, jobFunctionId, ...rest } = input;
        
        // Verify ownership for non-admin roles
        if (ctx.user.role === 'fornecedor' || ctx.user.role === 'esporte') {
          const collaborator = await db.getCollaboratorById(id);
          if (collaborator?.supplierId !== ctx.user.supplierId) {
            throw new TRPCError({ code: 'FORBIDDEN' });
          }
        } else if (ctx.user.role === 'tecnologia') {
          const collaborator = await db.getCollaboratorById(id);
          if (collaborator?.createdByRole !== 'tecnologia' && collaborator?.createdByRole !== 'fornecedor') {
            throw new TRPCError({ code: 'FORBIDDEN' });
          }
        }

        // Normalize field aliases from frontend
        const data: Record<string, any> = { ...rest };
        if (photo !== undefined) data.photoUrl = photo;
        if (jobFunctionId !== undefined) data.defaultJobFunctionId = jobFunctionId;

        // Remove undefined values to avoid overwriting with null
        Object.keys(data).forEach(key => {
          if (data[key] === undefined) delete data[key];
        });

        if (Object.keys(data).length > 0) {
          await db.updateCollaborator(id, data);
        }
        
        await logAction(ctx.user.id, ctx.user.name, 'UPDATE', 'COLLABORATOR', id, data, ctx.req);
        
        return { success: true };
      }),
    
    delete: fornecedorProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input, ctx }) => {
        // Verify ownership for non-admin roles
        if (ctx.user.role === 'fornecedor' || ctx.user.role === 'esporte') {
          const collaborator = await db.getCollaboratorById(input.id);
          if (collaborator?.supplierId !== ctx.user.supplierId) {
            throw new TRPCError({ code: 'FORBIDDEN' });
          }
        } else if (ctx.user.role === 'tecnologia') {
          const collaborator = await db.getCollaboratorById(input.id);
          if (collaborator?.createdByRole !== 'tecnologia' && collaborator?.createdByRole !== 'fornecedor') {
            throw new TRPCError({ code: 'FORBIDDEN' });
          }
        }
        
        await db.deleteCollaborator(input.id);
        await logAction(ctx.user.id, ctx.user.name, 'DELETE', 'COLLABORATOR', input.id, {}, ctx.req);
        return { success: true };
      }),

    uploadPhoto: fornecedorProcedure
      .input(z.object({
        collaboratorId: z.number().optional(), // optional: can upload before saving
        base64: z.string(),                    // data:image/...;base64,...
        mimeType: z.string().default('image/jpeg'),
        fileName: z.string().optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        const { storagePut } = await import('./storage');
        // Decode base64 (strip data URI prefix if present)
        const base64Data = input.base64.replace(/^data:[^;]+;base64,/, '');
        const buffer = Buffer.from(base64Data, 'base64');
        const ext = input.mimeType.split('/')[1] || 'jpg';
        const suffix = Math.random().toString(36).slice(2, 8);
        const fileKey = `collaborator-photos/${ctx.user.id}-${Date.now()}-${suffix}.${ext}`;
        const { url } = await storagePut(fileKey, buffer, input.mimeType);
        return { url, key: fileKey };
      }),
  }),

  // ==========================================================================
  // ACCREDITATIONS
  // ==========================================================================
  
  accreditations: router({
    listByEvent: protectedProcedure
      .input(z.object({ eventId: z.number() }))
      .query(async ({ input }) => {
        return await db.getAccreditationsByEvent(input.eventId);
      }),
    
    listByCollaborator: protectedProcedure
      .input(z.object({ collaboratorId: z.number() }))
      .query(async ({ input }) => {
        return await db.getAccreditationsByCollaborator(input.collaboratorId);
      }),
    
    create: fornecedorProcedure
      .input(z.object({
        eventId: z.number(),
        collaboratorId: z.number(),
        jobFunctionId: z.number(),
        notes: z.string().optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        // Verify collaborator ownership for fornecedor
        if (ctx.user.role === 'fornecedor' || ctx.user.role === 'esporte') {
          const collaborator = await db.getCollaboratorById(input.collaboratorId);
          if (collaborator?.supplierId !== ctx.user.supplierId) {
            throw new TRPCError({ code: 'FORBIDDEN' });
          }
        }
        
        // Check function limit
        const limits = await db.getEventFunctionLimits(input.eventId);
        const limit = limits.find(l => l.jobFunctionId === input.jobFunctionId);
        
        if (limit) {
          const currentCount = await db.getAccreditationCountByEventAndFunction(input.eventId, input.jobFunctionId);
          if (currentCount >= limit.maxCount) {
            throw new TRPCError({ 
              code: 'BAD_REQUEST', 
              message: `Limite de ${limit.maxCount} colaboradores para esta função já atingido` 
            });
          }
        }
        
        const result = await db.createAccreditation({
          ...input,
          status: 'aprovado',
          createdBy: ctx.user.id,
          approvedBy: ctx.user.id,
          approvedAt: new Date(),
        });
        
        await logAction(ctx.user.id, ctx.user.name, 'CREATE', 'ACCREDITATION', undefined, input, ctx.req);
        
        return { success: true, id: Number(result[0].insertId) };
      }),
    
    update: protectedProcedure
      .input(z.object({
        id: z.number(),
        status: z.enum(['aprovado', 'credenciado']).optional(),
        notes: z.string().optional(),
        jobFunctionId: z.number().optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        const { id, ...data } = input;
        
        const accreditation = await db.getAccreditationById(id);
        if (!accreditation) {
          throw new TRPCError({ code: 'NOT_FOUND' });
        }
        
        await db.updateAccreditation(id, data);
        
        await logAction(ctx.user.id, ctx.user.name, 'UPDATE', 'ACCREDITATION', id, data, ctx.req);
        
        return { success: true };
      }),
    
    delete: adminProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input, ctx }) => {
        await db.deleteAccreditation(input.id);
        await logAction(ctx.user.id, ctx.user.name, 'DELETE', 'ACCREDITATION', input.id, {}, ctx.req);
        return { success: true };
      }),
  }),

  // ==========================================================================
  // DOCUMENTS
  // ==========================================================================
  
  documents: router({
    listByCollaborator: protectedProcedure
      .input(z.object({ collaboratorId: z.number() }))
      .query(async ({ input }) => {
        return await db.getDocumentsByCollaborator(input.collaboratorId);
      }),
    
    create: fornecedorProcedure
      .input(z.object({
        collaboratorId: z.number(),
        documentType: z.string(),
        fileName: z.string(),
        fileUrl: z.string(),
        fileKey: z.string(),
        mimeType: z.string().optional(),
        fileSize: z.number().optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        const result = await db.createDocument({
          ...input,
          uploadedBy: ctx.user.id,
        });
        
        await logAction(ctx.user.id, ctx.user.name, 'UPLOAD', 'DOCUMENT', undefined, input, ctx.req);
        
        return { success: true, id: Number(result[0].insertId) };
      }),
    
    delete: fornecedorProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input, ctx }) => {
        await db.deleteDocument(input.id);
        
        await logAction(ctx.user.id, ctx.user.name, 'DELETE', 'DOCUMENT', input.id, undefined, ctx.req);
        
        return { success: true };
      }),
  }),

  // ==========================================================================
  // AUDIT LOGS
  // ==========================================================================
  
  auditLogs: router({
    list: adminProcedure
      .input(z.object({
        userId: z.number().optional(),
        entityType: z.string().optional(),
        entityId: z.number().optional(),
        action: z.string().optional(),
        startDate: z.date().optional(),
        endDate: z.date().optional(),
        limit: z.number().optional(),
      }))
      .query(async ({ input }) => {
        return await db.getAuditLogs(input);
      }),
  }),

  // ==========================================================================
  // EXPORTS
  // ==========================================================================
  
  exports: exportRouter,
  
  // ==========================================================================
  // BATCH IMPORTS
  // ==========================================================================
  
  batchImports: batchImportRouter,
  
  // ==========================================================================
  // DASHBOARD
  // ==========================================================================
  
  dashboard: router({
    stats: protectedProcedure.query(async ({ ctx }) => {
      const role = ctx.user.role;
      const supplierId = ctx.user.supplierId;
      console.log('[Dashboard] userId:', ctx.user.id, 'role:', role, 'supplierId:', supplierId);

      let events: Awaited<ReturnType<typeof db.getAllEvents>> = [];
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      let collaborators: any[] = [];

      if (role === 'admin' || role === 'tecnologia' || role === 'esporte') {
        // Admin, tecnologia and esporte see all events
        events = await db.getAllEvents();
        collaborators = role === 'esporte'
          ? await db.getCollaboratorsByCreatedByRoles(['esporte', 'admin'])
          : await db.getAllCollaborators();
      } else if (role === 'fornecedor') {
        // Supplier sees only their linked events and their collaborators
        events = await db.getAccessibleEvents(ctx.user.id, false, { role, supplierId });
        collaborators = supplierId
          ? await db.getCollaboratorsBySupplier(supplierId)
          : [];
      } else {
        events = [];
        collaborators = [];
      }

      const activeEvents = events.filter(e => e.status === 'aberto' || e.status === 'em_verificacao');
      const completedEvents = events.filter(e => e.status === 'concluido');

      return {
        totalEvents: events.length,
        activeEvents: activeEvents.length,
        completedEvents: completedEvents.length,
        totalCollaborators: collaborators.length,
      };
    }),
  }),

  // ==========================================================================
  // PUBLIC CONSULTATION
  // ==========================================================================
  
  public: router({
    searchAccreditation: publicProcedure
      .input(z.object({
        cpf: z.string().optional(),
        name: z.string().optional(),
      }))
      .query(async ({ input }) => {
        if (!input.cpf && !input.name) {
          return [];
        }
        
        let collaborator;
        if (input.cpf) {
          collaborator = await db.getCollaboratorByCPF(input.cpf);
        } else if (input.name) {
          const results = await db.searchCollaborators({ name: input.name });
          collaborator = results[0];
        }
        
        if (!collaborator) {
          return [];
        }
        
        const accreditations = await db.getAccreditationsByCollaborator(collaborator.id);
        
        return accreditations.map(acc => ({
          collaboratorName: collaborator.name,
          collaboratorCPF: collaborator.cpf,
          eventId: acc.eventId,
          status: acc.status,
          createdAt: acc.createdAt,
        }));
      }),
   }),

  // ============================================================================
  // USER MANAGEMENT (admin only)
  // ============================================================================
  users: router({
    list: tecnologiaOrAdminProcedure.query(async () => {
      return await db.getAllUsersWithSupplier();
    }),

    update: adminProcedure
      .input(z.object({
        userId: z.number(),
        name: z.string().min(1).optional(),
        role: z.enum(['admin', 'tecnologia', 'fornecedor', 'esporte', 'consulta']).optional(),
        supplierId: z.number().nullable().optional(),
        active: z.boolean().optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        const { userId, ...data } = input;
        // Prevent admin from deactivating themselves
        if (userId === ctx.user.id && data.active === false) {
          throw new TRPCError({ code: 'BAD_REQUEST', message: 'Você não pode desativar sua própria conta' });
        }
        // Prevent admin from removing their own admin role
        if (userId === ctx.user.id && data.role && data.role !== 'admin') {
          throw new TRPCError({ code: 'BAD_REQUEST', message: 'Você não pode alterar seu próprio perfil' });
        }
        await db.updateUserProfile(userId, data);
        await logAction(ctx.user.id, ctx.user.name, 'UPDATE', 'USER', userId, data, ctx.req);
        return { success: true };
      }),
  }),
});
export type AppRouter = typeof appRouter;
