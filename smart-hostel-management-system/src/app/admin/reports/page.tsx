"use client";

import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { PageHeader, StatusBadge } from "@/components/ui";
import { toCSV } from "@/lib/utils";

export default function ReportsPage() {
  const [type, setType] = useState("attendance");
  const [floors, setFloors] = useState<{ id: string; name: string }[]>([]);
  const [floorId, setFloorId] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [summary, setSummary] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => { fetch("/api/meta").then(async (r) => { if (r.ok) setFloors((await r.json()).floors || []); }); }, []);

  async function run() {
    setLoading(true);
    const sp = new URLSearchParams({ type, floorId, from, to });
    const r = await fetch(`/api/reports?${sp}`);
    if (r.ok) { const j = await r.json(); setRows(j.rows || []); setSummary(j.summary || null); }
    setLoading(false);
  }
  useEffect(() => { run(); }, []);

  function exp() {
    if (!rows.length) return;
    const cols = Object.keys(rows[0]);
    const csv = toCSV(rows as Record<string, unknown>[], cols);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = `${type}-report.csv`;
    a.click();
  }

  return (
    <div>
      <PageHeader title="Reports" desc="Filterable, exportable attendance & task summaries." actions={<button className="btn-ghost" onClick={exp}><Download size={16} /> Export CSV</button>} />
      <div className="card flex flex-wrap gap-2 p-4">
        <select className="input md:w-48" value={type} onChange={(e) => setType(e.target.value)}>
          <option value="attendance">Student-wise attendance</option>
          <option value="tasks">Task completion</option>
        </select>
        <select className="input md:w-48" value={floorId} onChange={(e) => setFloorId(e.target.value)}>
          <option value="">All floors</option>
          {floors.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
        </select>
        <input type="date" className="input md:w-44" value={from} onChange={(e) => setFrom(e.target.value)} />
        <input type="date" className="input md:w-44" value={to} onChange={(e) => setTo(e.target.value)} />
        <button className="btn-primary" onClick={run}>Run report</button>
      </div>
      {summary && (
        <div className="mt-3 flex flex-wrap gap-2">
          {Object.entries(summary).map(([k, v]) => <span key={k} className="badge badge-slate">{k}: {String(v)}</span>)}
        </div>
      )}
      <div className="table-wrap mt-3">
        <table className="hh">
          <thead><tr>{rows.length > 0 ? Object.keys(rows[0]).map((c) => <th key={c}>{c}</th>) : <th>—</th>}</tr></thead>
          <tbody>
            {rows.slice(0, 100).map((r, i) => (
              <tr key={i}>{Object.entries(r).map(([k, v]) => <td key={k}>{k === "status" ? <StatusBadge status={String(v)} /> : String(v ?? "—")}</td>)}</tr>
            ))}
            {rows.length === 0 && !loading && <tr><td className="p-6 text-center text-slate-400">Run a report to see rows.</td></tr>}
            {loading && <tr><td className="p-6 text-center">Loading…</td></tr>}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-[12.5px] text-slate-500">Showing {Math.min(rows.length, 100)} of {rows.length} rows. Scope: {floorId ? floors.find((f) => f.id === floorId)?.name : "all floors"} {from || to ? `· ${from || "…"} → ${to || "…"}` : ""}</p>
    </div>
  );
}
