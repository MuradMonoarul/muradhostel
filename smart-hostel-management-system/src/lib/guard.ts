import { getSessionUser, type SessionUser } from "@/lib/auth";
import { db } from "@/db";
import { floorIncharges, students } from "@/db/schema";
import { eq, and } from "drizzle-orm";

export async function requireRoles(roles: SessionUser["role"][]) {
  const u = await getSessionUser();
  if (!u) return { error: "Unauthorized", status: 401 as const, user: null };
  if (!roles.includes(u.role)) return { error: "Forbidden", status: 403 as const, user: null };
  if (u.status !== "active") return { error: "Deactivated", status: 403 as const, user: null };
  return { error: null, status: 200 as const, user: u };
}

export async function inchargeFloorIds(userId: string): Promise<string[]> {
  const rows = await db.select().from(floorIncharges).where(and(eq(floorIncharges.userId, userId), eq(floorIncharges.active, true)));
  return rows.map((r) => r.floorId);
}

export async function studentRowForUser(u: SessionUser) {
  if (!u.linkedStudentId) return null;
  const rows = await db.select().from(students).where(eq(students.studentId, u.linkedStudentId)).limit(1);
  return rows[0] ?? null;
}

export function deny() {
  return { error: "Forbidden" as const };
}
