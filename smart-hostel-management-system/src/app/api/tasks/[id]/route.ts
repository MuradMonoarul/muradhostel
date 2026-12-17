import { NextResponse } from "next/server";
import { db } from "@/db";
import { taskAssignees, tasks, students, taskSubmissions, taskStatusHistory, notifications, users } from "@/db/schema";
import { requireRoles, inchargeFloorIds, studentRowForUser } from "@/lib/guard";
import { audit } from "@/lib/auth";
import { eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

// id = task_assignee id for submit/review; also supports ?action=
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const { user, error, status } = await requireRoles(["super_admin", "incharge", "student"]);
  if (!user || error) return NextResponse.json({ error }, { status });
  const a = (await db.select().from(taskAssignees).where(eq(taskAssignees.id, id)).limit(1))[0];
  if (!a) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const t = (await db.select().from(tasks).where(eq(tasks.id, a.taskId)).limit(1))[0];
  const s = (await db.select().from(students).where(eq(students.id, a.studentId)).limit(1))[0];
  if (user.role === "student") {
    const own = await studentRowForUser(user);
    if (!own || own.id !== a.studentId) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  if (user.role === "incharge" && s?.floorId) {
    const fl = await inchargeFloorIds(user.id);
    if (!fl.includes(s.floorId)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const subs = await db.select().from(taskSubmissions).where(eq(taskSubmissions.taskAssigneeId, a.id));
  const hist = await db.select().from(taskStatusHistory).where(eq(taskStatusHistory.taskAssigneeId, a.id));
  return NextResponse.json({ assignee: a, task: t, student: s, submissions: subs, history: hist });
}

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const { user, error, status } = await requireRoles(["super_admin", "incharge", "student"]);
  if (!user || error) return NextResponse.json({ error }, { status });
  try {
    const b = await req.json();
    const action = b.action as "submit" | "approve" | "reject" | "cancel" | "edit";
    const a = (await db.select().from(taskAssignees).where(eq(taskAssignees.id, id)).limit(1))[0];
    if (!a) return NextResponse.json({ error: "Not found" }, { status: 404 });
    const t = (await db.select().from(tasks).where(eq(tasks.id, a.taskId)).limit(1))[0];
    const s = (await db.select().from(students).where(eq(students.id, a.studentId)).limit(1))[0];

    if (action === "submit") {
      if (user.role !== "student") return NextResponse.json({ error: "Only students submit." }, { status: 403 });
      const own = await studentRowForUser(user);
      if (!own || own.id !== a.studentId) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      if (!["assigned", "rejected"].includes(a.status))
        return NextResponse.json({ error: "Task cannot be submitted in its current state." }, { status: 400 });
      await db.update(taskAssignees).set({ status: "submitted", updatedAt: new Date() }).where(eq(taskAssignees.id, id));
      await db.insert(taskSubmissions).values({
        taskAssigneeId: id, note: b.note || null, evidenceUrl: b.evidenceUrl || null, decision: "pending",
      });
      await db.insert(taskStatusHistory).values({ taskAssigneeId: id, fromStatus: a.status, toStatus: "submitted", changedBy: user.id, note: b.note || "Submitted for review" });
      // notify in-charges / creator
      if (t?.createdBy) {
        await db.insert(notifications).values({
          userId: t.createdBy, title: `Task submitted: ${t.title}`,
          body: `${s?.fullName} (${s?.studentId}) submitted for review.`, type: "task", link: "/incharge/tasks?review=1",
        });
      }
      await audit(user.id, "task.submit", "task_assignee", id, { note: b.note });
      return NextResponse.json({ ok: true });
    }

    if (action === "approve" || action === "reject") {
      if (!["super_admin", "incharge"].includes(user.role)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      if (user.role === "incharge" && s?.floorId) {
        const fl = await inchargeFloorIds(user.id);
        if (!fl.includes(s.floorId)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
      if (a.status !== "submitted") return NextResponse.json({ error: "Only submitted tasks can be reviewed." }, { status: 400 });
      const to = action === "approve" ? "approved" : "rejected";
      if (action === "reject" && !String(b.reviewNote || "").trim())
        return NextResponse.json({ error: "Rejection reason is required." }, { status: 400 });
      await db.update(taskAssignees).set({ status: to, updatedAt: new Date() }).where(eq(taskAssignees.id, id));
      const subs = await db.select().from(taskSubmissions).where(eq(taskSubmissions.taskAssigneeId, id));
      const latest = subs[subs.length - 1];
      if (latest) {
        await db.update(taskSubmissions).set({ reviewedBy: user.id, reviewNote: b.reviewNote || null, reviewedAt: new Date(), decision: to }).where(eq(taskSubmissions.id, latest.id));
      }
      await db.insert(taskStatusHistory).values({ taskAssigneeId: id, fromStatus: a.status, toStatus: to, changedBy: user.id, note: b.reviewNote || to });
      if (s?.userId) {
        await db.insert(notifications).values({
          userId: s.userId, title: `Task ${to}: ${t?.title}`,
          body: b.reviewNote || (to === "approved" ? "Your task was approved." : "Your task was rejected. Please resubmit."),
          type: "task", link: "/student/tasks",
        });
      }
      await audit(user.id, `task.${to}`, "task_assignee", id, { reviewNote: b.reviewNote });
      return NextResponse.json({ ok: true });
    }

    if (action === "cancel") {
      if (!["super_admin", "incharge"].includes(user.role)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      await db.update(taskAssignees).set({ status: "cancelled", updatedAt: new Date() }).where(eq(taskAssignees.id, id));
      await db.insert(taskStatusHistory).values({ taskAssigneeId: id, fromStatus: a.status, toStatus: "cancelled", changedBy: user.id, note: b.note || "Cancelled" });
      await audit(user.id, "task.cancel", "task_assignee", id, {});
      return NextResponse.json({ ok: true });
    }

    if (action === "edit") {
      if (!["super_admin", "incharge"].includes(user.role)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      if (t) {
        await db.update(tasks).set({
          title: b.title || t.title, description: b.description ?? t.description,
          priority: b.priority || t.priority,
          deadline: b.deadline ? new Date(b.deadline) : t.deadline,
          updatedAt: new Date(),
        }).where(eq(tasks.id, t.id));
      }
      await audit(user.id, "task.edit", "task", t?.id, { title: b.title });
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "Unknown action." }, { status: 400 });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Action failed." }, { status: 500 });
  }
}
