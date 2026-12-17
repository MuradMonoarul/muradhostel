import { NextResponse } from "next/server";
import { db } from "@/db";
import { students } from "@/db/schema";
import { getSessionUser } from "@/lib/auth";
import { audit } from "@/lib/auth";
import { eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET() {
  const u = await getSessionUser();
  if (!u) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (u.role !== "student" || !u.linkedStudentId) return NextResponse.json({ error: "No student record." }, { status: 404 });
  const s = (await db.select().from(students).where(eq(students.studentId, u.linkedStudentId)).limit(1))[0];
  if (!s) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ student: s });
}

export async function PATCH(req: Request) {
  const u = await getSessionUser();
  if (!u) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (u.role !== "student" || !u.linkedStudentId) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const b = await req.json();
  const patch: Partial<typeof students.$inferInsert> = {};
  if (typeof b.phone === "string") patch.phone = b.phone || null;
  if (typeof b.email === "string") patch.email = b.email || null;
  if (typeof b.photoUrl === "string") patch.photoUrl = b.photoUrl || null;
  if (!Object.keys(patch).length) return NextResponse.json({ error: "Only phone, email, photo allowed." }, { status: 400 });
  await db.update(students).set({ ...patch, updatedAt: new Date() }).where(eq(students.studentId, u.linkedStudentId));
  await audit(u.id, "student.self_update", "student", u.linkedStudentId, patch);
  return NextResponse.json({ ok: true });
}
