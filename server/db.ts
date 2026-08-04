import { eq, and, desc, asc, sql, inArray, like, or } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { 
  InsertUser, users,
  suppliers, InsertSupplier,
  jobFunctions, InsertJobFunction,
  events, InsertEvent,
  eventFunctionLimits, InsertEventFunctionLimit,
  collaborators, InsertCollaborator,
  accreditations, InsertAccreditation,
  documents, InsertDocument,
  auditLogs, InsertAuditLog,
  notifications, InsertNotification,
  batchImports, InsertBatchImport,
  exports as exportsTable, InsertExport,
  eventSuppliers, InsertEventSupplier,
  vehicles, InsertVehicle,
  eventVehicles, InsertEventVehicle,
  passwordResetTokens, InsertPasswordResetToken
} from "../drizzle/schema";
import { ENV } from './_core/env';

let _db: ReturnType<typeof drizzle> | null = null;

export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

// ============================================================================
// USER MANAGEMENT
// ============================================================================

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }

  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot upsert user: database not available");
    return;
  }

  try {
    const values: InsertUser = {
      openId: user.openId,
    };
    const updateSet: Record<string, unknown> = {};

    const textFields = ["name", "email", "loginMethod"] as const;
    type TextField = (typeof textFields)[number];

    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };

    textFields.forEach(assignNullable);

    if (user.lastSignedIn !== undefined) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    if (user.role !== undefined) {
      values.role = user.role;
      updateSet.role = user.role;
    } else if (user.openId === ENV.ownerOpenId) {
      values.role = 'admin';
      updateSet.role = 'admin';
    }
    if (user.supplierId !== undefined) {
      values.supplierId = user.supplierId;
      updateSet.supplierId = user.supplierId;
    }
    if (user.passwordHash !== undefined) {
      values.passwordHash = user.passwordHash;
      updateSet.passwordHash = user.passwordHash;
    }
    if (user.mustChangePassword !== undefined) {
      values.mustChangePassword = user.mustChangePassword;
      updateSet.mustChangePassword = user.mustChangePassword;
    }
    if (!values.lastSignedIn) {
      values.lastSignedIn = new Date();
    }

    if (Object.keys(updateSet).length === 0) {
      updateSet.lastSignedIn = new Date();
    }

    await db.insert(users).values(values).onDuplicateKeyUpdate({
      set: updateSet,
    });
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user: database not available");
    return undefined;
  }

  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

