import { NextResponse } from "next/server";
import { db } from "@/db";
import { notifications } from "@/db/schema";
import { getSessionUser } from "@/lib/auth";
import { eq, desc, and, sql } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET() {
  const u = await getSessionUser();
  if (!u) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const rows = await db.select().from(notifications).where(eq(notifications.userId, u.id)).orderBy(desc(notifications.createdAt)).limit(30);
  const unr = await db.select({ c: sql<number>`count(*)` }).from(notifications).where(and(eq(notifications.userId, u.id), eq(notifications.isRead, false)));
  return NextResponse.json({ rows, unread: Number(unr[0]?.c ?? 0) });
}

export async function PATCH(req: Request) {
  const u = await getSessionUser();
  if (!u) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const b = await req.json().catch(() => ({}));
  if (b.all) {
    await db.update(notifications).set({ isRead: true }).where(eq(notifications.userId, u.id));
  } else if (b.id) {
    await db.update(notifications).set({ isRead: true }).where(and(eq(notifications.id, b.id), eq(notifications.userId, u.id)));
  }
  return NextResponse.json({ ok: true });
}
