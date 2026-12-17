import { NextResponse } from "next/server";
import { db } from "@/db";
import { students, floors, users, taskAssignees, attendanceRecords, notices, auditLogs, imports, floorIncharges, classSessions } from "@/db/schema";
import { requireRoles, inchargeFloorIds, studentRowForUser } from "@/lib/guard";
import { eq, and, sql, desc } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET() {
  const { user, error, status } = await requireRoles(["super_admin", "incharge", "student"]);
  if (!user || error) return NextResponse.json({ error }, { status });

  if (user.role === "super_admin") {
    const scR = await db.select({ c: sql<number>`count(*)` }).from(students);
    const fcR = await db.select({ c: sql<number>`count(*)` }).from(floors);
    const inch = await db.select().from(users).where(eq(users.role, "incharge"));
    const pendR = await db.select({ c: sql<number>`count(*)` }).from(taskAssignees).where(eq(taskAssignees.status, "submitted"));
    const sc = scR[0]; const fc = fcR[0]; const pending = pendR[0];
    const recentAudit = await db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(8);
    const recentImports = await db.select().from(imports).limit(5);
    const att = await db.select({ status: attendanceRecords.status }).from(attendanceRecords).limit(2000);
    const present = att.filter((a) => a.status === "present").length;
    const absent = att.filter((a) => a.status === "absent").length;
    const late = att.filter((a) => a.status === "late").length;
    const byFloor = await db.select({ floorId: students.floorId, c: sql<number>`count(*)` }).from(students).groupBy(students.floorId);
    const frows = await db.select().from(floors);
    const dist = byFloor.map((b) => ({ name: frows.find((f) => f.id === b.floorId)?.name ?? "Unassigned", value: Number(b.c) }));
    const byDept = await db.select({ department: students.department, c: sql<number>`count(*)` }).from(students).groupBy(students.department);
    return NextResponse.json({
      cards: {
        totalStudents: Number(sc?.c ?? 0),
        totalFloors: Number(fc?.c ?? 0),
        activeIncharges: inch.filter((u) => u.status === "active").length,
        pendingReviews: Number(pending?.c ?? 0),
      },
      attendance: { present, absent, late, total: att.length },
      distribution: dist,
      byDept: byDept.map((d) => ({ name: d.department || "—", value: Number(d.c) })),
      recentAudit, recentImports,
    });
  }

  if (user.role === "incharge") {
    const fl = await inchargeFloorIds(user.id);
    const srows = fl.length ? await db.select().from(students).where(sql`${students.floorId} = ANY(${fl})`) : [];
    const active = srows.filter((s) => s.status === "active");
    const today = new Date().toISOString().slice(0, 10);
    const todaySessions = await db.select().from(classSessions).where(eq(classSessions.sessionDate, today));
    const mySessions = todaySessions.filter((s) => !s.floorId || fl.includes(s.floorId));
    let presentToday = 0, absentToday = 0;
    for (const s of mySessions) {
      const marks = await db.select().from(attendanceRecords).where(eq(attendanceRecords.sessionId, s.id));
      presentToday += marks.filter((m) => m.status === "present" || m.status === "late").length;
      absentToday += marks.filter((m) => m.status === "absent").length;
    }
    const allA = await db.select().from(taskAssignees);
    const myIds = new Set(srows.map((s) => s.id));
    const mine = allA.filter((a) => myIds.has(a.studentId));
    const awaiting = mine.filter((a) => a.status === "submitted").length;
    const pendingTasks = mine.filter((a) => a.status === "assigned" || a.status === "rejected").length;
    const myNotices = await db.select().from(notices).orderBy(desc(notices.publishAt)).limit(5);
    return NextResponse.json({
      cards: { totalStudents: active.length, presentToday, absentToday, awaitingReview: awaiting, pendingTasks },
      floorIds: fl,
    });
  }

  // student
  const s = await studentRowForUser(user);
  if (!s) return NextResponse.json({ error: "No student record linked." }, { status: 404 });
  const ta = await db.select().from(taskAssignees).where(eq(taskAssignees.studentId, s.id));
  const pending = ta.filter((a) => a.status === "assigned" || a.status === "rejected");
  const submitted = ta.filter((a) => a.status === "submitted");
  const done = ta.filter((a) => a.status === "approved");
  const recs = await db.select().from(attendanceRecords).where(eq(attendanceRecords.studentId, s.id));
  const present = recs.filter((r) => r.status === "present").length;
  const absent = recs.filter((r) => r.status === "absent").length;
  const late = recs.filter((r) => r.status === "late").length;
  const total = recs.length;
  const rate = total ? Math.round(((present + late * 0.5) / total) * 1000) / 10 : 0;
  const myNotices = await db.select().from(notices).orderBy(desc(notices.publishAt)).limit(5);
  return NextResponse.json({
    student: s,
    cards: { pending: pending.length, submitted: submitted.length, done: done.length, total: ta.length },
    attendance: { total, present, absent, late, rate },
    notices: myNotices,
  });
}