export async function getUserById(id: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(users).where(eq(users.id, id)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

export async function getUserByEmail(email: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(users).where(eq(users.email, email)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

export async function getAllUsersByEmail(email: string) {
  const db = await getDb();
  if (!db) return [];
  return await db.select().from(users).where(eq(users.email, email));
}

export async function getAllUsers() {
  const db = await getDb();
  if (!db) return [];
  return await db.select().from(users).orderBy(desc(users.createdAt));
}

export async function getUsersByRole(role: 'admin' | 'tecnologia' | 'fornecedor' | 'esporte' | 'consulta') {
  const db = await getDb();
  if (!db) return [];
  return await db.select().from(users).where(eq(users.role, role));
}

export async function updateUserRole(userId: number, role: 'admin' | 'tecnologia' | 'fornecedor' | 'esporte' | 'consulta') {
  const db = await getDb();
  if (!db) return;
  await db.update(users).set({ role }).where(eq(users.id, userId));
}

// ============================================================================
// SUPPLIERS
// ============================================================================

export async function createSupplier(supplier: InsertSupplier) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(suppliers).values(supplier);
  return result;
}

export async function getSupplierById(id: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(suppliers).where(eq(suppliers.id, id)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

export async function getAllSuppliers() {
  const db = await getDb();
  if (!db) return [];
  return await db.select().from(suppliers).where(eq(suppliers.active, true)).orderBy(suppliers.name);
}

export async function updateSupplier(id: number, data: Partial<InsertSupplier>) {
  const db = await getDb();
  if (!db) return;
  await db.update(suppliers).set(data).where(eq(suppliers.id, id));
}

export async function deleteSupplier(id: number) {
  const db = await getDb();
  if (!db) return;
  await db.update(suppliers).set({ active: false }).where(eq(suppliers.id, id));
}

// ============================================================================
// JOB FUNCTIONS
// ============================================================================

export async function createJobFunction(jobFunction: InsertJobFunction) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(jobFunctions).values(jobFunction);
  return result;
}

export async function getJobFunctionById(id: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(jobFunctions).where(eq(jobFunctions.id, id)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

export async function getAllJobFunctions() {
  const db = await getDb();
  if (!db) return [];
  return await db.select().from(jobFunctions).where(eq(jobFunctions.active, true)).orderBy(jobFunctions.name);
}

export async function updateJobFunction(id: number, data: Partial<InsertJobFunction>) {
  const db = await getDb();
  if (!db) return;
  await db.update(jobFunctions).set(data).where(eq(jobFunctions.id, id));
}

export async function deleteJobFunction(id: number) {
  const db = await getDb();
  if (!db) return;
  await db.update(jobFunctions).set({ active: false }).where(eq(jobFunctions.id, id));
}

// ============================================================================
// EVENTS
// ============================================================================

export async function createEvent(event: InsertEvent) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(events).values(event);
  return result;
}

export async function getEventById(id: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(events).where(eq(events.id, id)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

export async function getAllEvents() {
  const db = await getDb();
  if (!db) return [];
  return await db.select().from(events).where(eq(events.active, true)).orderBy(asc(events.eventDate));
}

export async function getEventsByStatus(status: string) {
  const db = await getDb();
  if (!db) return [];
  return await db.select().from(events)
    .where(and(
      eq(events.active, true),
      eq(events.status, status as any)
    ))
    .orderBy(asc(events.eventDate));
}

export async function updateEvent(id: number, data: Partial<InsertEvent>) {
  const db = await getDb();
  if (!db) return;
  await db.update(events).set(data).where(eq(events.id, id));
}

export async function deleteEvent(id: number) {
  const db = await getDb();
  if (!db) return;
  // Soft delete by setting active to false
  await db.update(events).set({ active: false }).where(eq(events.id, id));
}

export async function searchEvents(filters: {
  wo?: string;
  federation?: string;
  status?: string;
  eventType?: string;
}) {
  const db = await getDb();
  if (!db) return [];
  
  const conditions = [eq(events.active, true)];
  
  if (filters.wo) {
    conditions.push(like(events.wo, `%${filters.wo}%`));
  }
  if (filters.federation) {
    conditions.push(eq(events.federation, filters.federation));
  }
  if (filters.status) {
    conditions.push(eq(events.status, filters.status as any));
  }
  if (filters.eventType) {
    conditions.push(eq(events.eventType, filters.eventType));
  }
  
  return await db.select().from(events).where(and(...conditions)).orderBy(asc(events.eventDate));
}

// ============================================================================
// EVENT FUNCTION LIMITS
// ============================================================================

export async function setEventFunctionLimit(limit: InsertEventFunctionLimit) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(eventFunctionLimits).values(limit);
  return result;
}

export async function getEventFunctionLimits(eventId: number) {
  const db = await getDb();
  if (!db) return [];
  return await db.select().from(eventFunctionLimits).where(eq(eventFunctionLimits.eventId, eventId));
}

export async function updateEventFunctionLimit(id: number, maxCount: number) {
  const db = await getDb();
  if (!db) return;
  await db.update(eventFunctionLimits).set({ maxCount }).where(eq(eventFunctionLimits.id, id));
}

// ============================================================================
// COLLABORATORS
// ============================================================================

export async function createCollaborator(collaborator: InsertCollaborator) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(collaborators).values(collaborator);
  return result;
}

export async function getCollaboratorById(id: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(collaborators).where(eq(collaborators.id, id)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

export async function getCollaboratorByCPF(cpf: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(collaborators).where(eq(collaborators.cpf, cpf)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

export async function getCollaboratorsBySupplier(supplierId: number) {
  const db = await getDb();
  if (!db) return [];
  return await db.select().from(collaborators)
    .where(and(
      eq(collaborators.supplierId, supplierId),
      eq(collaborators.active, true)
    ))
    .orderBy(collaborators.name);
}

export async function getAllCollaborators() {
  const db = await getDb();
  if (!db) return [];
  const rows = await db
    .select({
      id: collaborators.id,
      supplierId: collaborators.supplierId,
      supplierName: suppliers.name,
      name: collaborators.name,
      cpf: collaborators.cpf,
      email: collaborators.email,
      phone: collaborators.phone,
      photoUrl: collaborators.photoUrl,
      defaultJobFunctionId: collaborators.defaultJobFunctionId,
      vehicleInfo: collaborators.vehicleInfo,
      access: collaborators.access,
      active: collaborators.active,
      createdByRole: collaborators.createdByRole,
      createdBy: collaborators.createdBy,
      createdAt: collaborators.createdAt,
      updatedAt: collaborators.updatedAt,
    })
    .from(collaborators)
    .leftJoin(suppliers, eq(collaborators.supplierId, suppliers.id))
    .where(eq(collaborators.active, true))
    .orderBy(collaborators.name);
  return rows;
}

// Retorna colaboradores criados por um usuário específico (por userId)
export async function getCollaboratorsByCreatedBy(userId: number) {
  const db = await getDb();
  if (!db) return [];
  const rows = await db
    .select({
      id: collaborators.id,
      supplierId: collaborators.supplierId,
      supplierName: suppliers.name,
      name: collaborators.name,
      cpf: collaborators.cpf,
      email: collaborators.email,
      phone: collaborators.phone,
      photoUrl: collaborators.photoUrl,
      defaultJobFunctionId: collaborators.defaultJobFunctionId,
      vehicleInfo: collaborators.vehicleInfo,
      access: collaborators.access,
      active: collaborators.active,
      createdByRole: collaborators.createdByRole,
      createdBy: collaborators.createdBy,
      createdAt: collaborators.createdAt,
      updatedAt: collaborators.updatedAt,
    })
    .from(collaborators)
    .leftJoin(suppliers, eq(collaborators.supplierId, suppliers.id))
    .where(and(
      eq(collaborators.active, true),
      eq(collaborators.createdBy, userId)
    ))
    .orderBy(collaborators.name);
  return rows;
}

// Retorna colaboradores criados por roles específicas (ex: ['esporte', 'admin'])
export async function getCollaboratorsByCreatedByRoles(roles: string[]) {
  const db = await getDb();
  if (!db) return [];
  const rows = await db
    .select({
      id: collaborators.id,
      supplierId: collaborators.supplierId,
      supplierName: suppliers.name,
      name: collaborators.name,
      cpf: collaborators.cpf,
      email: collaborators.email,
      phone: collaborators.phone,
      photoUrl: collaborators.photoUrl,
      defaultJobFunctionId: collaborators.defaultJobFunctionId,
      vehicleInfo: collaborators.vehicleInfo,
      access: collaborators.access,
      active: collaborators.active,
      createdByRole: collaborators.createdByRole,
      createdBy: collaborators.createdBy,
      createdAt: collaborators.createdAt,
      updatedAt: collaborators.updatedAt,
    })
    .from(collaborators)
    .leftJoin(suppliers, eq(collaborators.supplierId, suppliers.id))
    .where(and(
      eq(collaborators.active, true),
      inArray(collaborators.createdByRole, roles)
    ))
    .orderBy(collaborators.name);
  return rows;
}

export async function updateCollaborator(id: number, data: Partial<InsertCollaborator>) {
  const db = await getDb();
  if (!db) return;
  await db.update(collaborators).set(data).where(eq(collaborators.id, id));
}

export async function deleteCollaborator(id: number) {
  const db = await getDb();
  if (!db) return;
  // Soft delete by setting active to false
  await db.update(collaborators).set({ active: false }).where(eq(collaborators.id, id));
}

export async function searchCollaborators(filters: {
  supplierId?: number;
  name?: string;
  cpf?: string;
  email?: string;
  createdByRoles?: string[];
  createdBy?: number;
}) {
  const db = await getDb();
  if (!db) return [];
  
  const conditions = [eq(collaborators.active, true)];
  
  if (filters.supplierId) {
    conditions.push(eq(collaborators.supplierId, filters.supplierId));
  }
  if (filters.createdByRoles && filters.createdByRoles.length > 0) {
    conditions.push(inArray(collaborators.createdByRole, filters.createdByRoles));
  }
  if (filters.createdBy !== undefined) {
    conditions.push(eq(collaborators.createdBy, filters.createdBy));
  }
  if (filters.name) {
    conditions.push(like(collaborators.name, `%${filters.name}%`));
  }
  if (filters.cpf) {
    conditions.push(like(collaborators.cpf, `%${filters.cpf}%`));
  }
  if (filters.email) {
    conditions.push(like(collaborators.email, `%${filters.email}%`));
  }
  
  const rows = await db
    .select({
      id: collaborators.id,
      supplierId: collaborators.supplierId,
      supplierName: suppliers.name,
      name: collaborators.name,
      cpf: collaborators.cpf,
      email: collaborators.email,
      phone: collaborators.phone,
      photoUrl: collaborators.photoUrl,
      defaultJobFunctionId: collaborators.defaultJobFunctionId,
      vehicleInfo: collaborators.vehicleInfo,
      access: collaborators.access,
      active: collaborators.active,
      createdByRole: collaborators.createdByRole,
      createdBy: collaborators.createdBy,
      createdAt: collaborators.createdAt,
      updatedAt: collaborators.updatedAt,
    })
    .from(collaborators)
    .leftJoin(suppliers, eq(collaborators.supplierId, suppliers.id))
    .where(and(...conditions))
    .orderBy(collaborators.name);
  return rows;
}

// ============================================================================
// ACCREDITATIONS
// ============================================================================

export async function createAccreditation(accreditation: InsertAccreditation) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(accreditations).values(accreditation);
  return result;
}

export async function getAccreditationById(id: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(accreditations).where(eq(accreditations.id, id)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

export async function getAccreditationsByEvent(eventId: number) {
  const db = await getDb();
  if (!db) return [];
  return await db.select().from(accreditations)
    .where(eq(accreditations.eventId, eventId))
    .orderBy(desc(accreditations.createdAt));
}

export async function getAccreditationsByCollaborator(collaboratorId: number) {
  const db = await getDb();
  if (!db) return [];
  return await db.select().from(accreditations)
    .where(eq(accreditations.collaboratorId, collaboratorId))
    .orderBy(desc(accreditations.createdAt));
}

export async function updateAccreditation(id: number, data: Partial<InsertAccreditation>) {
  const db = await getDb();
  if (!db) return;
  await db.update(accreditations).set(data).where(eq(accreditations.id, id));
}

export async function deleteAccreditation(id: number) {
  const db = await getDb();
  if (!db) return;
  await db.delete(accreditations).where(eq(accreditations.id, id));
}

export async function getAccreditationCountByEventAndFunction(eventId: number, jobFunctionId: number) {
  const db = await getDb();
  if (!db) return 0;
  
  const result = await db.select({ count: sql<number>`count(*)` })
    .from(accreditations)
    .where(and(
      eq(accreditations.eventId, eventId),
      eq(accreditations.jobFunctionId, jobFunctionId),
      inArray(accreditations.status, ['pendente', 'aprovado', 'credenciado'])
    ));
  
  return result[0]?.count || 0;
}

// ============================================================================
// DOCUMENTS
// ============================================================================

export async function createDocument(document: InsertDocument) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(documents).values(document);
  return result;
}

export async function getDocumentsByCollaborator(collaboratorId: number) {
  const db = await getDb();
  if (!db) return [];
  return await db.select().from(documents)
    .where(eq(documents.collaboratorId, collaboratorId))
    .orderBy(desc(documents.uploadedAt));
}

export async function deleteDocument(id: number) {
  const db = await getDb();
  if (!db) return;
  await db.delete(documents).where(eq(documents.id, id));
}

// ============================================================================
// AUDIT LOGS
// ============================================================================

export async function createAuditLog(log: InsertAuditLog) {
  const db = await getDb();
  if (!db) return;
  try {
    await db.insert(auditLogs).values(log);
  } catch (error) {
    console.error("[Database] Failed to create audit log:", error);
  }
}

export async function getAuditLogs(filters?: {
  userId?: number;
  entityType?: string;
  entityId?: number;
  action?: string;
  startDate?: Date;
  endDate?: Date;
  limit?: number;
}) {
  const db = await getDb();
  if (!db) return [];
  
  const conditions = [];
  
  if (filters?.userId) {
    conditions.push(eq(auditLogs.userId, filters.userId));
  }
  if (filters?.entityType) {
    conditions.push(eq(auditLogs.entityType, filters.entityType));
  }
  if (filters?.entityId) {
    conditions.push(eq(auditLogs.entityId, filters.entityId));
  }
  if (filters?.action) {
    conditions.push(eq(auditLogs.action, filters.action));
  }
  if (filters?.startDate) {
    conditions.push(sql`${auditLogs.createdAt} >= ${filters.startDate}`);
  }
  if (filters?.endDate) {
    conditions.push(sql`${auditLogs.createdAt} <= ${filters.endDate}`);
  }
  
  let query = db.select().from(auditLogs);
  
  if (conditions.length > 0) {
    query = query.where(and(...conditions)) as any;
  }
  
  query = query.orderBy(desc(auditLogs.createdAt)) as any;
  
  if (filters?.limit) {
    query = query.limit(filters.limit) as any;
  }
  
  return await query;
}

// ============================================================================
// NOTIFICATIONS
// ============================================================================

export async function createNotification(notification: InsertNotification) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(notifications).values(notification);
  return result;
}

export async function getPendingNotifications() {
  const db = await getDb();
  if (!db) return [];
  return await db.select().from(notifications)
    .where(eq(notifications.status, 'pending'))
    .orderBy(notifications.createdAt);
}

export async function updateNotificationStatus(id: number, status: 'sent' | 'failed', errorMessage?: string) {
  const db = await getDb();
  if (!db) return;
  await db.update(notifications).set({
    status,
    sentAt: status === 'sent' ? new Date() : undefined,
    errorMessage
  }).where(eq(notifications.id, id));
}

// ============================================================================
// BATCH IMPORTS
// ============================================================================

export async function createBatchImport(batchImport: InsertBatchImport) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(batchImports).values(batchImport);
  return result;
}

export async function getBatchImportById(id: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(batchImports).where(eq(batchImports.id, id)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

export async function updateBatchImport(id: number, data: Partial<InsertBatchImport>) {
  const db = await getDb();
  if (!db) return;
  await db.update(batchImports).set(data).where(eq(batchImports.id, id));
}

export async function getBatchImportsBySupplier(supplierId: number) {
  const db = await getDb();
  if (!db) return [];
  // supplierId=0 means fetch all (admin)
  if (supplierId === 0) {
    return await db.select().from(batchImports).orderBy(desc(batchImports.createdAt));
  }
  return await db.select().from(batchImports)
    .where(eq(batchImports.supplierId, supplierId))
    .orderBy(desc(batchImports.createdAt));
}

// ============================================================================
// EXPORTS
// ============================================================================

export async function createExport(exportRecord: InsertExport) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(exportsTable).values(exportRecord);
  return result;
}

export async function getExportsByEvent(eventId: number) {
  const db = await getDb();
  if (!db) return [];
  return await db.select().from(exportsTable)
    .where(eq(exportsTable.eventId, eventId))
    .orderBy(desc(exportsTable.exportedAt));
}

export async function getAllExports() {
  const db = await getDb();
  if (!db) return [];
  return await db.select().from(exportsTable)
    .orderBy(desc(exportsTable.exportedAt))
    .limit(100);
}


// ============================================================================
// EVENT SUPPLIER ACCESS CONTROL
// ============================================================================

export async function grantEventAccess(eventSupplier: InsertEventSupplier) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  const [result] = await db.insert(eventSuppliers).values(eventSupplier);
  return Number((result as any).insertId);
}

export async function revokeEventAccess(eventId: number, supplierId: number, revokedBy: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  await db.update(eventSuppliers)
    .set({ 
      active: false, 
      revokedBy,
      revokedAt: new Date()
    })
    .where(
      and(
        eq(eventSuppliers.eventId, eventId),
        eq(eventSuppliers.supplierId, supplierId)
      )
    );
}

export async function getEventSupplierAccess(eventId: number, supplierId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  const result = await db.select()
    .from(eventSuppliers)
    .where(
      and(
        eq(eventSuppliers.eventId, eventId),
        eq(eventSuppliers.supplierId, supplierId),
        eq(eventSuppliers.active, true)
      )
    )
    .limit(1);
  
  return result.length > 0 ? result[0] : null;
}

export async function getEventSuppliers(eventId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  return await db.select()
    .from(eventSuppliers)
    .where(eq(eventSuppliers.eventId, eventId))
    .orderBy(desc(eventSuppliers.createdAt));
}

export async function getSupplierEvents(supplierId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  return await db.select()
    .from(eventSuppliers)
    .where(
      and(
        eq(eventSuppliers.supplierId, supplierId),
        eq(eventSuppliers.active, true)
      )
    )
    .orderBy(desc(eventSuppliers.createdAt));
}

/**
 * Check if a user can access an event
 * Rules:
 * - Admin can access all events
 * - External users (fornecedor) can only access events where their supplier is granted access
 * - Confidential events require explicit access grant
 */
export async function canUserAccessEvent(userId: number, eventId: number, userOverride?: { role: string; supplierId?: number | null }): Promise<boolean> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  // Use provided user data or fetch from DB
  let userRole: string;
  let userSupplierId: number | null | undefined;
  
  if (userOverride) {
    userRole = userOverride.role;
    userSupplierId = userOverride.supplierId;
  } else {
    const user = await getUserById(userId);
    if (!user) return false;
    userRole = user.role;
    userSupplierId = user.supplierId;
  }
  
  // Admin, tecnologia and esporte can access all events
  if (userRole === 'admin' || userRole === 'tecnologia' || userRole === 'esporte') return true;
  
  // Get event
  const event = await getEventById(eventId);
  if (!event || !event.active) return false;
  
  // External user must have supplier
  if (!userSupplierId) return false;
  
  // Check if supplier has access to this event
  const access = await getEventSupplierAccess(eventId, userSupplierId);
  return access !== null;
}

/**
 * Get accessible events for a user
 * Rules:
 * - Admin sees all active events
 * - External users see only events their supplier has access to
 * - Past events are excluded from default listing
 */
export async function getAccessibleEvents(userId: number, includePast: boolean = false, userOverride?: { role: string; supplierId?: number | null }) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  // Use provided user data or fetch from DB
  let userRole: string;
  let userSupplierId: number | null | undefined;
  
  if (userOverride) {
    userRole = userOverride.role;
    userSupplierId = userOverride.supplierId;
  } else {
    const user = await getUserById(userId);
    if (!user) return [];
    userRole = user.role;
    userSupplierId = user.supplierId;
  }
  
  // Admin, tecnologia and esporte see all events
  if (userRole === 'admin' || userRole === 'tecnologia' || userRole === 'esporte') {
    return await db.select()
      .from(events)
      .where(eq(events.active, true))
      .orderBy(asc(events.eventDate));
  }
  
  // External user - get events their supplier has access to
  if (!userSupplierId) return [];
  
  const supplierAccess = await getSupplierEvents(userSupplierId);
  if (supplierAccess.length === 0) return [];
  
  const eventIds = supplierAccess.map(access => access.eventId);
  
  return await db.select()
    .from(events)
    .where(and(
      eq(events.active, true),
      inArray(events.id, eventIds)
    ))
    .orderBy(asc(events.eventDate));
}

// ============================================================================
// VEHICLES
// ============================================================================


export async function getVehicles(supplierId?: number, includeInactive = false) {
  const db = await getDb();
  if (!db) return [];

  const conditions: ReturnType<typeof eq>[] = [];
  if (supplierId) conditions.push(eq(vehicles.supplierId, supplierId));
  if (!includeInactive) conditions.push(eq(vehicles.active, true));

  return await db.select({
    id: vehicles.id,
    supplierId: vehicles.supplierId,
    plate: vehicles.plate,
    model: vehicles.model,
    brand: vehicles.brand,
    color: vehicles.color,
    year: vehicles.year,
    notes: vehicles.notes,
    active: vehicles.active,
    createdAt: vehicles.createdAt,
    updatedAt: vehicles.updatedAt,
    supplierName: suppliers.name,
  })
    .from(vehicles)
    .leftJoin(suppliers, eq(vehicles.supplierId, suppliers.id))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(vehicles.plate);
}

export async function getVehicleById(id: number) {
  const db = await getDb();
  if (!db) return undefined;

  const result = await db.select({
    id: vehicles.id,
    supplierId: vehicles.supplierId,
    plate: vehicles.plate,
    model: vehicles.model,
    brand: vehicles.brand,
    color: vehicles.color,
    year: vehicles.year,
    notes: vehicles.notes,
    active: vehicles.active,
    createdAt: vehicles.createdAt,
    updatedAt: vehicles.updatedAt,
    supplierName: suppliers.name,
  })
    .from(vehicles)
    .leftJoin(suppliers, eq(vehicles.supplierId, suppliers.id))
    .where(eq(vehicles.id, id))
    .limit(1);

  return result[0];
}

export async function createVehicle(data: InsertVehicle) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const [result] = await db.insert(vehicles).values(data);
  return (result as { insertId: number }).insertId;
}

export async function updateVehicle(id: number, data: Partial<InsertVehicle>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  await db.update(vehicles).set(data).where(eq(vehicles.id, id));
}

export async function deleteVehicle(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  await db.update(vehicles).set({ active: false }).where(eq(vehicles.id, id));
}

// ============================================================================
// EVENT VEHICLES
// ============================================================================

export async function getEventVehicles(eventId: number) {
  const db = await getDb();
  if (!db) return [];

  return await db.select({
    id: eventVehicles.id,
    eventId: eventVehicles.eventId,
    vehicleId: eventVehicles.vehicleId,
    driverName: eventVehicles.driverName,
    driverCpf: eventVehicles.driverCpf,
    arrivalDateTime: eventVehicles.arrivalDateTime,
    status: eventVehicles.status,
    notes: eventVehicles.notes,
    createdBy: eventVehicles.createdBy,
    createdAt: eventVehicles.createdAt,
    updatedAt: eventVehicles.updatedAt,
    plate: vehicles.plate,
    model: vehicles.model,
    brand: vehicles.brand,
    color: vehicles.color,
    year: vehicles.year,
    supplierId: vehicles.supplierId,
    supplierName: suppliers.name,
  })
    .from(eventVehicles)
    .innerJoin(vehicles, eq(eventVehicles.vehicleId, vehicles.id))
    .leftJoin(suppliers, eq(vehicles.supplierId, suppliers.id))
    .where(eq(eventVehicles.eventId, eventId))
    .orderBy(vehicles.plate);
}

export async function addVehicleToEvent(data: InsertEventVehicle) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  // Check if vehicle is already in this event
  const existing = await db.select()
    .from(eventVehicles)
    .where(and(
      eq(eventVehicles.eventId, data.eventId),
      eq(eventVehicles.vehicleId, data.vehicleId)
    ))
    .limit(1);

  if (existing.length > 0) {
    throw new Error("Veículo já credenciado neste evento");
  }

  const [result] = await db.insert(eventVehicles).values(data);
  return (result as { insertId: number }).insertId;
}

export async function updateEventVehicle(id: number, data: Partial<InsertEventVehicle>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  await db.update(eventVehicles).set(data).where(eq(eventVehicles.id, id));
}

export async function getEventVehicleById(id: number) {
  const db = await getDb();
  if (!db) return null;
  const rows = await db.select({
    id: eventVehicles.id,
    eventId: eventVehicles.eventId,
    vehicleId: eventVehicles.vehicleId,
    supplierId: vehicles.supplierId,
  })
    .from(eventVehicles)
    .innerJoin(vehicles, eq(eventVehicles.vehicleId, vehicles.id))
    .where(eq(eventVehicles.id, id))
    .limit(1);
  return rows[0] ?? null;
}

export async function removeVehicleFromEvent(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  await db.delete(eventVehicles).where(eq(eventVehicles.id, id));
}

// ============================================================================
// USER MANAGEMENT
// ============================================================================
export async function getAllUsersWithSupplier() {
  const db = await getDb();
  if (!db) return [];
  return await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      role: users.role,
      supplierId: users.supplierId,
      active: users.active,
      createdAt: users.createdAt,
      lastSignedIn: users.lastSignedIn,
      supplierName: suppliers.name,
    })
    .from(users)
    .leftJoin(suppliers, eq(users.supplierId, suppliers.id))
    .orderBy(desc(users.createdAt));
}

export async function updateUserProfile(
  userId: number,
  data: { role?: 'admin' | 'tecnologia' | 'fornecedor' | 'esporte' | 'consulta'; supplierId?: number | null; active?: boolean; passwordHash?: string; mustChangePassword?: boolean; lastSignedIn?: Date }
) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(users).set(data).where(eq(users.id, userId));
}

