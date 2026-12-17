import { NextResponse } from "next/server";
import { db } from "@/db";
import { users, floorIncharges, floors } from "@/db/schema";
import { requireRoles } from "@/lib/guard";
import { audit, hashPassword } from "@/lib/auth";
import { eq, desc } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET() {
  const { user, error, status } = await requireRoles(["super_admin"]);
  if (!user || error) return NextResponse.json({ error }, { status });
  const rows = await db.select().from(users).orderBy(desc(users.createdAt)).limit(200);
  const fi = await db.select().from(floorIncharges);
  const fl = await db.select().from(floors);
  const fmap = new Map(fl.map((f) => [f.id, f.name]));
  const out = rows.map((u) => ({
    ...u, passwordHash: undefined,
    floors: fi.filter((x) => x.userId === u.id && x.active).map((x) => ({ id: x.floorId, name: fmap.get(x.floorId) ?? x.floorId })),
  }));
  return NextResponse.json({ rows: out });
}

export async function POST(req: Request) {
  const { user, error, status } = await requireRoles(["super_admin"]);
  if (!user || error) return NextResponse.json({ error }, { status });
  try {
    const b = await req.json();
    const email = String(b.email || "").trim().toLowerCase();
    const name = String(b.name || "").trim();
    const role = b.role === "incharge" ? "incharge" : b.role === "super_admin" ? "super_admin" : "incharge";
    if (!email || !name) return NextResponse.json({ error: "Name and email are required." }, { status: 400 });
    const ex = await db.select().from(users).where(eq(users.email, email)).limit(1);
    if (ex[0]) return NextResponse.json({ error: "Email already in use." }, { status: 409 });
    const [nu] = await db.insert(users).values({
      email, name, role: role as "incharge" | "super_admin", status: "active",
      passwordHash: await hashPassword(String(b.password || "Incharge@123")),
    }).returning();
    if (Array.isArray(b.floorIds)) {
      for (const fid of b.floorIds) {
        await db.insert(floorIncharges).values({ userId: nu.id, floorId: fid, active: true });
      }
    }
    await audit(user.id, "user.create", "user", nu.id, { email, role });
    return NextResponse.json({ ok: true, user: { ...nu, passwordHash: undefined } });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Failed to create user." }, { status: 500 });
  }
}
