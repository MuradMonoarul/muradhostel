import { NextResponse } from "next/server";
import { db } from "@/db";
import { attendanceRecords, classSessions, students, notifications } from "@/db/schema";
import { requireRoles, inchargeFloorIds, studentRowForUser } from "@/lib/guard";
import { audit } from "@/lib/auth";
import { eq, and } from "drizzle-orm";

export const dynamic = "force-dynamic";

// GET ?sessionId= -> roster with current marks; GET ?mine=1 -> own history; GET summary
export async function GET(req: Request) {
  const { user, error, status } = await requireRoles(["super_admin", "incharge", "student"]);
  if (!user || error) return NextResponse.json({ error }, { status });
  const url = new URL(req.url);
  const sessionId = url.searchParams.get("sessionId");
  const mine = url.searchParams.get("mine") === "1";

  if (user.role === "student" || mine) {
    const s = await studentRowForUser(user);
    if (!s && user.role === "student") return NextResponse.json({ rows: [], summary: null });
    const sid = user.role === "student" ? s!.id : url.searchParams.get("studentDbId") || "";
    if (!sid) return NextResponse.json({ error: "studentDbId required" }, { status: 400 });
    // students can only see own
    if (user.role === "student" && s!.id !== sid) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    const recs = await db.select().from(attendanceRecords).where(eq(attendanceRecords.studentId, sid));
    const sess = await db.select().from(classSessions);
    const smap = new Map(sess.map((x) => [x.id, x]));
    const rows = recs.map((r) => ({ ...r, session: smap.get(r.sessionId) ?? null })).sort((a, b) => String(b.session?.sessionDate).localeCompare(String(a.session?.sessionDate)));
    const present = recs.filter((r) => r.status === "present").length;
    const absent = recs.filter((r) => r.status === "absent").length;
    const late = recs.filter((r) => r.status === "late").length;
    const total = recs.length;
    const rate = total ? Math.round(((present + late * 0.5) / total) * 1000) / 10 : 0;
    return NextResponse.json({ rows, summary: { total, present, absent, late, rate } });
  }

  if (!sessionId) return NextResponse.json({ error: "sessionId required" }, { status: 400 });
  const sess = (await db.select().from(classSessions).where(eq(classSessions.id, sessionId)).limit(1))[0];
  if (!sess) return NextResponse.json({ error: "Session not found" }, { status: 404 });
  if (user.role === "incharge" && sess.floorId) {
    const fl = await inchargeFloorIds(user.id);
    if (!fl.includes(sess.floorId)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const roster = sess.floorId
    ? await db.select().from(students).where(eq(students.floorId, sess.floorId))
    : await db.select().from(students).limit(300);
  const marks = await db.select().from(attendanceRecords).where(eq(attendanceRecords.sessionId, sessionId));
  const mmap = new Map(marks.map((m) => [m.studentId, m]));
  return NextResponse.json({
    session: sess,
    roster: roster.filter((r) => r.status === "active").map((r) => ({ student: r, mark: mmap.get(r.id) ?? null })),
  });
}

// POST { sessionId, marks: [{studentDbId, status}] } bulk upsert with audit + duplicate prevention via unique constraint
export async function POST(req: Request) {
  const { user, error, status } = await requireRoles(["super_admin", "incharge"]);
  if (!user || error) return NextResponse.json({ error }, { status });
  try {
    const b = await req.json();
    const sessionId = b.sessionId as string;
    const marks = b.marks as Array<{ studentDbId: string; status: "present" | "absent" | "late" }>;
    if (!sessionId || !Array.isArray(marks)) return NextResponse.json({ error: "Invalid payload." }, { status: 400 });
    const sess = (await db.select().from(classSessions).where(eq(classSessions.id, sessionId)).limit(1))[0];
    if (!sess) return NextResponse.json({ error: "Session not found" }, { status: 404 });
    if (user.role === "incharge" && sess.floorId) {
      const fl = await inchargeFloorIds(user.id);
      if (!fl.includes(sess.floorId)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    let saved = 0;
    for (const m of marks) {
      if (!["present", "absent", "late"].includes(m.status)) continue;
      const ex = await db.select().from(attendanceRecords).where(and(eq(attendanceRecords.sessionId, sessionId), eq(attendanceRecords.studentId, m.studentDbId))).limit(1);
      if (ex[0]) {
        if (ex[0].status !== m.status) {
          await db.update(attendanceRecords).set({ status: m.status, markedBy: user.id, updatedAt: new Date(), corrected: true }).where(eq(attendanceRecords.id, ex[0].id));
          await audit(user.id, "attendance.correct", "attendance", ex[0].id, { sessionId, studentDbId: m.studentDbId, from: ex[0].status, to: m.status });
        }
      } else {
        await db.insert(attendanceRecords).values({ sessionId, studentId: m.studentDbId, status: m.status, markedBy: user.id });
      }
      saved++;
    }
    // mark session completed
    await db.update(classSessions).set({ status: "completed" }).where(eq(classSessions.id, sessionId));
    await audit(user.id, "attendance.save", "session", sessionId, { saved });
    return NextResponse.json({ ok: true, saved });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Failed to save attendance." }, { status: 500 });
  }
}