// ============================================================================
// SUPPLIER ACCREDITATION STATUS
// ============================================================================
/**
 * Returns accreditation status per supplier for a given event.
 * For each supplier linked to the event (via event_suppliers), returns:
 * - supplierId, supplierName, supplierEmail, supplierContact
 * - totalCollaborators: total collaborators registered for this supplier
 * - totalAccreditations: total submitted (any status) for this event
 * - pendingAccreditations, approvedAccreditations, rejectedAccreditations
 * - status: 'filled' if totalAccreditations > 0, 'pending' otherwise
 */
export async function getSupplierAccreditationStatus(eventId: number) {
  const db = await getDb();
  if (!db) return [];

  // Get all active suppliers linked to this event
  const eventSupplierRows = await db
    .select({
      supplierId: eventSuppliers.supplierId,
      supplierName: suppliers.name,
      supplierEmail: suppliers.contactEmail,
      supplierContact: suppliers.contactName,
    })
    .from(eventSuppliers)
    .leftJoin(suppliers, eq(eventSuppliers.supplierId, suppliers.id))
    .where(and(eq(eventSuppliers.eventId, eventId), eq(eventSuppliers.active, true)))
    .orderBy(suppliers.name);

  if (eventSupplierRows.length === 0) return [];

  // For each supplier, count accreditations by status
  const results = await Promise.all(
    eventSupplierRows.map(async (row) => {
      // Get collaborator IDs for this supplier
      const supplierCollaborators = await db
        .select({ id: collaborators.id })
        .from(collaborators)
        .where(eq(collaborators.supplierId, row.supplierId));

      const collaboratorIds = supplierCollaborators.map((c) => c.id);

      if (collaboratorIds.length === 0) {
        return {
          supplierId: row.supplierId,
          supplierName: row.supplierName || '',
          supplierEmail: row.supplierEmail || '',
          supplierContact: row.supplierContact || '',
          totalCollaborators: 0,
          totalAccreditations: 0,
          pendingAccreditations: 0,
          approvedAccreditations: 0,
          rejectedAccreditations: 0,
          credentialedAccreditations: 0,
          status: 'pending' as const,
        };
      }

      const accRows = await db
        .select({
          status: accreditations.status,
          count: sql<number>`count(*)`,
        })
        .from(accreditations)
        .where(
          and(
            eq(accreditations.eventId, eventId),
            inArray(accreditations.collaboratorId, collaboratorIds)
          )
        )
        .groupBy(accreditations.status);

      const counts = { pendente: 0, aprovado: 0, rejeitado: 0, credenciado: 0 };
      for (const r of accRows) {
        if (r.status === 'pendente') counts.pendente = Number(r.count);
        else if (r.status === 'aprovado') counts.aprovado = Number(r.count);
        else if (r.status === 'rejeitado') counts.rejeitado = Number(r.count);
        else if (r.status === 'credenciado') counts.credenciado = Number(r.count);
      }
      const total = counts.pendente + counts.aprovado + counts.rejeitado + counts.credenciado;

      return {
        supplierId: row.supplierId,
        supplierName: row.supplierName || '',
        supplierEmail: row.supplierEmail || '',
        supplierContact: row.supplierContact || '',
        totalCollaborators: collaboratorIds.length,
        totalAccreditations: total,
        pendingAccreditations: counts.pendente,
        approvedAccreditations: counts.aprovado,
        rejectedAccreditations: counts.rejeitado,
        credentialedAccreditations: counts.credenciado,
        status: (total > 0 ? 'filled' : 'pending') as 'filled' | 'pending',
      };
    })
  );

  return results;
}

