import { NextResponse } from "next/server";
import { db } from "@/db";
import { classSessions, floors, attendanceRecords } from "@/db/schema";
import { requireRoles, inchargeFloorIds, studentRowForUser } from "@/lib/guard";
import { audit } from "@/lib/auth";
import { eq, desc, and, sql } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const { user, error, status } = await requireRoles(["super_admin", "incharge", "student"]);
  if (!user || error) return NextResponse.json({ error }, { status });
  const url = new URL(req.url);
  const from = url.searchParams.get("from") || "";
  const to = url.searchParams.get("to") || "";

  let rows = await db.select().from(classSessions).orderBy(desc(classSessions.sessionDate)).limit(200);
  if (user.role === "incharge") {
    const fl = await inchargeFloorIds(user.id);
    rows = rows.filter((r) => !r.floorId || fl.includes(r.floorId));
  }
  if (user.role === "student") {
    const s = await studentRowForUser(user);
    if (!s) return NextResponse.json({ rows: [] });
    rows = rows.filter((r) => !r.floorId || r.floorId === s.floorId);
  }
  if (from) rows = rows.filter((r) => r.sessionDate >= from);
  if (to) rows = rows.filter((r) => r.sessionDate <= to);

  // attendance counts
  const counts = await db.select({ sessionId: attendanceRecords.sessionId, status: attendanceRecords.status }).from(attendanceRecords);
  const frows = await db.select().from(floors);
  const fmap = new Map(frows.map((f) => [f.id, f.name]));
  const out = rows.map((r) => {
    const c = counts.filter((x) => x.sessionId === r.id);
    return {
      ...r,
      floorName: r.floorId ? fmap.get(r.floorId) ?? null : "All",
      present: c.filter((x) => x.status === "present").length,
      absent: c.filter((x) => x.status === "absent").length,
      late: c.filter((x) => x.status === "late").length,
      total: c.length,
    };
  });
  return NextResponse.json({ rows: out });
}

export async function POST(req: Request) {
  const { user, error, status } = await requireRoles(["super_admin", "incharge"]);
  if (!user || error) return NextResponse.json({ error }, { status });
  try {
    const b = await req.json();
    if (!b.title || !b.sessionDate) return NextResponse.json({ error: "Title and date are required." }, { status: 400 });
    let floorId: string | null = b.floorId || null;
    if (user.role === "incharge") {
      const allowed = await inchargeFloorIds(user.id);
      if (!allowed.length) return NextResponse.json({ error: "No floor assigned." }, { status: 403 });
      if (floorId && !allowed.includes(floorId)) return NextResponse.json({ error: "Forbidden floor." }, { status: 403 });
      if (!floorId) floorId = allowed[0];
    }
    const [r] = await db.insert(classSessions).values({
      title: String(b.title), subject: b.subject || null, floorId,
      sessionDate: b.sessionDate, notes: b.notes || null, createdBy: user.id,
      status: b.status || "scheduled",
    }).returning();
    await audit(user.id, "session.create", "session", r.id, { title: b.title, date: b.sessionDate });
    return NextResponse.json({ ok: true, session: r });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Failed to create session." }, { status: 500 });
  }
}
