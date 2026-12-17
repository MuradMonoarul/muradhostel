import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { db } from "@/db";
import { users } from "@/db/schema";
import { eq, or } from "drizzle-orm";

const COOKIE = "hh_session";
const secret = new TextEncoder().encode(
  process.env.AUTH_SECRET || "hostelhub-dev-secret-change-me-32chars!!"
);

export type Role = "super_admin" | "incharge" | "student";
export type SessionUser = {
  id: string;
  email: string;
  role: Role;
  name: string;
  linkedStudentId: string | null;
  status: string;
};

export async function hashPassword(pw: string) {
  return bcrypt.hash(pw, 10);
}
export async function verifyPassword(pw: string, hash: string) {
  return bcrypt.compare(pw, hash);
}

export async function signSession(u: SessionUser) {
  return new SignJWT({ ...u })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(secret);
}

export async function getSessionUser(): Promise<SessionUser | null> {
  try {
    const jar = await cookies();
    const token = jar.get(COOKIE)?.value;
    if (!token) return null;
    const { payload } = await jwtVerify(token, secret);
    const u = payload as unknown as SessionUser;
    if (!u?.id || !u?.role) return null;
    // verify still active
    const rows = await db.select().from(users).where(eq(users.id, u.id)).limit(1);
    if (!rows[0] || rows[0].status !== "active") return null;
    return {
      id: rows[0].id,
      email: rows[0].email,
      role: rows[0].role as Role,
      name: rows[0].name,
      linkedStudentId: rows[0].linkedStudentId,
      status: rows[0].status,
    };
  } catch {
    return null;
  }
}

export async function setSessionCookie(token: string) {
  const jar = await cookies();
  jar.set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

export async function clearSessionCookie() {
  const jar = await cookies();
  jar.set(COOKIE, "", { httpOnly: true, path: "/", maxAge: 0 });
}

export async function findUserForLogin(identifier: string) {
  const id = identifier.trim().toLowerCase();
  const rows = await db
    .select()
    .from(users)
    .where(or(eq(users.email, id), eq(users.email, identifier.trim())))
    .limit(5);
  // also try linkedStudentId match (student logs in with student ID)
  if (rows.length === 0) {
    const bySid = await db
      .select()
      .from(users)
      .where(eq(users.linkedStudentId, identifier.trim()));
    return bySid[0] ?? null;
  }
  // prefer exact email, else linked id
  const exact = rows.find((r) => r.email.toLowerCase() === id);
  if (exact) return exact;
  const bySid = await db
    .select()
    .from(users)
    .where(eq(users.linkedStudentId, identifier.trim()));
  if (bySid[0]) return bySid[0];
  return rows[0] ?? null;
}

export async function audit(
  actorId: string | null,
  action: string,
  entity: string,
  entityId?: string,
  details?: unknown
) {
  try {
    const { auditLogs } = await import("@/db/schema");
    await db.insert(auditLogs).values({
      actorId,
      action,
      entity,
      entityId: entityId ?? null,
      details: (details as Record<string, unknown>) ?? null,
    });
  } catch {
    // ignore audit failures
  }
}
