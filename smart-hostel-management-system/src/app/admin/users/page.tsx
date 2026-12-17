"use client";

import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { PageHeader, StatusBadge } from "@/components/ui";

type U = { id: string; email: string; name: string; role: string; status: string; linkedStudentId: string | null; floors: { id: string; name: string }[] };

export default function UsersPage() {
  const [rows, setRows] = useState<U[]>([]);
  const [floors, setFloors] = useState<{ id: string; name: string }[]>([]);
  const [show, setShow] = useState(false);
  const [f, setF] = useState({ name: "", email: "", password: "Incharge@123", floorIds: [] as string[] });
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    const r = await fetch("/api/users");
    if (r.ok) setRows((await r.json()).rows || []);
    const m = await fetch("/api/meta");
    if (m.ok) setFloors((await m.json()).floors || []);
  }
  useEffect(() => { load(); }, []);

  async function create() {
    setMsg("");
    if (!f.name || !f.email) { setMsg("Name and email required."); return; }
    setBusy(true);
    const r = await fetch("/api/users", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...f, role: "incharge" }) });
    const j = await r.json();
    setBusy(false);
    if (!r.ok) { setMsg(j.error || "Failed."); return; }
    setShow(false); setF({ name: "", email: "", password: "Incharge@123", floorIds: [] }); load();
  }

  async function toggle(u: U) {
    await fetch(`/api/users/${u.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: u.status === "active" ? "inactive" : "active" }) });
    load();
  }

  return (
    <div>
      <PageHeader title="Floor In-charges" desc="Create accounts and assign floors." actions={<button className="btn-primary" onClick={() => setShow(true)}><Plus size={16} /> Add in-charge</button>} />
      <div className="table-wrap">
        <table className="hh">
          <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Floors</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>
            {rows.map((u) => (
              <tr key={u.id}>
                <td className="font-bold">{u.name}{u.linkedStudentId ? <span className="ml-2 font-mono text-[12px] text-slate-400">{u.linkedStudentId}</span> : null}</td>
                <td>{u.email}</td>
                <td><span className="badge badge-blue">{u.role}</span></td>
                <td>{u.floors.map((x) => x.name).join(", ") || "—"}</td>
                <td><StatusBadge status={u.status} /></td>
                <td><button className="btn-ghost !min-h-[36px] !py-1 text-[12.5px]" onClick={() => toggle(u)}>{u.status === "active" ? "Deactivate" : "Activate"}</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {show && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-900/50 p-4" role="dialog" aria-modal="true">
          <div className="card w-full max-w-md p-6">
            <h2 className="text-lg font-bold">Add floor in-charge</h2>
            <div className="mt-3 space-y-3">
              <div><label className="label">Full name</label><input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></div>
              <div><label className="label">Email</label><input className="input" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} placeholder="incharge2@hostelhub.local" /></div>
              <div><label className="label">Password</label><input className="input" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></div>
              <div><label className="label">Assign floors</label>
                <div className="max-h-36 space-y-1 overflow-y-auto rounded-lg border border-slate-200 p-2">
                  {floors.map((x) => (
                    <label key={x.id} className="flex items-center gap-2 rounded px-2 py-1 text-[13.5px] hover:bg-slate-50">
                      <input type="checkbox" checked={f.floorIds.includes(x.id)} onChange={(e) => setF({ ...f, floorIds: e.target.checked ? [...f.floorIds, x.id] : f.floorIds.filter((y) => y !== x.id) })} /> {x.name}
                    </label>
                  ))}
                </div>
              </div>
            </div>
            {msg && <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-[13px] font-semibold text-red-700">{msg}</p>}
            <div className="mt-4 flex justify-end gap-2">
              <button className="btn-ghost" onClick={() => setShow(false)}>Cancel</button>
              <button className="btn-primary" disabled={busy} onClick={create}>{busy ? "Creating…" : "Create"}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
