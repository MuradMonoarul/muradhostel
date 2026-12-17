"use client";

import { useEffect, useState } from "react";
import { Plus, Pin } from "lucide-react";
import { EmptyState, PageHeader, PriorityBadge } from "@/components/ui";
import { useI18n } from "@/lib/i18n";
import { fmtDate } from "@/lib/utils";
import { cn } from "@/lib/utils";

type N = {
  id: string; title: string; body: string; priority: string; pinned: boolean;
  publishAt: string; expiryAt: string | null; archived: boolean; floorName: string | null;
  authorName: string | null; audience: string;
};

export function NoticeBoard({ canPublish }: { canPublish: boolean }) {
  const { t } = useI18n();
  const [rows, setRows] = useState<N[]>([]);
  const [loading, setLoading] = useState(true);
  const [show, setShow] = useState(false);
  const [f, setF] = useState({ title: "", body: "", priority: "normal", pinned: false, expiryAt: "", floorId: "", audience: "floor" });
  const [floors, setFloors] = useState<{ id: string; name: string }[]>([]);
  const [msg, setMsg] = useState("");
  const [saving, setSaving] = useState(false);
  const [open, setOpen] = useState<N | null>(null);

  async function load() {
    setLoading(true);
    const r = await fetch("/api/notices");
    if (r.ok) setRows((await r.json()).rows || []);
    setLoading(false);
  }
  useEffect(() => { load(); fetch("/api/meta").then(async (r) => { if (r.ok) setFloors((await r.json()).floors || []); }); }, []);

  async function publish() {
    setMsg("");
    if (!f.title.trim() || !f.body.trim()) { setMsg("Title and body are required."); return; }
    setSaving(true);
    const r = await fetch("/api/notices", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...f, floorId: f.floorId || null, expiryAt: f.expiryAt || null }) });
    const j = await r.json();
    setSaving(false);
    if (!r.ok) { setMsg(j.error || "Failed."); return; }
    setShow(false); setF({ title: "", body: "", priority: "normal", pinned: false, expiryAt: "", floorId: "", audience: "floor" });
    load();
  }

  async function toggle(n: N, patch: Record<string, unknown>) {
    const r = await fetch(`/api/notices/${n.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(patch) });
    if (r.ok) { load(); if (open?.id === n.id) setOpen({ ...open, ...patch } as N); }
  }

  const sorted = [...rows].sort((a, b) => Number(b.pinned) - Number(a.pinned) || +new Date(b.publishAt) - +new Date(a.publishAt));

  return (
    <div>
      <PageHeader
        title={t("notices")}
        desc="Pinned notices stay on top"
        actions={canPublish ? <button className="btn-primary" onClick={() => setShow(true)}><Plus size={16} /> {t("publish_notice")}</button> : undefined}
      />
      {loading ? <div className="space-y-2">{[0,1,2].map((i) => <div key={i} className="skeleton h-28" />)}</div>
      : sorted.length === 0 ? <EmptyState title="No notices yet" desc="Publish the first floor notice." action={canPublish ? <button className="btn-primary" onClick={() => setShow(true)}>Publish notice</button> : undefined} />
      : (
        <div className="grid gap-3">
          {sorted.map((n) => (
            <article key={n.id} className={cn("card cursor-pointer p-4 hover:border-blue-300", n.pinned && "border-amber-300 bg-amber-50/40")} onClick={() => setOpen(n)}>
              <div className="flex items-start justify-between gap-2">
                <h3 className="flex items-center gap-2 text-[15px] font-bold">{n.pinned && <Pin size={15} className="text-amber-600" />}{n.title}</h3>
                <PriorityBadge p={n.priority} />
              </div>
              <p className="mt-1 line-clamp-2 whitespace-pre-wrap text-[13.5px] text-slate-600">{n.body}</p>
              <p className="mt-2 text-[12px] text-slate-500">{n.floorName} · {n.authorName ?? ""} · {fmtDate(n.publishAt)}{n.expiryAt ? ` · expires ${fmtDate(n.expiryAt)}` : ""}</p>
            </article>
          ))}
        </div>
      )}

      {show && (
        <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-slate-900/50 p-4" role="dialog" aria-modal="true">
          <div className="card w-full max-w-xl p-6">
            <h2 className="text-lg font-bold">Publish notice</h2>
            <div className="mt-3 space-y-3">
              <div><label className="label">Title *</label><input className="input" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></div>
              <div><label className="label">Body *</label><textarea className="input min-h-28" value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} /></div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="label">Priority</label>
                  <select className="input" value={f.priority} onChange={(e) => setF({ ...f, priority: e.target.value })}>
                    <option value="low">Low</option><option value="normal">Normal</option><option value="high">High</option><option value="urgent">Urgent</option>
                  </select>
                </div>
                <div><label className="label">Floor</label>
                  <select className="input" value={f.floorId} onChange={(e) => setF({ ...f, floorId: e.target.value })}>
                    <option value="">My floor (default)</option>
                    {floors.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="label">Expiry (optional)</label><input type="date" className="input" value={f.expiryAt} onChange={(e) => setF({ ...f, expiryAt: e.target.value })} /></div>
                <label className="flex items-end gap-2 pb-3 text-[14px] font-bold"><input type="checkbox" checked={f.pinned} onChange={(e) => setF({ ...f, pinned: e.target.checked })} /> Pin to top</label>
              </div>
            </div>
            {msg && <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-[13px] font-semibold text-red-700">{msg}</p>}
            <div className="mt-4 flex justify-end gap-2">
              <button className="btn-ghost" onClick={() => setShow(false)}>Cancel</button>
              <button className="btn-primary" disabled={saving} onClick={publish}>{saving ? "Publishing…" : "Publish"}</button>
            </div>
          </div>
        </div>
      )}

      {open && (
        <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-slate-900/50 p-4" role="dialog" aria-modal="true">
          <div className="card w-full max-w-xl p-6">
            <div className="flex items-start justify-between gap-2">
              <h2 className="text-lg font-bold">{open.title}</h2>
              <PriorityBadge p={open.priority} />
            </div>
            <p className="mt-1 text-[12.5px] text-slate-500">{open.floorName} · {open.authorName} · {fmtDate(open.publishAt)}</p>
            <p className="mt-3 whitespace-pre-wrap text-[14.5px] leading-relaxed">{open.body}</p>
            <div className="mt-4 flex flex-wrap justify-end gap-2">
              {canPublish && (
                <>
                  <button className="btn-ghost" onClick={() => toggle(open, { pinned: !open.pinned })}>{open.pinned ? "Unpin" : "Pin"}</button>
                  <button className="btn-ghost" onClick={() => toggle(open, { archived: true })}>Archive</button>
                </>
              )}
              <button className="btn-primary" onClick={() => setOpen(null)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
