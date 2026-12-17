import { NextResponse } from "next/server";
import { db } from "@/db";
import { notices } from "@/db/schema";
import { requireRoles, inchargeFloorIds } from "@/lib/guard";
import { audit } from "@/lib/auth";
import { eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const { user, error, status } = await requireRoles(["super_admin", "incharge"]);
  if (!user || error) return NextResponse.json({ error }, { status });
  const n = (await db.select().from(notices).where(eq(notices.id, id)).limit(1))[0];
  if (!n) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (user.role === "incharge") {
    const fl = await inchargeFloorIds(user.id);
    if (n.floorId && !fl.includes(n.floorId)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    if (n.createdBy !== user.id && (user.role as string) !== "super_admin") {
      // allow editing own floor notices even if created by admin? restrict to own
      if (n.floorId && fl.includes(n.floorId)) { /* allow pin/archive */ }
      else return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
  }
  const b = await req.json();
  const patch: Partial<typeof notices.$inferInsert> = {};
  if (b.title !== undefined) patch.title = String(b.title);
  if (b.body !== undefined) patch.body = String(b.body);
  if (b.priority !== undefined) patch.priority = b.priority;
  if (b.pinned !== undefined) patch.pinned = !!b.pinned;
  if (b.archived !== undefined) patch.archived = !!b.archived;
  if (b.expiryAt !== undefined) patch.expiryAt = b.expiryAt ? new Date(b.expiryAt) : null;
  if (b.floorId !== undefined) patch.floorId = b.floorId || null;
  await db.update(notices).set(patch).where(eq(notices.id, id));
  await audit(user.id, "notice.update", "notice", id, patch);
  return NextResponse.json({ ok: true });
}
