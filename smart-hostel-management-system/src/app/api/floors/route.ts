import { NextResponse } from "next/server";
import { db } from "@/db";
import { hostels, floors } from "@/db/schema";
import { requireRoles } from "@/lib/guard";
import { audit } from "@/lib/auth";
import { eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET() {
  const { user, error, status } = await requireRoles(["super_admin", "incharge"]);
  if (!user || error) return NextResponse.json({ error }, { status });
  const h = await db.select().from(hostels);
  const f = await db.select().from(floors);
  return NextResponse.json({ hostels: h, floors: f });
}

export async function POST(req: Request) {
  const { user, error, status } = await requireRoles(["super_admin"]);
  if (!user || error) return NextResponse.json({ error }, { status });
  try {
    const b = await req.json();
    if (b.kind === "hostel") {
      if (!b.name) return NextResponse.json({ error: "Hostel name required." }, { status: 400 });
      const [h] = await db.insert(hostels).values({ name: String(b.name), address: b.address || null }).returning();
      await audit(user.id, "hostel.create", "hostel", h.id, { name: b.name });
      return NextResponse.json({ ok: true, hostel: h });
    }
    if (!b.name || !b.hostelId) return NextResponse.json({ error: "Floor name and hostel are required." }, { status: 400 });
    const [f] = await db.insert(floors).values({
      name: String(b.name), hostelId: b.hostelId, description: b.description || null, capacity: b.capacity ? Number(b.capacity) : 120,
    }).returning();
    await audit(user.id, "floor.create", "floor", f.id, { name: b.name });
    return NextResponse.json({ ok: true, floor: f });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Failed to save." }, { status: 500 });
  }
}
