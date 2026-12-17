import { NextResponse } from "next/server";
import { db } from "@/db";
import { tasks, taskAssignees, students, taskStatusHistory, notifications, users } from "@/db/schema";
import { requireRoles, inchargeFloorIds, studentRowForUser } from "@/lib/guard";
import { audit } from "@/lib/auth";
import { eq, and, inArray, desc, ilike, or } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const { user, error, status } = await requireRoles(["super_admin", "incharge", "student"]);
  if (!user || error) return NextResponse.json({ error }, { status });
  const url = new URL(req.url);
  const st = url.searchParams.get("status") || "";
  const q = (url.searchParams.get("q") || "").trim();
  const reviewOnly = url.searchParams.get("review") === "1";

  if (user.role === "student") {
    const s = await studentRowForUser(user);
    if (!s) return NextResponse.json({ rows: [] });
    const ta = await db.select().from(taskAssignees).where(eq(taskAssignees.studentId, s.id));
    const tids = ta.map((x) => x.taskId);
    if (!tids.length) return NextResponse.json({ rows: [] });
    const trows = await db.select().from(tasks).where(inArray(tasks.id, tids));
    const tmap = new Map(trows.map((t) => [t.id, t]));
    let rows = ta.map((a) => ({ assignee: a, task: tmap.get(a.taskId) ?? null }));
    if (st) rows = rows.filter((r) => r.assignee.status === st);
    if (q) rows = rows.filter((r) => (r.task?.title || "").toLowerCase().includes(q.toLowerCase()));
    rows.sort((a, b) => +new Date(b.assignee.assignedAt) - +new Date(a.assignee.assignedAt));
    return NextResponse.json({ rows });
  }

  // admin / incharge: list assignees with task + student
  let floorFilter: string[] | null = null;
  if (user.role === "incharge") {
    floorFilter = await inchargeFloorIds(user.id);
    if (!floorFilter.length) return NextResponse.json({ rows: [] });
  }
  const trows = await db.select().from(tasks).orderBy(desc(tasks.createdAt)).limit(300);
  const allA = await db.select().from(taskAssignees);
  const srows = await db.select().from(students);
  const smap = new Map(srows.map((s) => [s.id, s]));
  let rows = allA.map((a) => ({ assignee: a, task: trows.find((t) => t.id === a.taskId) ?? null, student: smap.get(a.studentId) ?? null }));
  rows = rows.filter((r) => r.task && !r.task.cancelled || url.searchParams.get("showCancelled") === "1");
  if (floorFilter) rows = rows.filter((r) => r.student?.floorId && floorFilter!.includes(r.student.floorId));
  if (st) rows = rows.filter((r) => r.assignee.status === st);
  if (reviewOnly) rows = rows.filter((r) => r.assignee.status === "submitted");
  if (q) rows = rows.filter((r) => (r.task?.title || "").toLowerCase().includes(q.toLowerCase()) || (r.student?.fullName || "").toLowerCase().includes(q.toLowerCase()) || (r.student?.studentId || "").toLowerCase().includes(q.toLowerCase()));
  const fl = url.searchParams.get("floor");
  if (fl) rows = rows.filter((r) => r.student?.floorId === fl);
  rows.sort((a, b) => +new Date(b.assignee.assignedAt) - +new Date(a.assignee.assignedAt));
  return NextResponse.json({ rows: rows.slice(0, 300) });
}

export async function POST(req: Request) {
  const { user, error, status } = await requireRoles(["super_admin", "incharge"]);
  if (!user || error) return NextResponse.json({ error }, { status });
  try {
    const b = await req.json();
    const title = String(b.title || "").trim();
    const studentIds: string[] = b.studentDbIds || []; // students.id array
    if (!title) return NextResponse.json({ error: "Task title is required." }, { status: 400 });
    if (!studentIds.length) return NextResponse.json({ error: "Select at least one student." }, { status: 400 });

    // verify students + floor access
    const srows = await db.select().from(students).where(inArray(students.id, studentIds));
    if (!srows.length) return NextResponse.json({ error: "No valid students selected." }, { status: 400 });
    if (user.role === "incharge") {
      const allowed = await inchargeFloorIds(user.id);
      const bad = srows.filter((s) => !s.floorId || !allowed.includes(s.floorId));
      if (bad.length) return NextResponse.json({ error: "You can only assign tasks to your own floor." }, { status: 403 });
    }
    const floorId = srows[0].floorId;
    const [t] = await db.insert(tasks).values({
      title,
      description: b.description || null,
      createdBy: user.id,
      floorId: b.floorId || floorId,
      priority: b.priority || "medium",
      deadline: b.deadline ? new Date(b.deadline) : null,
      attachmentUrl: b.attachmentUrl || null,
    }).returning();

    for (const s of srows) {
      const [a] = await db.insert(taskAssignees).values({ taskId: t.id, studentId: s.id, status: "assigned" }).returning();
      await db.insert(taskStatusHistory).values({ taskAssigneeId: a.id, fromStatus: null, toStatus: "assigned", changedBy: user.id, note: "Task assigned" });
      if (s.userId) {
        await db.insert(notifications).values({
          userId: s.userId, title: `New task: ${title}`,
          body: b.description ? String(b.description).slice(0, 200) : "You have a new task. Open My Tasks to review.",
          type: "task", link: "/student/tasks",
        });
      }
    }
    await audit(user.id, "task.create", "task", t.id, { title, count: srows.length });
    return NextResponse.json({ ok: true, task: t });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Failed to create task." }, { status: 500 });
  }
}
