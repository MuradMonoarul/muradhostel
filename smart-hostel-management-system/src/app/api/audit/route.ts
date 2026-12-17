import { NextResponse } from "next/server";
import { db } from "@/db";
import { auditLogs, users } from "@/db/schema";
import { requireRoles } from "@/lib/guard";
import { desc, ilike, or } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const { user, error, status } = await requireRoles(["super_admin"]);
  if (!user || error) return NextResponse.json({ error }, { status });
  const url = new URL(req.url);
  const q = (url.searchParams.get("q") || "").trim();
  let rows = await db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(150);
  if (q) rows = rows.filter((r) => r.action.toLowerCase().includes(q.toLowerCase()) || r.entity.toLowerCase().includes(q.toLowerCase()) || JSON.stringify(r.details || "").toLowerCase().includes(q.toLowerCase()));
  const urows = await db.select({ id: users.id, name: users.name, email: users.email }).from(users);
  const umap = new Map(urows.map((u) => [u.id, u]));
  return NextResponse.json({ rows: rows.map((r) => ({ ...r, actor: r.actorId ? umap.get(r.actorId) ?? null : null })) });
}
