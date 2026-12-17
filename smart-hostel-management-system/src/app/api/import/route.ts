import { NextResponse } from "next/server";
import { db } from "@/db";
import { students, floors, hostels, users, imports } from "@/db/schema";
import { requireRoles, inchargeFloorIds } from "@/lib/guard";
import { audit, hashPassword } from "@/lib/auth";
import { eq, inArray } from "drizzle-orm";

export const dynamic = "force-dynamic";

type Row = Record<string, string>;

// Validate rows server-side. Client sends parsed rows (from xlsx/csv) + default floor/hostel.
export async function POST(req: Request) {
  const { user, error, status } = await requireRoles(["super_admin", "incharge"]);
  if (!user || error) return NextResponse.json({ error }, { status });
  try {
    const b = await req.json();
    const rows: Row[] = b.rows || [];
    const filename: string = b.filename || "upload.csv";
    const defaultFloorId: string | null = b.floorId || null;
    const defaultHostelId: string | null = b.hostelId || null;
    const mode: string = b.mode || "validate"; // validate | commit
    const updateExisting: boolean = b.updateExisting !== false;

    let allowedFloors: string[] | null = null;
    if (user.role === "incharge") {
      allowedFloors = await inchargeFloorIds(user.id);
    }

    const floorRows = await db.select().from(floors);
    const floorByName = new Map(floorRows.map((f) => [f.name.toLowerCase(), f]));
    const floorById = new Map(floorRows.map((f) => [f.id, f]));
    const hostelRows = await db.select().from(hostels);
    const hostelByName = new Map(hostelRows.map((h) => [h.name.toLowerCase(), h]));

    const norm = (r: Row): Row => {
      const o: Row = {};
      for (const [k, v] of Object.entries(r)) o[k.trim().toLowerCase()] = String(v ?? "").trim();
      return o;
    };
    const get = (r: Row, ...keys: string[]) => {
      for (const k of keys) if (r[k]) return r[k];
      return "";
    };

    const seen = new Set<string>();
    const errors: Array<{ row: number; studentId: string; message: string }> = [];
    const valid: Array<Row & { _floorId: string | null; _hostelId: string | null }> = [];

    // existing IDs
    const ids = rows.map((r) => { const n = norm(r); return get(n, "student id", "student_id", "studentid", "id"); }).filter(Boolean);
    const existing = ids.length ? await db.select({ studentId: students.studentId }).from(students).where(inArray(students.studentId, ids)) : [];
    const existingSet = new Set(existing.map((e) => e.studentId));

    rows.forEach((raw, i) => {
      const r = norm(raw);
      const rowNum = i + 2; // header is row 1
      const sid = get(r, "student id", "student_id", "studentid", "id");
      const name = get(r, "full name", "fullname", "full_name", "name");
      if (!sid) { errors.push({ row: rowNum, studentId: "", message: "Student ID is required." }); return; }
      if (!name) { errors.push({ row: rowNum, studentId: sid, message: "Full name is required." }); return; }
      const key = sid.toLowerCase();
      if (seen.has(key)) { errors.push({ row: rowNum, studentId: sid, message: `Duplicate Student ID ${sid} inside the file.` }); return; }
      seen.add(key);
      if (existingSet.has(sid) && !updateExisting) {
        errors.push({ row: rowNum, studentId: sid, message: `Student ID ${sid} already exists (enable update-existing to overwrite).` });
        return;
      }
      // resolve floor
      const floorName = get(r, "floor", "floor name");
      let fid: string | null = defaultFloorId;
      if (floorName) {
        const f = floorByName.get(floorName.toLowerCase()) || [...floorByName.values()].find((x) => x.id === floorName);
        if (!f) { errors.push({ row: rowNum, studentId: sid, message: `Unknown floor "${floorName}".` }); return; }
        fid = f.id;
      }
      if (allowedFloors && fid && !allowedFloors.includes(fid)) {
        errors.push({ row: rowNum, studentId: sid, message: "Floor is outside your assignment." });
        return;
      }
      let hid: string | null = defaultHostelId;
      const hostelName = get(r, "hostel");
      if (hostelName) {
        const h = hostelByName.get(hostelName.toLowerCase());
        if (h) hid = h.id;
      }
      if (!hid && fid) hid = floorById.get(fid)?.hostelId ?? null;
      const status = get(r, "status", "account status").toLowerCase();
      if (status && !["active", "inactive", "archived"].includes(status)) {
        errors.push({ row: rowNum, studentId: sid, message: `Invalid status "${status}".` });
        return;
      }
      valid.push({ ...r, _sid: sid, _name: name, _floorId: fid, _hostelId: hid } as never);
    });

    if (mode === "validate") {
      return NextResponse.json({ total: rows.length, validCount: valid.length, errorCount: errors.length, errors: errors.slice(0, 200) });
    }

    // commit valid rows
    let created = 0, updated = 0;
    for (const v of valid) {
      const r = v as Row & { _sid: string; _name: string; _floorId: string | null; _hostelId: string | null };
      const sid = r._sid;
      const data = {
        fullName: r._name,
        photoUrl: get(r, "photo", "photo url", "photo_url", "photourl") || null,
        department: get(r, "department", "dept") || null,
        batchSession: get(r, "batch", "session", "batch/session", "batch_session", "academic session") || null,
        classSection: get(r, "class", "section", "class/section", "class_section") || null,
        roomNumber: get(r, "room", "room number", "room_number", "room no") || null,
        hostelId: r._hostelId,
        floorId: r._floorId,
        phone: get(r, "phone", "mobile", "contact") || null,
        email: get(r, "email") || null,
        status: (["active", "inactive", "archived"].includes(get(r, "status").toLowerCase()) ? get(r, "status").toLowerCase() : "active") as "active" | "inactive" | "archived",
      };
      const ex = await db.select().from(students).where(eq(students.studentId, sid)).limit(1);
      if (ex[0]) {
        await db.update(students).set({ ...data, updatedAt: new Date() }).where(eq(students.studentId, sid));
        updated++;
      } else {
        // create linked user
        const email = (data.email || `${sid.toLowerCase()}@hostelhub.local`).toLowerCase();
        let uid: string | null = null;
        const eu = await db.select().from(users).where(eq(users.email, email)).limit(1);
        if (!eu[0]) {
          const [nu] = await db.insert(users).values({
            email, passwordHash: await hashPassword("Student@123"), role: "student", name: data.fullName, status: "active", linkedStudentId: sid,
          }).returning();
          uid = nu.id;
        } else {
          uid = eu[0].id;
          await db.update(users).set({ linkedStudentId: sid }).where(eq(users.id, eu[0].id));
        }
        await db.insert(students).values({ studentId: sid, ...data, userId: uid });
        created++;
      }
    }
    await db.insert(imports).values({
      filename, uploadedBy: user.id, totalRows: rows.length, successRows: created + updated, errorRows: errors.length,
      status: "completed", errorReport: errors.slice(0, 500) as unknown as Record<string, unknown>,
    });
    await audit(user.id, "import.commit", "import", undefined, { filename, created, updated, errors: errors.length });
    return NextResponse.json({ ok: true, created, updated, errorCount: errors.length, errors: errors.slice(0, 200) });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Import failed." }, { status: 500 });
  }
}

export async function GET() {
  const { user, error, status } = await requireRoles(["super_admin", "incharge"]);
  if (!user || error) return NextResponse.json({ error }, { status });
  const rows = await db.select().from(imports).limit(20);
  return NextResponse.json({ rows: rows.reverse() });
}