// ============================================================================
// CRON JOB HELPERS
// ============================================================================

/**
 * Returns active events whose credentialReleaseDate (fechamento, D-3) is exactly tomorrow.
 * The D-4 alert email is sent today warning that closing (D-3) is tomorrow.
 * Uses SQL DATE comparison to avoid timezone issues.
 */
export async function getEventsWithDeadlineTomorrow() {
  const db = await getDb();
  if (!db) return [];
  // Match events whose fechamento (D-3) is tomorrow
  return await db.select()
    .from(events)
    .where(and(
      eq(events.active, true),
      sql`DATE(${events.credentialReleaseDate}) = DATE(DATE_ADD(NOW(), INTERVAL 1 DAY))`
    ));
}

/**
 * Returns active suppliers linked to a given event (via event_suppliers).
 * Used by cron jobs to send targeted notifications.
 */
export async function getSuppliersForEvent(eventId: number) {
  const db = await getDb();
  if (!db) return [];
  return await db.select({
    id: suppliers.id,
    name: suppliers.name,
    contactName: suppliers.contactName,
    contactEmail: suppliers.contactEmail,
  })
    .from(eventSuppliers)
    .innerJoin(suppliers, eq(eventSuppliers.supplierId, suppliers.id))
    .where(and(
      eq(eventSuppliers.eventId, eventId),
      eq(eventSuppliers.active, true),
    ));
}

// ============================================================================
// PASSWORD RESET TOKENS
// ============================================================================

export async function createPasswordResetToken(userId: number, token: string, expiresAt: Date) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.insert(passwordResetTokens).values({ userId, token, expiresAt });
}

export async function getPasswordResetToken(token: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(passwordResetTokens).where(eq(passwordResetTokens.token, token)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

export async function markPasswordResetTokenUsed(id: number) {
  const db = await getDb();
  if (!db) return;
  await db.update(passwordResetTokens).set({ usedAt: new Date() }).where(eq(passwordResetTokens.id, id));
}

export async function deleteExpiredPasswordResetTokens() {
  const db = await getDb();
  if (!db) return;
  await db.delete(passwordResetTokens).where(sql`${passwordResetTokens.expiresAt} < NOW()`);
}
