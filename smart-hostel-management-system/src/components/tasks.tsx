"use client";

import { useEffect, useState } from "react";
import { Plus, Search } from "lucide-react";
import { EmptyState, PageHeader, StatusBadge, PriorityBadge, Avatar } from "@/components/ui";
import { useI18n } from "@/lib/i18n";
import { fmtDate } from "@/lib/utils";

type Row = {
  assignee: { id: string; status: string; assignedAt: string; updatedAt: string };
  task: { id: string; title: string; description: string | null; priority: string; deadline: string | null; createdAt: string } | null;
  student?: { id: string; fullName: string; studentId: string; photoUrl: string | null; roomNumber: string | null } | null;
};

export function TaskBoard({ base, canAssign }: { base: string; canAssign: boolean }) {
  const { t } = useI18n();
  const [rows, setRows] = useState<Row[]>([]);
  const [q, setQ] = useState("");
  const [st, setSt] = useState("");
  const [reviewOnly, setReviewOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [showNew, setShowNew] = useState(false);
  const [students, setStudents] = useState<{ id: string; studentId: string; fullName: string }[]>([]);
  const [sq, setSq] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [f, setF] = useState({ title: "", description: "", priority: "medium", deadline: "" });
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");
  const [review, setReview] = useState<{ id: string; note: string } | null>(null);
  const [detail, setDetail] = useState<(Row & { submissions?: unknown[]; history?: { id: string; fromStatus: string | null; toStatus: string; note: string | null; createdAt: string }[] }) | null>(null);

  async function load() {
    setLoading(true);
    const sp = new URLSearchParams({ q, status: st });
    if (reviewOnly) sp.set("review", "1");
    const r = await fetch(`/api/tasks?${sp}`);
    if (r.ok) setRows((await r.json()).rows || []);
    setLoading(false);
  }
  useEffect(() => { load(); }, [reviewOnly]);
  useEffect(() => { const h = setTimeout(load, 400); return () => clearTimeout(h); });

  async function searchStudents() {
    const r = await fetch(`/api/students?q=${encodeURIComponent(sq)}&pageSize=10`);
    if (r.ok) setStudents((await r.json()).rows || []);
  }
  useEffect(() => { if (showNew) searchStudents(); }, [showNew]);

  async function create() {
    setMsg("");
    if (!f.title.trim() || !picked.length) { setMsg("Title and at least one student are required."); return; }
    setSaving(true);
    const r = await fetch("/api/tasks", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...f, deadline: f.deadline || null, studentDbIds: picked }) });
    const j = await r.json();
    setSaving(false);
    if (!r.ok) { setMsg(j.error || "Failed."); return; }
    setShowNew(false); setF({ title: "", description: "", priority: "medium", deadline: "" }); setPicked([]);
    load();
  }

  async function act(id: string, action: string, extra: Record<string, unknown> = {}) {
    const r = await fetch(`/api/tasks/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, ...extra }) });
    const j = await r.json();
    if (!r.ok) { alert(j.error || "Failed"); return; }
    setReview(null); setDetail(null);
    load();
  }

  async function openDetail(id: string) {
    const r = await fetch(`/api/tasks/${id}`);
    if (r.ok) setDetail(await r.json().then((j) => ({ assignee: j.assignee, task: j.task, student: j.student, submissions: j.submissions, history: j.history })));
  }

  return (
    <div>
      <PageHeader
        title={t("tasks")}
        desc="Assigned → Submitted for Review → Approved / Rejected"
        actions={canAssign ? <button className="btn-primary" onClick={() => setShowNew(true)}><Plus size={16} /> {t("assign_task")}</button> : undefined}
      />
      <div className="card flex flex-col gap-2 p-4 md:flex-row">
        <div className="relative flex-1">
          <Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input className="input pl-10" placeholder="Search tasks, students…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <select className="input md:w-48" value={st} onChange={(e) => setSt(e.target.value)}>
          <option value="">All statuses</option>
          <option value="assigned">Assigned</option>
          <option value="submitted">Submitted for Review</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
          <option value="cancelled">Cancelled</option>
        </select>
        {canAssign && (
          <label className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 text-[13px] font-bold">
            <input type="checkbox" checked={reviewOnly} onChange={(e) => setReviewOnly(e.target.checked)} /> Needs review only
          </label>
        )}
      </div>

      <div className="mt-3">
        {loading ? <div className="space-y-2">{[0,1,2].map((i) => <div key={i} className="skeleton h-24" />)}</div>
        : rows.length === 0 ? <EmptyState title={t("no_tasks")} desc="Assign a task to get started." action={canAssign ? <button className="btn-primary" onClick={() => setShowNew(true)}>Assign task</button> : undefined} />
        : (
          <div className="grid gap-3">
            {rows.map((r) => (
              <div key={r.assignee.id} className="card cursor-pointer p-4 hover:border-blue-300" onClick={() => openDetail(r.assignee.id)}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-[15px] font-bold">{r.task?.title}</p>
                    {r.student && <p className="mt-0.5 flex items-center gap-2 text-[13px] text-slate-500"><Avatar name={r.student.fullName} url={r.student.photoUrl} size={22} /> {r.student.fullName} · <span className="font-mono">{r.student.studentId}</span></p>}
                    <p className="mt-1 text-[12.5px] text-slate-500">{t("deadline")}: {r.task?.deadline ? fmtDate(r.task.deadline) : "—"} · Assigned {r.task ? fmtDate(r.assignee.assignedAt) : ""}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {r.task && <PriorityBadge p={r.task.priority} />}
                    <StatusBadge status={r.assignee.status} />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {showNew && (
        <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-slate-900/50 p-4" role="dialog" aria-modal="true">
          <div className="card w-full max-w-xl p-6">
            <h2 className="text-lg font-bold">Assign task</h2>
            <div className="mt-3 space-y-3">
              <div><label className="label">Title *</label><input className="input" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="e.g. Clean Room 301 corridor" /></div>
              <div><label className="label">Description</label><textarea className="input min-h-20" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="label">Priority</label>
                  <select className="input" value={f.priority} onChange={(e) => setF({ ...f, priority: e.target.value })}>
                    <option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="urgent">Urgent</option>
                  </select>
                </div>
                <div><label className="label">Deadline</label><input type="date" className="input" value={f.deadline} onChange={(e) => setF({ ...f, deadline: e.target.value })} /></div>
              </div>
              <div>
                <label className="label">Students * ({picked.length} selected)</label>
                <div className="flex gap-2">
                  <input className="input" placeholder="Search by ID or name" value={sq} onChange={(e) => setSq(e.target.value)} onKeyDown={(e) => e.key === "Enter" && searchStudents()} />
                  <button className="btn-ghost" onClick={searchStudents}>Find</button>
                </div>
                <div className="mt-2 max-h-44 space-y-1 overflow-y-auto rounded-lg border border-slate-200 p-2">
                  {students.map((s) => (
                    <label key={s.id} className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-[13.5px] hover:bg-slate-50">
                      <input type="checkbox" checked={picked.includes(s.id)} onChange={(e) => setPicked(e.target.checked ? [...picked, s.id] : picked.filter((x) => x !== s.id))} />
                      <span className="font-bold">{s.fullName}</span><span className="font-mono text-slate-500">{s.studentId}</span>
                    </label>
                  ))}
                  {students.length === 0 && <p className="p-2 text-[13px] text-slate-400">Search to find students on your floor.</p>}
                </div>
              </div>
            </div>
            {msg && <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-[13px] font-semibold text-red-700">{msg}</p>}
            <div className="mt-4 flex justify-end gap-2">
              <button className="btn-ghost" onClick={() => setShowNew(false)}>{t("cancel")}</button>
              <button className="btn-primary" disabled={saving} onClick={create}>{saving ? "Assigning…" : "Assign"}</button>
            </div>
          </div>
        </div>
      )}

      {detail && (
        <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-slate-900/50 p-4" role="dialog" aria-modal="true">
          <div className="card w-full max-w-xl p-6">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold">{detail.task?.title}</h2>
                {detail.student && <p className="text-[13px] text-slate-500">{detail.student.fullName} · <span className="font-mono">{detail.student.studentId}</span></p>}
              </div>
              <StatusBadge status={detail.assignee.status} />
            </div>
            <p className="mt-3 whitespace-pre-wrap text-[14px] leading-relaxed">{detail.task?.description || "No description."}</p>
            <p className="mt-2 text-[13px] text-slate-500">Deadline: {detail.task?.deadline ? fmtDate(detail.task.deadline) : "—"}</p>
            {(detail.submissions as { note: string | null; submittedAt: string; reviewNote: string | null }[] | undefined)?.length ? (
              <div className="mt-3 rounded-xl bg-slate-50 p-3 text-[13.5px]">
                <p className="font-bold">Latest submission</p>
                {(detail.submissions as { note: string | null; submittedAt: string; reviewNote: string | null }[]).slice(-1).map((s, i) => (
                  <div key={i}><p>{s.note || "—"}</p><p className="mt-1 text-slate-500">Review feedback: {s.reviewNote || "—"}</p></div>
                ))}
              </div>
            ) : null}
            {detail.history?.length ? (
              <div className="mt-3 space-y-1">
                <p className="text-[13px] font-bold text-slate-600">Status history</p>
                {detail.history.map((h) => (
                  <p key={h.id} className="text-[12.5px] text-slate-500">{h.fromStatus || "—"} → <b>{h.toStatus}</b> · {h.note || ""}</p>
                ))}
              </div>
            ) : null}
            <div className="mt-4 flex flex-wrap justify-end gap-2">
              <button className="btn-ghost" onClick={() => setDetail(null)}>Close</button>
              {canAssign && detail.assignee.status === "submitted" && (
                <>
                  <button className="btn-ghost !border-red-200 !text-red-700" onClick={() => setReview({ id: detail.assignee.id, note: "" })}>Reject</button>
                  <button className="btn-primary" onClick={() => act(detail.assignee.id, "approve")}>Approve</button>
                </>
              )}
              {canAssign && ["assigned", "rejected"].includes(detail.assignee.status) && (
                <button className="btn-ghost !border-red-200 !text-red-700" onClick={() => act(detail.assignee.id, "cancel")}>Cancel task</button>
              )}
            </div>
          </div>
        </div>
      )}

      {review && (
        <div className="fixed inset-0 z-[60] grid place-items-center bg-slate-900/60 p-4" role="dialog" aria-modal="true">
          <div className="card w-full max-w-md p-6">
            <h2 className="text-lg font-bold">Reject with reason</h2>
            <p className="text-[13px] text-slate-500">The student will see this and can resubmit.</p>
            <textarea className="input mt-3 min-h-24" value={review.note} onChange={(e) => setReview({ ...review, note: e.target.value })} placeholder="e.g. Photos unclear, please redo…" />
            <div className="mt-4 flex justify-end gap-2">
              <button className="btn-ghost" onClick={() => setReview(null)}>Back</button>
              <button className="btn-primary !bg-red-600" onClick={() => act(review.id, "reject", { reviewNote: review.note })}>Reject</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
