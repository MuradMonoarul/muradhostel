"use client";

import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { PageHeader } from "@/components/ui";
import { fmtDateTime } from "@/lib/utils";

type R = { id: string; action: string; entity: string; entityId: string | null; details: unknown; createdAt: string; actor: { name: string; email: string } | null };

export default function AuditPage() {
  const [rows, setRows] = useState<R[]>([]);
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    const r = await fetch(`/api/audit?q=${encodeURIComponent(q)}`);
    if (r.ok) setRows((await r.json()).rows || []);
    setLoading(false);
  }
  useEffect(() => { load(); }, []);
  useEffect(() => { const h = setTimeout(load, 500); return () => clearTimeout(h); });

  return (
    <div>
      <PageHeader title="Audit Logs" desc="Imports, record changes, attendance corrections, task reviews." />
      <div className="card p-4">
        <div className="relative max-w-md">
          <Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input className="input pl-10" placeholder="Search actions, entities…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </div>
      <div className="table-wrap mt-3">
        <table className="hh">
          <thead><tr><th>Time</th><th>Actor</th><th>Action</th><th>Entity</th><th>Details</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="whitespace-nowrap">{fmtDateTime(r.createdAt)}</td>
                <td>{r.actor ? `${r.actor.name} (${r.actor.email})` : "—"}</td>
                <td><span className="badge badge-slate">{r.action}</span></td>
                <td>{r.entity}{r.entityId ? ` · ${r.entityId.slice(0, 8)}` : ""}</td>
                <td className="max-w-[320px] truncate text-slate-500">{JSON.stringify(r.details ?? {})}</td>
              </tr>
            ))}
            {rows.length === 0 && !loading && <tr><td colSpan={5} className="p-6 text-center text-slate-400">No audit entries.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
