import { NextResponse } from "next/server";
import { db } from "@/db";
import { users, floorIncharges } from "@/db/schema";
import { requireRoles } from "@/lib/guard";
import { audit, hashPassword } from "@/lib/auth";
import { eq, and } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const { user, error, status } = await requireRoles(["super_admin"]);
  if (!user || error) return NextResponse.json({ error }, { status });
  const b = await req.json();
  const patch: Partial<typeof users.$inferInsert> = {};
  if (b.name !== undefined) patch.name = String(b.name);
  if (b.status !== undefined) patch.status = b.status;
  if (b.password) patch.passwordHash = await hashPassword(String(b.password));
  if (Object.keys(patch).length) {
    patch.updatedAt = new Date();
    await db.update(users).set(patch).where(eq(users.id, id));
  }
  if (Array.isArray(b.floorIds)) {
    await db.update(floorIncharges).set({ active: false }).where(eq(floorIncharges.userId, id));
    for (const fid of b.floorIds) {
      const ex = await db.select().from(floorIncharges).where(and(eq(floorIncharges.userId, id), eq(floorIncharges.floorId, fid))).limit(1);
      if (ex[0]) await db.update(floorIncharges).set({ active: true }).where(eq(floorIncharges.id, ex[0].id));
      else await db.insert(floorIncharges).values({ userId: id, floorId: fid, active: true });
    }
  }
  await audit(user.id, "user.update", "user", id, b.floorIds ? { floorIds: b.floorIds, status: b.status } : { status: b.status });
  return NextResponse.json({ ok: true });
}
