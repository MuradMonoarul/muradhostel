"use client";

import { useEffect, useState } from "react";
import { Plus, Check, X, Clock } from "lucide-react";
import { EmptyState, PageHeader, StatusBadge, Avatar } from "@/components/ui";
import { useI18n } from "@/lib/i18n";
import { fmtDate, cn } from "@/lib/utils";

type Sess = { id: string; title: string; subject: string | null; sessionDate: string; status: string; floorName: string | null; present: number; absent: number; late: number; total: number };
type RosterRow = { student: { id: string; fullName: string; studentId: string; photoUrl: string | null }; mark: { status: string } | null };

export function AttendanceManager({ canManage }: { canManage: boolean }) {
  const { t } = useI18n();
  const [sessions, setSessions] = useState<Sess[]>([]);
  const [loading, setLoading] = useState(true);
  const [show, setShow] = useState(false);
  const [f, setF] = useState({ title: "", subject: "", sessionDate: new Date().toISOString().slice(0, 10), notes: "", floorId: "" });
  const [floors, setFloors] = useState<{ id: string; name: string }[]>([]);
  const [active, setActive] = useState<Sess | null>(null);
  const [roster, setRoster] = useState<RosterRow[]>([]);
  const [marks, setMarks] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");

  async function load() {
    setLoading(true);
    const r = await fetch("/api/sessions");
    if (r.ok) setSessions((await r.json()).rows || []);
    setLoading(false);
  }
  useEffect(() => { load(); fetch("/api/meta").then(async (r) => { if (r.ok) setFloors((await r.json()).floors || []); }); }, []);

  async function create() {
    setMsg("");
    if (!f.title || !f.sessionDate) { setMsg("Title and date are required."); return; }
    setSaving(true);
    const r = await fetch("/api/sessions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...f, floorId: f.floorId || null }) });
    const j = await r.json();
    setSaving(false);
    if (!r.ok) { setMsg(j.error || "Failed."); return; }
    setShow(false); load();
  }

  async function openSession(s: Sess) {
    setActive(s);
    const r = await fetch(`/api/attendance?sessionId=${s.id}`);
    if (r.ok) {
      const j = await r.json();
      setRoster(j.roster || []);
      const m: Record<string, string> = {};
      for (const row of j.roster as RosterRow[]) if (row.mark) m[row.student.id] = row.mark.status;
      setMarks(m);
    }
  }

  function markAll(status: string) {
    const m: Record<string, string> = {};
    for (const r of roster) m[r.student.id] = status;
    setMarks(m);
  }

  async function save() {
    if (!active) return;
    setSaving(true);
    const payload = roster.map((r) => ({ studentDbId: r.student.id, status: (marks[r.student.id] || "present") as "present" | "absent" | "late" }));
    const r = await fetch("/api/attendance", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sessionId: active.id, marks: payload }) });
    setSaving(false);
    if (!r.ok) { alert("Failed to save."); return; }
    setActive(null); load();
  }

  const marked = Object.keys(marks).length;

  return (
    <div>
      <PageHeader
        title={t("attendance")}
        desc="Class sessions · Present / Absent / Late"
        actions={canManage ? <button className="btn-primary" onClick={() => setShow(true)}><Plus size={16} /> {t("create_session")}</button> : undefined}
      />
      {loading ? <div className="space-y-2">{[0,1,2].map((i) => <div key={i} className="skeleton h-24" />)}</div>
      : sessions.length === 0 ? <EmptyState title="No sessions yet" desc="Create a class session, then take attendance." action={canManage ? <button className="btn-primary" onClick={() => setShow(true)}>Create session</button> : undefined} />
      : (
        <div className="grid gap-3">
          {sessions.map((s) => (
            <div key={s.id} className="card flex flex-wrap items-center gap-3 p-4">
              <div className="min-w-0 flex-1">
                <p className="text-[15px] font-bold">{s.title} <span className="font-normal text-slate-500">· {s.subject || ""}</span></p>
                <p className="text-[13px] text-slate-500">{fmtDate(s.sessionDate)} · {s.floorName} · <StatusBadge status={s.status} /></p>
                <p className="mt-1 text-[12.5px] text-slate-500">P {s.present} · A {s.absent} · L {s.late} · Total {s.total}</p>
              </div>
              {canManage && <button className="btn-primary" onClick={() => openSession(s)}>{t("take_attendance")}</button>}
            </div>
          ))}
        </div>
      )}

      {show && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-900/50 p-4" role="dialog" aria-modal="true">
          <div className="card w-full max-w-md p-6">
            <h2 className="text-lg font-bold">New class session</h2>
            <div className="mt-3 space-y-3">
              <div><label className="label">Title *</label><input className="input" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="e.g. Evening Study — Maths" /></div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="label">Subject / Group</label><input className="input" value={f.subject} onChange={(e) => setF({ ...f, subject: e.target.value })} /></div>
                <div><label className="label">Date *</label><input type="date" className="input" value={f.sessionDate} onChange={(e) => setF({ ...f, sessionDate: e.target.value })} /></div>
              </div>
              <div><label className="label">Floor</label>
                <select className="input" value={f.floorId} onChange={(e) => setF({ ...f, floorId: e.target.value })}>
                  <option value="">Default floor</option>
                  {floors.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                </select>
              </div>
              <div><label className="label">Notes</label><textarea className="input" value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></div>
            </div>
            {msg && <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-[13px] font-semibold text-red-700">{msg}</p>}
            <div className="mt-4 flex justify-end gap-2">
              <button className="btn-ghost" onClick={() => setShow(false)}>Cancel</button>
              <button className="btn-primary" disabled={saving} onClick={create}>{saving ? "Creating…" : "Create"}</button>
            </div>
          </div>
        </div>
      )}

      {active && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/50 p-4" role="dialog" aria-modal="true">
          <div className="card mx-auto w-full max-w-2xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold">{active.title}</h2>
                <p className="text-[13px] text-slate-500">{fmtDate(active.sessionDate)} · {marked}/{roster.length} marked</p>
              </div>
              <div className="flex gap-2">
                <button className="btn-ghost !min-h-[38px] !px-3 text-[13px]" onClick={() => markAll("present")}>All present</button>
                <button className="btn-ghost !min-h-[38px] !px-3 text-[13px]" onClick={() => markAll("absent")}>All absent</button>
              </div>
            </div>
            <div className="mt-3 max-h-[50vh] space-y-2 overflow-y-auto">
              {roster.map((r) => {
                const v = marks[r.student.id] || "";
                return (
                  <div key={r.student.id} className="flex items-center gap-3 rounded-xl border border-slate-200 p-2.5">
                    <Avatar name={r.student.fullName} url={r.student.photoUrl} size={36} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[14px] font-bold">{r.student.fullName}</p>
                      <p className="font-mono text-[12px] text-slate-500">{r.student.studentId}</p>
                    </div>
                    <div className="flex gap-1.5" role="radiogroup" aria-label={`Attendance for ${r.student.fullName}`}>
                      {[
                        { v: "present", icon: <Check size={15} />, label: "Present" },
                        { v: "late", icon: <Clock size={15} />, label: "Late" },
                        { v: "absent", icon: <X size={15} />, label: "Absent" },
                      ].map((o) => (
                        <button
                          key={o.v} role="radio" aria-checked={v === o.v} title={o.label}
                          onClick={() => setMarks({ ...marks, [r.student.id]: o.v })}
                          className={cn(
                            "grid h-10 w-10 place-items-center rounded-lg border font-bold",
                            v === o.v
                              ? o.v === "present" ? "border-green-600 bg-green-600 text-white" : o.v === "late" ? "border-amber-600 bg-amber-500 text-white" : "border-red-600 bg-red-600 text-white"
                              : "border-slate-200 bg-white text-slate-400"
                          )}
                        >{o.icon}</button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button className="btn-ghost" onClick={() => setActive(null)}>Cancel</button>
              <button className="btn-primary" disabled={saving} onClick={save}>{saving ? "Saving…" : `Save (${roster.length})`}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
