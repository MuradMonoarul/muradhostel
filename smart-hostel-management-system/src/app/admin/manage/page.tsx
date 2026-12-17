"use client";

import { useEffect, useState } from "react";
import { Plus, Building2, Layers } from "lucide-react";
import { PageHeader } from "@/components/ui";

export default function ManagePage() {
  const [hostels, setHostels] = useState<{ id: string; name: string; address: string | null }[]>([]);
  const [floors, setFloors] = useState<{ id: string; name: string; hostelId: string; capacity: number | null; description: string | null }[]>([]);
  const [hName, setHName] = useState("");
  const [hAddr, setHAddr] = useState("");
  const [fName, setFName] = useState("");
  const [fHostel, setFHostel] = useState("");
  const [fCap, setFCap] = useState("120");
  const [msg, setMsg] = useState("");

  async function load() {
    const r = await fetch("/api/floors");
    if (r.ok) { const j = await r.json(); setHostels(j.hostels || []); setFloors(j.floors || []); if (!fHostel && j.hostels?.[0]) setFHostel(j.hostels[0].id); }
  }
  useEffect(() => { load(); }, []);

  async function addHostel() {
    if (!hName.trim()) return;
    const r = await fetch("/api/floors", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind: "hostel", name: hName, address: hAddr }) });
    if (r.ok) { setHName(""); setHAddr(""); load(); } else setMsg("Failed to add hostel.");
  }
  async function addFloor() {
    if (!fName.trim() || !fHostel) { setMsg("Floor name and hostel are required."); return; }
    const r = await fetch("/api/floors", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: fName, hostelId: fHostel, capacity: Number(fCap) || 120 }) });
    if (r.ok) { setFName(""); load(); setMsg(""); } else setMsg("Failed to add floor.");
  }

  return (
    <div>
      <PageHeader title="Hostels & Floors" desc="Scales from one floor to many hostels." />
      {msg && <p className="card mb-3 border-red-200 bg-red-50 p-3 text-[13px] font-bold text-red-700">{msg}</p>}
      <div className="grid gap-4 xl:grid-cols-2">
        <div className="card p-5">
          <h2 className="flex items-center gap-2 text-[16px] font-bold"><Building2 size={18} /> Hostels ({hostels.length})</h2>
          <div className="mt-3 space-y-2">
            {hostels.map((h) => (
              <div key={h.id} className="rounded-xl border border-slate-200 p-3">
                <p className="font-bold">{h.name}</p>
                <p className="text-[13px] text-slate-500">{h.address || "—"} · {floors.filter((f) => f.hostelId === h.id).length} floors</p>
              </div>
            ))}
          </div>
          <div className="mt-4 grid gap-2">
            <input className="input" placeholder="New hostel name" value={hName} onChange={(e) => setHName(e.target.value)} />
            <input className="input" placeholder="Address (optional)" value={hAddr} onChange={(e) => setHAddr(e.target.value)} />
            <button className="btn-ghost" onClick={addHostel}><Plus size={16} /> Add hostel</button>
          </div>
        </div>
        <div className="card p-5">
          <h2 className="flex items-center gap-2 text-[16px] font-bold"><Layers size={18} /> Floors ({floors.length})</h2>
          <div className="mt-3 space-y-2">
            {floors.map((f) => (
              <div key={f.id} className="flex items-center justify-between rounded-xl border border-slate-200 p-3">
                <div><p className="font-bold">{f.name}</p><p className="text-[13px] text-slate-500">{hostels.find((h) => h.id === f.hostelId)?.name ?? ""} · cap {f.capacity ?? "—"}</p></div>
                <span className="badge badge-teal">{f.id.slice(0, 6)}</span>
              </div>
            ))}
          </div>
          <div className="mt-4 grid gap-2">
            <input className="input" placeholder="New floor name, e.g. Floor B-1" value={fName} onChange={(e) => setFName(e.target.value)} />
            <div className="grid grid-cols-2 gap-2">
              <select className="input" value={fHostel} onChange={(e) => setFHostel(e.target.value)}>
                {hostels.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
              </select>
              <input className="input" type="number" placeholder="Capacity" value={fCap} onChange={(e) => setFCap(e.target.value)} />
            </div>
            <button className="btn-primary" onClick={addFloor}><Plus size={16} /> Add floor</button>
          </div>
        </div>
      </div>
    </div>
  );
}
