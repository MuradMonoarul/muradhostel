"use client";

import { useEffect, useState } from "react";
import { Send } from "lucide-react";
import { EmptyState, PageHeader, StatusBadge, PriorityBadge } from "@/components/ui";
import { useI18n } from "@/lib/i18n";
import { fmtDate } from "@/lib/utils";

type Row = {
  assignee: { id: string; status: string; assignedAt: string };
  task: { id: string; title: string; description: string | null; priority: string; deadline: string | null } | null;
};

export default function StudentTasks() {
  const { t } = useI18n();
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [submit, setSubmit] = useState<{ id: string; note: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [detail, setDetail] = useState<(Row & { submissions?: { note: string | null; reviewNote: string | null }[] }) | null>(null);

  async function load() {
    setLoading(true);
    const r = await fetch("/api/tasks");
    if (r.ok) setRows((await r.json()).rows || []);
    setLoading(false);
  }
  useEffect(() => { load(); }, []);

  async function doSubmit() {
    if (!submit) return;
    setBusy(true);
    const r = await fetch(`/api/tasks/${submit.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "submit", note: submit.note }) });
    setBusy(false);
    if (!r.ok) { const j = await r.json(); alert(j.error || "Failed"); return; }
    setSubmit(null); load();
  }

  const pending = rows.filter((r) => ["assigned", "rejected"].includes(r.assignee.status));
  const rest = rows.filter((r) => !["assigned", "rejected"].includes(r.assignee.status));

  return (
    <div className="font-bn">
      <PageHeader title={t("my_tasks")} desc={`চলমান ${pending.length} · মোট ${rows.length}`} />
      {loading ? <div className="space-y-2">{[0,1,2].map((i) => <div key={i} className="skeleton h-28" />)}</div>
      : rows.length === 0 ? <EmptyState title={t("no_tasks")} desc="নতুন কাজ এলে এখানে দেখা যাবে।" />
      : (
        <div className="grid gap-3">
          {[...pending, ...rest].map((r) => (
            <div key={r.assignee.id} className="card p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] font-bold">{r.task?.title}</p>
                  <p className="mt-1 line-clamp-2 whitespace-pre-wrap text-[13.5px] text-slate-600">{r.task?.description || ""}</p>
                  <p className="mt-1.5 text-[12.5px] text-slate-500">{t("deadline")}: {r.task?.deadline ? fmtDate(r.task.deadline) : "—"}</p>
                </div>
                <div className="flex flex-col items-end gap-1.5">
                  {r.task && <PriorityBadge p={r.task.priority} />}
                  <StatusBadge status={r.assignee.status} />
                </div>
              </div>
              {["assigned", "rejected"].includes(r.assignee.status) && (
                <button className="btn-primary mt-3 w-full sm:w-auto" onClick={() => setSubmit({ id: r.assignee.id, note: "" })}>
                  <Send size={15} /> {t("mark_completed")}
                </button>
              )}
              {r.assignee.status === "rejected" && <p className="mt-2 rounded-lg bg-red-50 p-2.5 text-[13px] text-red-700">ইনচার্জ বাতিল করেছেন — কারণ দেখে আবার জমা দিন।</p>}
              {r.assignee.status === "approved" && <p className="mt-2 rounded-lg bg-green-50 p-2.5 text-[13px] text-green-800">অনুমোদিত হয়েছে। ধন্যবাদ!</p>}
            </div>
          ))}
        </div>
      )}

      {submit && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-900/50 p-4" role="dialog" aria-modal="true">
          <div className="card w-full max-w-md p-6">
            <h2 className="text-lg font-bold">কাজ জমা দিন</h2>
            <p className="text-[13px] text-slate-500">কী করেছেন সংক্ষেপে লিখুন। ইনচার্জ যাচাই করে অনুমোদন দেবেন।</p>
            <textarea className="input mt-3 min-h-28" value={submit.note} onChange={(e) => setSubmit({ ...submit, note: e.target.value })} placeholder="যেমন: রুম ৩০১ পরিষ্কার সম্পন্ন…" />
            <div className="mt-4 flex justify-end gap-2">
              <button className="btn-ghost" onClick={() => setSubmit(null)}>{t("cancel")}</button>
              <button className="btn-primary" disabled={busy} onClick={doSubmit}>{busy ? "জমা হচ্ছে…" : t("submit")}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
