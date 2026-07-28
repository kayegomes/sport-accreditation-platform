/**
 * Email + Password Authentication
 * Replaces Manus OAuth with self-contained JWT-based auth.
 */
import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import type { Request } from "express";
import { COOKIE_NAME, ONE_YEAR_MS } from "@shared/const";
import { ENV } from "./_core/env";
import * as db from "./db";
import type { User } from "../drizzle/schema";

const SALT_ROUNDS = 12;

// ---------------------------------------------------------------------------
// Password helpers
// ---------------------------------------------------------------------------
export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, SALT_ROUNDS);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

// ---------------------------------------------------------------------------
// JWT session helpers
// ---------------------------------------------------------------------------
function getSecretKey() {
  return new TextEncoder().encode(ENV.cookieSecret);
}

export async function createSessionToken(userId: number): Promise<string> {
  const expiresAt = Math.floor((Date.now() + ONE_YEAR_MS) / 1000);
  return new SignJWT({ sub: String(userId) })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setExpirationTime(expiresAt)
    .sign(getSecretKey());
}

export async function verifySessionToken(token: string | undefined | null): Promise<number | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getSecretKey(), { algorithms: ["HS256"] });
    const sub = payload.sub;
    if (!sub || isNaN(Number(sub))) return null;
    return Number(sub);
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Request authentication (reads cookie → returns User)
// ---------------------------------------------------------------------------
function parseCookies(cookieHeader: string | undefined): Map<string, string> {
  if (!cookieHeader) return new Map();
  return new Map(
    cookieHeader.split(";").map(c => {
      const [k, ...v] = c.trim().split("=");
      return [k.trim(), decodeURIComponent(v.join("="))];
    })
  );
}

export async function authenticateRequest(req: Request): Promise<User | null> {
  const cookies = parseCookies(req.headers.cookie);
  const token = cookies.get(COOKIE_NAME);
  const userId = await verifySessionToken(token);
  if (!userId) return null;

  const user = await db.getUserById(userId);
  if (!user || !user.active) return null;

  return user;
}

// ---------------------------------------------------------------------------
// Login: validate email+password → return user
// ---------------------------------------------------------------------------
export async function loginWithEmailPassword(
  email: string,
  password: string
): Promise<User> {
  // Fetch all accounts with this email (there may be duplicates from OAuth + local)
  const allUsers = await db.getAllUsersByEmail(email);
  if (!allUsers || allUsers.length === 0) {
    throw new Error("Credenciais inválidas");
  }

  // Try each account and find the one whose passwordHash matches
  for (const candidate of allUsers) {
    if (!candidate.active) continue;
    if (!candidate.passwordHash) continue;
    const valid = await verifyPassword(password, candidate.passwordHash);
    if (valid) {
      await db.updateUserProfile(candidate.id, { lastSignedIn: new Date() });
      return candidate;
    }
  }

  // Check if any account exists but is inactive
  const hasInactive = allUsers.some(u => !u.active);
  if (hasInactive && allUsers.every(u => !u.active)) {
    throw new Error("Conta desativada. Entre em contato com o administrador.");
  }

  throw new Error("Credenciais inválidas");
}
