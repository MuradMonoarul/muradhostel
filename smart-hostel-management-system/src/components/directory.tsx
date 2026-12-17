"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Plus, Search, Download } from "lucide-react";
import { Avatar, EmptyState, PageHeader, StatusBadge } from "@/components/ui";
import { useI18n } from "@/lib/i18n";
import { toCSV } from "@/lib/utils";

type Student = {
  id: string; studentId: string; fullName: string; photoUrl: string | null;
  department: string | null; batchSession: string | null; classSection: string | null;
  roomNumber: string | null; status: string; floorId: string | null; floorName: string | null;
  phone: string | null; email: string | null;
};

export function Directory({ base, canAdd }: { base: string; canAdd: boolean }) {
  const { t } = useI18n();
  const [rows, setRows] = useState<Student[]>([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const [dept, setDept] = useState("");
  const [batch, setBatch] = useState("");
  const [floor, setFloor] = useState("");
  const [room, setRoom] = useState("");
  const [status, setStatus] = useState("");
  const [floors, setFloors] = useState<{ id: string; name: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState<Record<string, string>>({ studentId: "", fullName: "", department: "", batchSession: "", roomNumber: "", phone: "", email: "", floorId: "" });
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");

  async function load(p = page) {
    setLoading(true);
    const sp = new URLSearchParams({ page: String(p), pageSize: "15", q, department: dept, batch, floor, room, status });
    const r = await fetch(`/api/students?${sp}`);
    if (r.ok) {
      const j = await r.json();
      setRows(j.rows); setTotal(j.total); setPages(j.pages || 1); setPage(j.page);
    }
    setLoading(false);
  }

  useEffect(() => { fetch("/api/meta").then(async (r) => { if (r.ok) { const j = await r.json(); setFloors(j.floors || []); } }); }, []);
  useEffect(() => { const h = setTimeout(() => load(1), 350); return () => clearTimeout(h); });

  async function create() {
    setMsg("");
    if (!form.studentId.trim() || !form.fullName.trim()) { setMsg("Student ID and full name are required."); return; }
    setSaving(true);
    const r = await fetch("/api/students", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...form, floorId: form.floorId || floor || null }) });
    const j = await r.json();
    setSaving(false);
    if (!r.ok) { setMsg(j.error || "Failed."); return; }
    setShowAdd(false);
    setForm({ studentId: "", fullName: "", department: "", batchSession: "", roomNumber: "", phone: "", email: "", floorId: "" });
    load(1);
  }

  function exportCSV() {
    const csv = toCSV(rows.map((r) => ({ student_id: r.studentId, name: r.fullName, department: r.department ?? "", batch: r.batchSession ?? "", room: r.roomNumber ?? "", floor: r.floorName ?? "", status: r.status })), ["student_id", "name", "department", "batch", "room", "floor", "status"]);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = "students.csv";
    a.click();
  }

  return (
    <div>
      <PageHeader
        title={t("students")}
        desc={`${total} records`}
        actions={
          <>
            <button className="btn-ghost" onClick={exportCSV}><Download size={16} /> {t("export_csv")}</button>
            {canAdd && <button className="btn-primary" onClick={() => setShowAdd(true)}><Plus size={16} /> {t("add_student")}</button>}
          </>
        }
      />
      <div className="card p-4">
        <div className="flex flex-col gap-2 md:flex-row">
          <div className="relative flex-1">
            <Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input className="input pl-10" placeholder={t("search_ph")} value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search students" />
          </div>
          <div className="grid grid-cols-2 gap-2 md:flex">
            <input className="input md:w-32" placeholder={t("department")} value={dept} onChange={(e) => setDept(e.target.value)} />
            <input className="input md:w-28" placeholder={t("batch")} value={batch} onChange={(e) => setBatch(e.target.value)} />
            <input className="input md:w-24" placeholder={t("room")} value={room} onChange={(e) => setRoom(e.target.value)} />
            <select className="input md:w-36" value={floor} onChange={(e) => setFloor(e.target.value)} aria-label={t("floor")}>
              <option value="">{t("floor")}: all</option>
              {floors.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
            </select>
            <select className="input md:w-28" value={status} onChange={(e) => setStatus(e.target.value)} aria-label={t("status")}>
              <option value="">All status</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
              <option value="archived">Archived</option>
            </select>
          </div>
        </div>
      </div>

      <div className="mt-3">
        {loading ? (
          <div className="space-y-2">{[0,1,2,3,4].map((i) => <div key={i} className="skeleton h-14" />)}</div>
        ) : rows.length === 0 ? (
          <EmptyState title="No students found" desc="Try a different search, or import a spreadsheet." />
        ) : (
          <>
            <div className="table-wrap">
              <table className="hh">
                <thead><tr><th>Photo</th><th>Student ID</th><th>Name</th><th>Dept</th><th>Batch</th><th>Room</th><th>Floor</th><th>Status</th></tr></thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50">
                      <td><Avatar name={r.fullName} url={r.photoUrl} size={34} /></td>
                      <td className="font-mono font-bold">{r.studentId}</td>
                      <td><Link href={`${base}/students/${r.id}`} className="font-bold text-blue-700 hover:underline">{r.fullName}</Link></td>
                      <td>{r.department ?? "—"}</td>
                      <td>{r.batchSession ?? "—"}</td>
                      <td>{r.roomNumber ?? "—"}</td>
                      <td>{r.floorName ?? "—"}</td>
                      <td><StatusBadge status={r.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-3 flex items-center justify-between text-[13px] text-slate-500">
              <span>Page {page} of {pages} · {total} total</span>
              <div className="flex gap-2">
                <button className="btn-ghost !min-h-[38px]" disabled={page <= 1} onClick={() => { setPage(page - 1); load(page - 1); }}>Prev</button>
                <button className="btn-ghost !min-h-[38px]" disabled={page >= pages} onClick={() => { setPage(page + 1); load(page + 1); }}>Next</button>
              </div>
            </div>
          </>
        )}
      </div>

      {showAdd && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-900/50 p-4" role="dialog" aria-modal="true">
          <div className="card w-full max-w-lg p-6">
            <h2 className="text-lg font-bold">Add student</h2>
            <p className="text-[13px] text-slate-500">Account (Student@123) is created automatically.</p>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <div><label className="label">Student ID *</label><input className="input font-mono" value={form.studentId} onChange={(e) => setForm({ ...form, studentId: e.target.value })} placeholder="HH-2024-101" /></div>
              <div><label className="label">Full name *</label><input className="input" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} /></div>
              <div><label className="label">Department</label><input className="input" value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} /></div>
              <div><label className="label">Batch</label><input className="input" value={form.batchSession} onChange={(e) => setForm({ ...form, batchSession: e.target.value })} /></div>
              <div><label className="label">Room</label><input className="input" value={form.roomNumber} onChange={(e) => setForm({ ...form, roomNumber: e.target.value })} /></div>
              <div><label className="label">Phone</label><input className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
              <div><label className="label">Email</label><input className="input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
              <div><label className="label">Floor</label>
                <select className="input" value={form.floorId} onChange={(e) => setForm({ ...form, floorId: e.target.value })}>
                  <option value="">Select floor</option>
                  {floors.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
                </select>
              </div>
            </div>
            {msg && <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-[13px] font-semibold text-red-700">{msg}</p>}
            <div className="mt-4 flex justify-end gap-2">
              <button className="btn-ghost" onClick={() => setShowAdd(false)}>Cancel</button>
              <button className="btn-primary" disabled={saving} onClick={create}>{saving ? "Saving…" : "Save"}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
