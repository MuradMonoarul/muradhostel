"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Avatar, PageHeader, StatusBadge } from "@/components/ui";
import { fmtDate, fmtDateTime } from "@/lib/utils";

export default function StudentProfile({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [d, setD] = useState<{
    student: Record<string, string | null>;
    tasks: { assignee: { status: string; assignedAt: string }; task: { title: string; deadline: string | null } | null }[];
    attendance: { summary: { total: number; present: number; absent: number; late: number; rate: number }; history: { r: { status: string; markedAt: string }; sess: { title: string; sessionDate: string } | null }[] };
  } | null>(null);
  const [err, setErr] = useState("");
  const [tab, setTab] = useState<"overview" | "attendance" | "tasks">("overview");
  const [edit, setEdit] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");

  async function load() {
    const r = await fetch(`/api/students/${id}`);
    if (!r.ok) { setErr("Not found or no permission."); return; }
    const j = await r.json();
    setD(j);
    setEdit({
      fullName: j.student.fullName || "", department: j.student.department || "",
      batchSession: j.student.batchSession || "", classSection: j.student.classSection || "",
      roomNumber: j.student.roomNumber || "", phone: j.student.phone || "",
      email: j.student.email || "", photoUrl: j.student.photoUrl || "", status: j.student.status || "active",
    });
  }
  useEffect(() => { load(); }, [id]);

  async function save() {
    setSaving(true); setMsg("");
    const r = await fetch(`/api/students/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(edit) });
    const j = await r.json();
    setSaving(false);
    setMsg(r.ok ? "Saved." : j.error || "Failed.");
    if (r.ok) load();
  }

  if (err) return <div className="card p-8 text-center">{err} <Link href="/admin/students" className="text-blue-700 underline">Back</Link></div>;
  if (!d) return <div className="space-y-3"><div className="skeleton h-40" /><div className="skeleton h-64" /></div>;
  const s = d.student as Record<string, string | null> & { studentId: string; fullName: string; photoUrl: string | null; status: string; floorName: string | null; department: string | null; batchSession: string | null; classSection: string | null; roomNumber: string | null; phone: string | null; email: string | null };

  return (
    <div>
      <Link href="/admin/students" className="mb-3 inline-flex items-center gap-1 text-[13px] font-bold text-blue-700"><ArrowLeft size={15} /> Students</Link>
      <div className="card p-5">
        <div className="flex flex-wrap items-center gap-4">
          <Avatar name={s.fullName} url={s.photoUrl} size={72} />
          <div className="min-w-0 flex-1">
            <h1 className="text-[22px] font-extrabold">{s.fullName}</h1>
            <p className="font-mono text-[14px] text-slate-500">{s.studentId} · {s.floorName ?? "—"} · Room {s.roomNumber ?? "—"}</p>
            <p className="text-[13px] text-slate-500">{s.department ?? "—"} · {s.batchSession ?? "—"} {s.classSection ? `· Sec ${s.classSection}` : ""}</p>
          </div>
          <StatusBadge status={s.status} />
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5">
          {[["Sessions", d.attendance.summary.total], ["Present", d.attendance.summary.present], ["Absent", d.attendance.summary.absent], ["Late", d.attendance.summary.late], ["Rate %", d.attendance.summary.rate]].map(([l, v]) => (
            <div key={l as string} className="rounded-xl bg-slate-50 p-3 text-center">
              <p className="text-xl font-extrabold">{v as number}</p>
              <p className="text-[11px] font-bold uppercase text-slate-500">{l as string}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-3 flex gap-2">
        {(["overview", "attendance", "tasks"] as const).map((x) => (
          <button key={x} onClick={() => setTab(x)} className={`rounded-full px-4 py-2 text-[13px] font-bold capitalize ${tab === x ? "bg-slate-900 text-white" : "bg-white text-slate-600 border border-slate-200"}`}>{x}</button>
        ))}
      </div>

      {tab === "overview" && (
        <div className="card mt-3 grid gap-3 p-5 sm:grid-cols-2">
          {[
            ["fullName", "Full name"], ["department", "Department"], ["batchSession", "Batch / Session"],
            ["classSection", "Class / Section"], ["roomNumber", "Room"], ["phone", "Phone"],
            ["email", "Email"], ["photoUrl", "Photo URL"],
          ].map(([k, l]) => (
            <div key={k}><label className="label">{l}</label><input className="input" value={edit[k] ?? ""} onChange={(e) => setEdit({ ...edit, [k]: e.target.value })} /></div>
          ))}
          <div><label className="label">Status</label>
            <select className="input" value={edit.status} onChange={(e) => setEdit({ ...edit, status: e.target.value })}>
              <option value="active">Active</option><option value="inactive">Inactive</option><option value="archived">Archived</option>
            </select>
          </div>
          <div className="sm:col-span-2 flex items-center gap-2">
            <button className="btn-primary" disabled={saving} onClick={save}>{saving ? "Saving…" : "Save changes"}</button>
            {msg && <span className="text-[13px] font-bold text-slate-600">{msg}</span>}
          </div>
        </div>
      )}

      {tab === "attendance" && (
        <div className="card mt-3 p-0">
          <div className="table-wrap !border-0">
            <table className="hh">
              <thead><tr><th>Date</th><th>Session</th><th>Status</th><th>Marked</th></tr></thead>
              <tbody>
                {d.attendance.history.map((h, i) => (
                  <tr key={i}><td>{h.sess ? fmtDate(h.sess.sessionDate) : "—"}</td><td>{h.sess?.title ?? "—"}</td><td><StatusBadge status={h.r.status} /></td><td>{fmtDateTime(h.r.markedAt)}</td></tr>
                ))}
                {d.attendance.history.length === 0 && <tr><td colSpan={4} className="p-6 text-center text-slate-400">No attendance records.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "tasks" && (
        <div className="mt-3 grid gap-2">
          {d.tasks.map((x, i) => (
            <div key={i} className="card flex items-center justify-between p-3.5">
              <div><p className="font-bold">{x.task?.title ?? "—"}</p><p className="text-[12.5px] text-slate-500">Assigned {fmtDate(x.assignee.assignedAt)} · Deadline {x.task?.deadline ? fmtDate(x.task.deadline) : "—"}</p></div>
              <StatusBadge status={x.assignee.status} />
            </div>
          ))}
          {d.tasks.length === 0 && <div className="card p-8 text-center text-slate-400">No tasks assigned.</div>}
        </div>
      )}
    </div>
  );
}
