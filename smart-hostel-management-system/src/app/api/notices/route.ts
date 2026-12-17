import { NextResponse } from "next/server";
import { db } from "@/db";
import { notices, noticeTargets, students, notifications, users, floors } from "@/db/schema";
import { requireRoles, inchargeFloorIds, studentRowForUser } from "@/lib/guard";
import { audit } from "@/lib/auth";
import { eq, desc, and, inArray, or, isNull } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const { user, error, status } = await requireRoles(["super_admin", "incharge", "student"]);
  if (!user || error) return NextResponse.json({ error }, { status });
  const url = new URL(req.url);
  const includeArchived = url.searchParams.get("archived") === "1";

  let rows = await db.select().from(notices).orderBy(desc(notices.pinned), desc(notices.publishAt)).limit(200);
  if (!includeArchived) rows = rows.filter((n) => !n.archived);

  if (user.role === "student") {
    const s = await studentRowForUser(user);
    if (!s) return NextResponse.json({ rows: [] });
    const targets = await db.select().from(noticeTargets);
    rows = rows.filter((n) => {
      if (n.expiryAt && new Date(n.expiryAt) < new Date()) return false;
      if (n.audience === "all") return true;
      if (n.audience === "floor") return n.floorId === null || n.floorId === s.floorId;
      return targets.some((tg) => tg.noticeId === n.id && tg.studentId === s.id);
    });
  } else if (user.role === "incharge") {
    const fl = await inchargeFloorIds(user.id);
    const mine = url.searchParams.get("mine") === "1";
    if (mine) rows = rows.filter((n) => n.createdBy === user.id);
    else rows = rows.filter((n) => n.floorId === null || (n.floorId && fl.includes(n.floorId)) || n.createdBy === user.id);
  }
  const urows = await db.select({ id: users.id, name: users.name }).from(users);
  const umap = new Map(urows.map((u) => [u.id, u.name]));
  const frows = await db.select().from(floors);
  const fmap = new Map(frows.map((f) => [f.id, f.name]));
  const out = rows.map((n) => ({
    ...n,
    authorName: n.createdBy ? umap.get(n.createdBy) ?? null : null,
    floorName: n.floorId ? fmap.get(n.floorId) ?? null : "All floors",
  }));
  return NextResponse.json({ rows: out });
}

export async function POST(req: Request) {
  const { user, error, status } = await requireRoles(["super_admin", "incharge"]);
  if (!user || error) return NextResponse.json({ error }, { status });
  try {
    const b = await req.json();
    const title = String(b.title || "").trim();
    const body = String(b.body || "").trim();
    if (!title || !body) return NextResponse.json({ error: "Title and body are required." }, { status: 400 });
    let floorId: string | null = b.floorId || null;
    if (user.role === "incharge") {
      const allowed = await inchargeFloorIds(user.id);
      if (!allowed.length) return NextResponse.json({ error: "No floor assigned." }, { status: 403 });
      if (b.audience === "all" && (user.role as string) !== "super_admin")
        return NextResponse.json({ error: "Only admin can publish to all floors." }, { status: 403 });
      if (floorId && !allowed.includes(floorId))
        return NextResponse.json({ error: "You can only publish to your assigned floor." }, { status: 403 });
      if (!floorId) floorId = allowed[0];
    }
    const audience = b.audience === "selected" ? "selected" : b.audience === "all" ? "all" : "floor";
    const [n] = await db.insert(notices).values({
      title, body, floorId, audience,
      createdBy: user.id,
      priority: b.priority || "normal",
      pinned: !!b.pinned,
      publishAt: b.publishAt ? new Date(b.publishAt) : new Date(),
      expiryAt: b.expiryAt ? new Date(b.expiryAt) : null,
    }).returning();

    // targets + notifications
    let targetStudents: typeof students.$inferSelect[] = [];
    if (audience === "selected" && Array.isArray(b.studentDbIds) && b.studentDbIds.length) {
      const srows = await db.select().from(students).where(inArray(students.id, b.studentDbIds));
      targetStudents = srows;
      for (const s of srows) await db.insert(noticeTargets).values({ noticeId: n.id, studentId: s.id });
    } else if (audience === "floor" && floorId) {
      targetStudents = await db.select().from(students).where(eq(students.floorId, floorId));
    } else if (audience === "all") {
      targetStudents = await db.select().from(students).limit(500);
    }
    for (const s of targetStudents) {
      if (!s.userId) continue;
      await db.insert(notifications).values({
        userId: s.userId, title: `Notice: ${title}`, body: body.slice(0, 200), type: "notice", link: "/student/notices",
      });
    }
    await audit(user.id, "notice.publish", "notice", n.id, { title, audience });
    return NextResponse.json({ ok: true, notice: n });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Failed to publish notice." }, { status: 500 });
  }
}
