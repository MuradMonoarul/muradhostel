import { NextResponse } from "next/server";
import { db } from "@/db";
import { students, taskAssignees, tasks, attendanceRecords, classSessions, floors } from "@/db/schema";
import { requireRoles, inchargeFloorIds } from "@/lib/guard";
import { eq, sql } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const { user, error, status } = await requireRoles(["super_admin", "incharge"]);
  if (!user || error) return NextResponse.json({ error }, { status });
  const url = new URL(req.url);
  const type = url.searchParams.get("type") || "attendance";
  const floorId = url.searchParams.get("floorId") || "";
  const from = url.searchParams.get("from") || "";
  const to = url.searchParams.get("to") || "";

  let allowed: string[] | null = null;
  if (user.role === "incharge") {
    allowed = await inchargeFloorIds(user.id);
    if (floorId && !allowed.includes(floorId)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  if (type === "tasks") {
    const trows = await db.select().from(tasks).limit(500);
    const arows = await db.select().from(taskAssignees);
    const srows = await db.select().from(students);
    const smap = new Map(srows.map((s) => [s.id, s]));
    let rows = arows.map((a) => {
      const t = trows.find((x) => x.id === a.taskId);
      const s = smap.get(a.studentId);
      return {
        task: t?.title ?? "", studentId: s?.studentId ?? "", studentName: s?.fullName ?? "",
        floorId: s?.floorId ?? "", status: a.status, priority: t?.priority ?? "",
        assignedAt: a.assignedAt, deadline: t?.deadline ?? null,
      };
    });
    if (allowed) rows = rows.filter((r) => r.floorId && allowed!.includes(r.floorId));
    if (floorId) rows = rows.filter((r) => r.floorId === floorId);
    const summary = {
      total: rows.length,
      assigned: rows.filter((r) => r.status === "assigned").length,
      submitted: rows.filter((r) => r.status === "submitted").length,
      approved: rows.filter((r) => r.status === "approved").length,
      rejected: rows.filter((r) => r.status === "rejected").length,
    };
    return NextResponse.json({ rows, summary });
  }

  // attendance report per student
  const srows = await db.select().from(students);
  let list = srows.filter((s) => s.status === "active");
  if (allowed) list = list.filter((s) => s.floorId && allowed!.includes(s.floorId));
  if (floorId) list = list.filter((s) => s.floorId === floorId);
  const sess = await db.select().from(classSessions);
  let fSess = sess.filter((x) => x.status !== "cancelled");
  if (from) fSess = fSess.filter((x) => x.sessionDate >= from);
  if (to) fSess = fSess.filter((x) => x.sessionDate <= to);
  if (allowed) fSess = fSess.filter((x) => !x.floorId || allowed!.includes(x.floorId));
  if (floorId) fSess = fSess.filter((x) => !x.floorId || x.floorId === floorId);
  const sessIds = new Set(fSess.map((x) => x.id));
  const recs = await db.select().from(attendanceRecords);
  const fmap = new Map((await db.select().from(floors)).map((f) => [f.id, f.name]));
  const rows = list.map((s) => {
    const mine = recs.filter((r) => r.studentId === s.id && sessIds.has(r.sessionId));
    const present = mine.filter((r) => r.status === "present").length;
    const absent = mine.filter((r) => r.status === "absent").length;
    const late = mine.filter((r) => r.status === "late").length;
    const total = mine.length;
    const rate = total ? Math.round(((present + late * 0.5) / total) * 1000) / 10 : 0;
    return {
      studentId: s.studentId, studentName: s.fullName, department: s.department ?? "",
      batch: s.batchSession ?? "", room: s.roomNumber ?? "", floor: s.floorId ? fmap.get(s.floorId) ?? "" : "",
      total, present, absent, late, rate,
    };
  });
  const summary = {
    students: rows.length, sessions: fSess.length,
    avgRate: rows.length ? Math.round((rows.reduce((a, r) => a + r.rate, 0) / rows.length) * 10) / 10 : 0,
  };
  return NextResponse.json({ rows, summary, sessions: fSess });
}
