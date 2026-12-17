"use client";

import { useEffect, useState } from "react";
import { Pin } from "lucide-react";
import { EmptyState, PageHeader, PriorityBadge } from "@/components/ui";
import { useI18n } from "@/lib/i18n";
import { fmtDate, cn } from "@/lib/utils";

type N = { id: string; title: string; body: string; priority: string; pinned: boolean; publishAt: string; floorName: string | null };

export default function StudentNotices() {
  const { t } = useI18n();
  const [rows, setRows] = useState<N[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState<N | null>(null);

  useEffect(() => {
    fetch("/api/notices").then(async (r) => { if (r.ok) setRows((await r.json()).rows || []); setLoading(false); });
    fetch("/api/notifications", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ all: true }) }).catch(() => {});
  }, []);

  const sorted = [...rows].sort((a, b) => Number(b.pinned) - Number(a.pinned) || +new Date(b.publishAt) - +new Date(a.publishAt));

  return (
    <div className="font-bn">
      <PageHeader title={t("notices")} desc="ফ্লোরের সব নোটিশ" />
      {loading ? <div className="space-y-2">{[0,1,2].map((i) => <div key={i} className="skeleton h-28" />)}</div>
      : sorted.length === 0 ? <EmptyState title="কোনো নোটিশ নেই" desc="নতুন নোটিশ এলে এখানে দেখা যাবে।" />
      : (
        <div className="grid gap-3">
          {sorted.map((n) => (
            <article key={n.id} onClick={() => setOpen(n)} className={cn("card cursor-pointer p-4", n.pinned && "border-amber-300 bg-amber-50/40")}>
              <div className="flex items-start justify-between gap-2">
                <h3 className="flex items-center gap-2 text-[15px] font-bold">{n.pinned && <Pin size={15} className="text-amber-600" />}{n.title}</h3>
                <PriorityBadge p={n.priority} />
              </div>
              <p className="mt-1 line-clamp-2 text-[13.5px] text-slate-600">{n.body}</p>
              <p className="mt-2 text-[12px] text-slate-500">{fmtDate(n.publishAt)}</p>
            </article>
          ))}
        </div>
      )}
      {open && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-900/50 p-4" role="dialog" aria-modal="true">
          <div className="card w-full max-w-lg p-6">
            <h2 className="text-lg font-bold">{open.title}</h2>
            <p className="mt-1 text-[12.5px] text-slate-500">{fmtDate(open.publishAt)}</p>
            <p className="mt-3 whitespace-pre-wrap text-[14.5px] leading-relaxed">{open.body}</p>
            <button className="btn-primary mt-4 w-full" onClick={() => setOpen(null)}>বন্ধ করুন</button>
          </div>
        </div>
      )}
    </div>
  );
}
