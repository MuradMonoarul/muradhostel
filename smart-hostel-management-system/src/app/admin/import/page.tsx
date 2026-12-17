"use client";

import { useEffect, useState } from "react";
import * as XLSX from "xlsx";
import { Upload, FileSpreadsheet, AlertTriangle, CheckCircle2, Download } from "lucide-react";
import { PageHeader, EmptyState } from "@/components/ui";
import { toCSV } from "@/lib/utils";

type Err = { row: number; studentId: string; message: string };

export default function ImportPage() {
  const [rows, setRows] = useState<Record<string, string>[]>([]);
  const [filename, setFilename] = useState("");
  const [errors, setErrors] = useState<Err[]>([]);
  const [validCount, setValidCount] = useState(0);
  const [floors, setFloors] = useState<{ id: string; name: string; hostelId: string }[]>([]);
  const [hostels, setHostels] = useState<{ id: string; name: string }[]>([]);
  const [floorId, setFloorId] = useState("");
  const [updateExisting, setUpdateExisting] = useState(true);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState("");
  const [history, setHistory] = useState<{ id: string; filename: string; totalRows: number; successRows: number; errorRows: number }[]>([]);

  useEffect(() => {
    fetch("/api/meta").then(async (r) => { if (r.ok) { const j = await r.json(); setFloors(j.floors || []); setHostels(j.hostels || []); if (j.floors?.[0]) setFloorId(j.floors[0].id); } });
    fetch("/api/import").then(async (r) => { if (r.ok) setHistory((await r.json()).rows || []); });
  }, []);

  async function onFile(file: File) {
    setFilename(file.name);
    setResult("");
    const buf = await file.arrayBuffer();
    const wb = XLSX.read(buf, { type: "array" });
    const ws = wb.Sheets[wb.SheetNames[0]];
    const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: "" });
    const norm = json.slice(0, 500).map((r) => {
      const o: Record<string, string> = {};
      for (const [k, v] of Object.entries(r)) o[String(k)] = String(v ?? "");
      return o;
    });
    setRows(norm);
    validate(norm);
  }

  async function validate(preview = rows) {
    if (!preview.length) return;
    setBusy(true);
    const r = await fetch("/api/import", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ rows: preview, filename: filename || "upload", floorId: floorId || null, updateExisting, mode: "validate" }) });
    const j = await r.json();
    setBusy(false);
    if (r.ok) { setErrors(j.errors || []); setValidCount(j.validCount || 0); }
  }

  async function commit() {
    setBusy(true); setResult("");
    const r = await fetch("/api/import", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ rows, filename: filename || "upload", floorId: floorId || null, updateExisting, mode: "commit" }) });
    const j = await r.json();
    setBusy(false);
    if (!r.ok) { setResult(j.error || "Import failed."); return; }
    setResult(`Imported: ${j.created} created, ${j.updated} updated, ${j.errorCount} errors. Student accounts use default password Student@123.`);
    setErrors(j.errors || []);
  }

  function downloadErrors() {
    const csv = toCSV(errors.map((e) => ({ row: e.row, student_id: e.studentId, error: e.message })), ["row", "student_id", "error"]);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = "import-errors.csv";
    a.click();
  }

  function downloadTemplate() {
    const csv = "student id,full name,department,batch,class/section,room,floor,phone,email,photo url,status\nHH-2024-101,Rahim Uddin,CSE,2024-25,A,301,Floor A-3,01XXXXXXXXX,rahim@example.com,,active\n";
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = "hostelhub-template.csv";
    a.click();
  }

  const cols = rows.length ? Object.keys(rows[0]).slice(0, 8) : [];

  return (
    <div>
      <PageHeader
        title="Import students"
        desc="Upload .xlsx or .csv → preview → validate → import. Photos via photo URL column or later upload."
        actions={<button className="btn-ghost" onClick={downloadTemplate}><Download size={16} /> Template</button>}
      />
      <div className="grid gap-4 xl:grid-cols-3">
        <div className="card p-5 xl:col-span-1">
          <label
            className="grid cursor-pointer place-items-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-8 text-center hover:border-blue-400"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => { e.preventDefault(); const f = e.dataTransfer.files?.[0]; if (f) onFile(f); }}
          >
            <Upload size={26} className="text-slate-400" />
            <p className="mt-2 text-[14px] font-bold">Drop .xlsx / .csv here or click to browse</p>
            <p className="text-[12px] text-slate-500">Max ~500 rows per import · columns are auto-mapped</p>
            <input type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) onFile(f); }} />
          </label>
          <div className="mt-4 space-y-3">
            <div><label className="label">Default floor</label>
              <select className="input" value={floorId} onChange={(e) => setFloorId(e.target.value)}>
                <option value="">—</option>
                {floors.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
              </select>
            </div>
            <label className="flex items-center gap-2 text-[13.5px] font-semibold">
              <input type="checkbox" checked={updateExisting} onChange={(e) => setUpdateExisting(e.target.checked)} />
              Update existing records instead of duplicating
            </label>
            {rows.length > 0 && (
              <div className="flex gap-2">
                <button className="btn-ghost flex-1" disabled={busy} onClick={() => validate()}>Re-validate</button>
                <button className="btn-primary flex-1" disabled={busy || validCount === 0} onClick={commit}>{busy ? "Working…" : `Import ${validCount} rows`}</button>
              </div>
            )}
            {result && <p className="rounded-lg bg-green-50 px-3 py-2 text-[13px] font-semibold text-green-800">{result}</p>}
          </div>
          <div className="mt-4">
            <p className="text-[13px] font-bold text-slate-600">Recent imports</p>
            <div className="mt-2 space-y-1.5">
              {history.map((h) => <p key={h.id} className="text-[12.5px] text-slate-500">{h.filename} · {h.successRows} ok · {h.errorRows} errors</p>)}
              {history.length === 0 && <p className="text-[12.5px] text-slate-400">None yet.</p>}
            </div>
          </div>
        </div>

        <div className="xl:col-span-2">
          {rows.length === 0 ? (
            <EmptyState title="No file loaded" desc="Upload a spreadsheet. Required columns: student id, full name. Optional: department, batch, class/section, room, floor, phone, email, photo url, status." />
          ) : (
            <>
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="card flex items-center gap-3 p-4"><FileSpreadsheet className="text-blue-700" /><div><p className="text-xl font-extrabold">{rows.length}</p><p className="text-[12px] text-slate-500">total rows · {filename}</p></div></div>
                <div className="card flex items-center gap-3 p-4"><CheckCircle2 className="text-green-700" /><div><p className="text-xl font-extrabold">{validCount}</p><p className="text-[12px] text-slate-500">valid rows</p></div></div>
                <div className="card flex items-center gap-3 p-4"><AlertTriangle className="text-red-600" /><div><p className="text-xl font-extrabold">{errors.length}</p><p className="text-[12px] text-slate-500">row errors</p></div></div>
              </div>
              {errors.length > 0 && (
                <div className="card mt-3 p-4">
                  <div className="flex items-center justify-between">
                    <p className="font-bold text-red-700">Row-level errors (fix and re-upload)</p>
                    <button className="btn-ghost !min-h-[36px] !py-1 text-[12.5px]" onClick={downloadErrors}><Download size={14} /> Error report</button>
                  </div>
                  <div className="mt-2 max-h-44 overflow-y-auto text-[13px]">
                    {errors.slice(0, 50).map((e, i) => <p key={i} className="border-t border-slate-100 py-1.5">Row {e.row} · <span className="font-mono">{e.studentId || "—"}</span> — {e.message}</p>)}
                  </div>
                </div>
              )}
              <div className="table-wrap mt-3">
                <table className="hh">
                  <thead><tr><th>#</th>{cols.map((c) => <th key={c}>{c}</th>)}</tr></thead>
                  <tbody>
                    {rows.slice(0, 20).map((r, i) => (
                      <tr key={i}><td>{i + 2}</td>{cols.map((c) => <td key={c} className="max-w-[160px] truncate">{r[c]}</td>)}</tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="mt-2 text-[12.5px] text-slate-500">Showing first 20 of {rows.length} rows. Hostels: {hostels.map((h) => h.name).join(", ") || "—"}</p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
