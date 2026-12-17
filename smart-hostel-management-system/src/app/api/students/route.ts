import { NextResponse } from "next/server";
import { db } from "@/db";
import { students, hostels, floors, users } from "@/db/schema";
import { requireRoles, inchargeFloorIds } from "@/lib/guard";
import { audit, hashPassword } from "@/lib/auth";
import { and, or, ilike, eq, sql, desc } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const { user, error, status } = await requireRoles(["super_admin", "incharge"]);
  if (!user || error) return NextResponse.json({ error }, { status });
  const url = new URL(req.url);
  const q = (url.searchParams.get("q") || "").trim();
  const dept = url.searchParams.get("department") || "";
  const batch = url.searchParams.get("batch") || "";
  const floor = url.searchParams.get("floor") || "";
  const room = url.searchParams.get("room") || "";
  const st = url.searchParams.get("status") || "";
  const page = Math.max(1, parseInt(url.searchParams.get("page") || "1", 10));
  const pageSize = Math.min(50, Math.max(5, parseInt(url.searchParams.get("pageSize") || "15", 10)));

  const conds: ReturnType<typeof eq>[] = [];
  // floor restriction for incharge
  let allowedFloors: string[] | null = null;
  if (user.role === "incharge") {
    allowedFloors = await inchargeFloorIds(user.id);
    if (allowedFloors.length === 0) return NextResponse.json({ rows: [], total: 0, page, pageSize });
  }
  if (q) {
    // search across student_id exact-ish and name partial
    conds.push(
      or(ilike(students.studentId, `%${q}%`), ilike(students.fullName, `%${q}%`)) as unknown as ReturnType<typeof eq>
    );
  }
  if (dept) conds.push(eq(students.department, dept));
  if (batch) conds.push(eq(students.batchSession, batch));
  if (room) conds.push(eq(students.roomNumber, room));
  if (st) conds.push(eq(students.status, st as "active" | "inactive" | "archived"));
  if (floor) {
    if (allowedFloors && !allowedFloors.includes(floor))
      return NextResponse.json({ rows: [], total: 0, page, pageSize });
    conds.push(eq(students.floorId, floor));
  } else if (allowedFloors) {
    conds.push(sql`${students.floorId} = ANY(${allowedFloors})` as unknown as ReturnType<typeof eq>);
  }

  const where = conds.length ? and(...conds) : undefined;
  const totalRes = await db.select({ c: sql<number>`count(*)` }).from(students).where(where);
  const total = Number(totalRes[0]?.c ?? 0);
  const rows = await db
    .select({
      id: students.id,
      studentId: students.studentId,
      fullName: students.fullName,
      photoUrl: students.photoUrl,
      department: students.department,
      batchSession: students.batchSession,
      classSection: students.classSection,
      roomNumber: students.roomNumber,
      phone: students.phone,
      email: students.email,
      status: students.status,
      hostelId: students.hostelId,
      floorId: students.floorId,
      userId: students.userId,
      createdAt: students.createdAt,
    })
    .from(students)
    .where(where)
    .orderBy(students.studentId)
    .limit(pageSize)
    .offset((page - 1) * pageSize);

  // enrich floor names
  const floorRows = await db.select().from(floors);
  const fmap = new Map(floorRows.map((f) => [f.id, f.name]));
  const out = rows.map((r) => ({ ...r, floorName: r.floorId ? fmap.get(r.floorId) ?? null : null }));
  return NextResponse.json({ rows: out, total, page, pageSize, pages: Math.ceil(total / pageSize) });
}

export async function POST(req: Request) {
  const { user, error, status } = await requireRoles(["super_admin", "incharge"]);
  if (!user || error) return NextResponse.json({ error }, { status });
  try {
    const b = await req.json();
    const studentId = String(b.studentId || "").trim();
    const fullName = String(b.fullName || "").trim();
    if (!studentId || !fullName)
      return NextResponse.json({ error: "Student ID and full name are required." }, { status: 400 });
    // floor check
    if (user.role === "incharge") {
      const allowed = await inchargeFloorIds(user.id);
      if (b.floorId && !allowed.includes(b.floorId))
        return NextResponse.json({ error: "You can only add students to your assigned floor." }, { status: 403 });
    }
    const exists = await db.select().from(students).where(eq(students.studentId, studentId)).limit(1);
    if (exists[0]) return NextResponse.json({ error: `Student ID ${studentId} already exists.` }, { status: 409 });

    let userId: string | null = null;
    if (b.createAccount !== false) {
      const email = String(b.email || `${studentId.toLowerCase()}@hostelhub.local`).toLowerCase();
      const eu = await db.select().from(users).where(eq(users.email, email)).limit(1);
      if (!eu[0]) {
        const pw = String(b.password || "Student@123");
        const [nu] = await db
          .insert(users)
          .values({
            email,
            passwordHash: await hashPassword(pw),
            role: "student",
            name: fullName,
            status: "active",
            linkedStudentId: studentId,
          })
          .returning();
        userId = nu.id;
      } else {
        userId = eu[0].id;
        await db.update(users).set({ linkedStudentId: studentId, name: fullName, role: "student" }).where(eq(users.id, eu[0].id));
      }
    }
    const [row] = await db
      .insert(students)
      .values({
        studentId,
        fullName,
        photoUrl: b.photoUrl || null,
        department: b.department || null,
        batchSession: b.batchSession || null,
        classSection: b.classSection || null,
        roomNumber: b.roomNumber || null,
        hostelId: b.hostelId || null,
        floorId: b.floorId || null,
        phone: b.phone || null,
        email: b.email || null,
        status: b.status || "active",
        userId,
      })
      .returning();
    if (userId) await db.update(students).set({ userId }).where(eq(students.id, row.id));
    await audit(user.id, "student.create", "student", row.id, { studentId, fullName });
    return NextResponse.json({ ok: true, student: row });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Failed to create student." }, { status: 500 });
  }
}
