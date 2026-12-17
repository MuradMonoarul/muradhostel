import { NextResponse } from "next/server";
import { db } from "@/db";
import {
  students, floors, taskAssignees, tasks, attendanceRecords, classSessions, taskSubmissions, users,
} from "@/db/schema";
import { requireRoles, inchargeFloorIds, studentRowForUser } from "@/lib/guard";
import { audit } from "@/lib/auth";
import { eq, desc, sql } from "drizzle-orm";

export const dynamic = "force-dynamic";

async function canViewStudent(user: { id: string; role: string; linkedStudentId: string | null }, s: typeof students.$inferSelect) {
  if (user.role === "super_admin") return true;
  if (user.role === "incharge") {
    const fl = await inchargeFloorIds(user.id);
    return !!s.floorId && fl.includes(s.floorId);
  }
  return user.linkedStudentId === s.studentId;
}

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const { user, error, status } = await requireRoles(["super_admin", "incharge", "student"]);
  if (!user || error) return NextResponse.json({ error }, { status });
  const rows = await db.select().from(students).where(eq(students.id, id)).limit(1);
  const s = rows[0];
  if (!s) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (!(await canViewStudent(user, s))) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const fl = s.floorId ? (await db.select().from(floors).where(eq(floors.id, s.floorId)).limit(1))[0] : null;
  // task history
  const ta = await db.select().from(taskAssignees).where(eq(taskAssignees.studentId, s.id));
  const taskIds = ta.map((x) => x.taskId);
  let taskList: unknown[] = [];
  if (taskIds.length) {
    const trows = await db.select().from(tasks);
    const tmap = new Map(trows.map((t) => [t.id, t]));
    const subs = await db.select().from(taskSubmissions);
    const smap = new Map(subs.map((x) => [x.taskAssigneeId, x]));
    taskList = ta.map((a) => ({ assignee: a, task: tmap.get(a.taskId) ?? null, submission: smap.get(a.id) ?? null }));
  }
  // attendance summary + history
  const att = await db
    .select({ r: attendanceRecords, sess: classSessions })
    .from(attendanceRecords)
    .leftJoin(classSessions, eq(attendanceRecords.sessionId, classSessions.id))
    .where(eq(attendanceRecords.studentId, s.id))
    .orderBy(desc(attendanceRecords.markedAt))
    .limit(100);
  const all = await db.select({ status: attendanceRecords.status }).from(attendanceRecords).where(eq(attendanceRecords.studentId, s.id));
  const present = all.filter((a) => a.status === "present").length;
  const absent = all.filter((a) => a.status === "absent").length;
  const late = all.filter((a) => a.status === "late").length;
  const total = all.length;
  const rate = total ? Math.round(((present + late * 0.5) / total) * 1000) / 10 : 0;

  return NextResponse.json({
    student: { ...s, floorName: fl?.name ?? null },
    tasks: taskList,
    attendance: { history: att, summary: { total, present, absent, late, rate } },
  });
}

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const { user, error, status } = await requireRoles(["super_admin", "incharge", "student"]);
  if (!user || error) return NextResponse.json({ error }, { status });
  const rows = await db.select().from(students).where(eq(students.id, id)).limit(1);
  const s = rows[0];
  if (!s) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const b = await req.json();

  if (user.role === "student") {
    // only own record + permitted fields
    const own = await studentRowForUser(user);
    if (!own || own.id !== s.id) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    const allowed: Record<string, unknown> = {};
    if (typeof b.phone === "string") allowed.phone = b.phone;
    if (typeof b.photoUrl === "string") allowed.photoUrl = b.photoUrl;
    if (typeof b.email === "string") allowed.email = b.email;
    if (Object.keys(allowed).length === 0)
      return NextResponse.json({ error: "Only phone, email and photo can be updated by students." }, { status: 400 });
    await db.update(students).set({ ...allowed, updatedAt: new Date() }).where(eq(students.id, id));
    await audit(user.id, "student.self_update", "student", id, allowed);
    return NextResponse.json({ ok: true });
  }

  if (user.role === "incharge") {
    const fl = await inchargeFloorIds(user.id);
    if (!s.floorId || !fl.includes(s.floorId)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    if (b.floorId && !fl.includes(b.floorId))
      return NextResponse.json({ error: "Cannot move student outside your floor." }, { status: 403 });
    if (b.studentId && b.studentId !== s.studentId)
      return NextResponse.json({ error: "Student ID cannot be changed. Contact admin." }, { status: 400 });
  }

  const patch: Record<string, unknown> = {};
  for (const k of ["fullName", "photoUrl", "department", "batchSession", "classSection", "roomNumber", "hostelId", "floorId", "phone", "email", "status"]) {
    if (b[k] !== undefined) patch[k] = b[k] || null;
  }
  if (user.role === "super_admin" && b.studentId) patch["studentId"] = b.studentId;
  if (Object.keys(patch).length === 0) return NextResponse.json({ error: "No changes." }, { status: 400 });
  // map camel to db columns
  const colMap: Record<string, string> = {
    fullName: "fullName", photoUrl: "photoUrl", department: "department", batchSession: "batchSession",
    classSection: "classSection", roomNumber: "roomNumber", hostelId: "hostelId", floorId: "floorId",
    phone: "phone", email: "email", status: "status", studentId: "studentId",
  };
  const upd: Partial<typeof students.$inferInsert> = {};
  const assign = (key: keyof typeof students.$inferInsert, v: unknown) => { (upd as Record<string, unknown>)[key as string] = v; };
  for (const [k, v] of Object.entries(patch)) {
    const mapped = colMap[k] as keyof typeof students.$inferInsert;
    if (mapped) assign(mapped, v);
  }
  await db.update(students).set({ ...upd, updatedAt: new Date() }).where(eq(students.id, id));
  await audit(user.id, "student.update", "student", id, upd);
  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const { user, error, status } = await requireRoles(["super_admin"]);
  if (!user || error) return NextResponse.json({ error }, { status });
  await db.update(students).set({ status: "archived", updatedAt: new Date() }).where(eq(students.id, id));
  await audit(user.id, "student.archive", "student", id, {});
  return NextResponse.json({ ok: true });
}
