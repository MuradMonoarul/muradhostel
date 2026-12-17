import { NextResponse } from "next/server";
import { db } from "@/db";
import { hostels, floors, floorIncharges } from "@/db/schema";
import { getSessionUser } from "@/lib/auth";
import { eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET() {
  const u = await getSessionUser();
  if (!u) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const h = await db.select().from(hostels);
  const f = await db.select().from(floors);
  let myFloors: string[] = [];
  if (u.role === "incharge") {
    const fi = await db.select().from(floorIncharges).where(eq(floorIncharges.userId, u.id));
    myFloors = fi.filter((x) => x.active).map((x) => x.floorId);
  }
  return NextResponse.json({ hostels: h, floors: f, myFloors });
}
