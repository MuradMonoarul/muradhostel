"use client";

import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { PageHeader, StatusBadge } from "@/components/ui";
import { toCSV } from "@/lib/utils";

export default function InchargeReports() {
  const [type, setType] = useState("attendance");
  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [summary, setSummary] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(false);

  async function run() {
    setLoading(true);
    const r = await fetch(`/api/reports?type=${type}`);
    if (r.ok) { const j = await r.json(); setRows(j.rows || []); setSummary(j.summary || null); }
    setLoading(false);
  }
  useEffect(() => { run(); }, []);

  function exp() {
    if (!rows.length) return;
    const csv = toCSV(rows, Object.keys(rows[0]));
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = `${type}-floor-report.csv`;
    a.click();
  }

  return (
    <div>
      <PageHeader title="Floor Reports" desc="Your floor only." actions={<button className="btn-ghost" onClick={exp}><Download size={16} /> Export CSV</button>} />
      <div className="card flex flex-wrap gap-2 p-4">
        <select className="input md:w-56" value={type} onChange={(e) => setType(e.target.value)}>
          <option value="attendance">Student-wise attendance</option>
          <option value="tasks">Task completion</option>
        </select>
        <button className="btn-primary" onClick={run}>Run report</button>
      </div>
      {summary && <div className="mt-3 flex flex-wrap gap-2">{Object.entries(summary).map(([k, v]) => <span key={k} className="badge badge-slate">{k}: {String(v)}</span>)}</div>}
      <div className="table-wrap mt-3">
        <table className="hh">
          <thead><tr>{rows.length > 0 ? Object.keys(rows[0]).map((c) => <th key={c}>{c}</th>) : <th>—</th>}</tr></thead>
          <tbody>
            {rows.slice(0, 100).map((r, i) => <tr key={i}>{Object.entries(r).map(([k, v]) => <td key={k}>{k === "status" ? <StatusBadge status={String(v)} /> : String(v ?? "—")}</td>)}</tr>)}
            {rows.length === 0 && !loading && <tr><td className="p-6 text-center text-slate-400">No rows.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
