"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Users, UserCheck, UserX, ClipboardList, Search, Plus, CalendarCheck, Megaphone } from "lucide-react";
import { StatCard, PageHeader, StatusBadge } from "@/components/ui";
import { useI18n } from "@/lib/i18n";

export default function InchargeDashboard() {
  const { t } = useI18n();
  const [d, setD] = useState<{ cards: { totalStudents: number; presentToday: number; absentToday: number; awaitingReview: number; pendingTasks: number } } | null>(null);
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<{ id: string; studentId: string; fullName: string; roomNumber: string | null }[]>([]);
  const [reviews, setReviews] = useState<{ assignee: { id: string; status: string }; task: { title: string } | null; student: { fullName: string; studentId: string } | null }[]>([]);
  const [notices, setNotices] = useState<{ id: string; title: string; body: string; pinned: boolean }[]>([]);

  useEffect(() => {
    fetch("/api/dashboard").then(async (r) => { if (r.ok) setD(await r.json()); });
    fetch("/api/tasks?review=1").then(async (r) => { if (r.ok) setReviews(((await r.json()).rows || []).slice(0, 5)); });
    fetch("/api/notices").then(async (r) => { if (r.ok) setNotices(((await r.json()).rows || []).slice(0, 4)); });
  }, []);

  useEffect(() => {
    if (!q.trim()) { setHits([]); return; }
    const h = setTimeout(async () => {
      const r = await fetch(`/api/students?q=${encodeURIComponent(q)}&pageSize=6`);
      if (r.ok) setHits((await r.json()).rows || []);
    }, 300);
    return () => clearTimeout(h);
  }, [q]);

  if (!d) return <div className="space-y-3"><div className="skeleton h-10 w-64" /><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{[0,1,2,3].map((i) => <div key={i} className="skeleton h-28" />)}</div></div>;
  const c = d.cards;

  return (
    <div>
      <PageHeader
        title="Dashboard"
        desc="Your assigned floor at a glance."
        actions={
          <>
            <Link href="/incharge/tasks" className="btn-ghost"><Plus size={16} /> {t("assign_task")}</Link>
            <Link href="/incharge/attendance" className="btn-primary"><CalendarCheck size={16} /> {t("take_attendance")}</Link>
          </>
        }
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label={t("total_students")} value={c.totalStudents} icon={<Users size={20} />} tone="bg-blue-50 text-blue-700" />
        <StatCard label={t("present_today")} value={c.presentToday} icon={<UserCheck size={20} />} tone="bg-green-50 text-green-700" />
        <StatCard label={t("absent_today")} value={c.absentToday} icon={<UserX size={20} />} tone="bg-red-50 text-red-700" />
        <StatCard label={t("pending_reviews")} value={c.awaitingReview} sub={`${c.pendingTasks} open tasks`} icon={<ClipboardList size={20} />} tone="bg-amber-50 text-amber-700" />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <div className="card p-5">
          <h2 className="text-[16px] font-bold">{t("quick_search")}</h2>
          <div className="relative mt-2">
            <Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input className="input pl-10" placeholder={t("search_ph")} value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <div className="mt-2 space-y-1.5">
            {hits.map((h) => (
              <Link key={h.id} href={`/incharge/students/${h.id}`} className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-[13.5px] hover:border-blue-300">
                <span className="font-bold">{h.fullName}</span><span className="font-mono text-slate-500">{h.studentId} · {h.roomNumber ?? "—"}</span>
              </Link>
            ))}
            {q && hits.length === 0 && <p className="text-[13px] text-slate-400">No matches.</p>}
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2">
            <Link href="/incharge/tasks" className="btn-ghost justify-center !px-2 text-[13px]"><Plus size={15} /> Task</Link>
            <Link href="/incharge/attendance" className="btn-ghost justify-center !px-2 text-[13px]"><CalendarCheck size={15} /> Attendance</Link>
            <Link href="/incharge/notices" className="btn-ghost justify-center !px-2 text-[13px]"><Megaphone size={15} /> Notice</Link>
          </div>
        </div>
        <div className="card p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-[16px] font-bold">Tasks awaiting review</h2>
            <Link href="/incharge/tasks" className="text-[13px] font-bold text-blue-700">{t("view_all")}</Link>
          </div>
          <div className="mt-3 space-y-2">
            {reviews.length === 0 && <p className="text-[13px] text-slate-400">Nothing waiting. All caught up.</p>}
            {reviews.map((r) => (
              <div key={r.assignee.id} className="flex items-center justify-between rounded-lg bg-amber-50 px-3 py-2 text-[13.5px]">
                <span><b>{r.task?.title}</b> <span className="text-slate-500">· {r.student?.fullName} ({r.student?.studentId})</span></span>
                <StatusBadge status={r.assignee.status} />
              </div>
            ))}
          </div>
          <h2 className="mt-5 text-[16px] font-bold">Recent notices</h2>
          <div className="mt-2 space-y-2">
            {notices.map((n) => <p key={n.id} className="truncate rounded-lg bg-slate-50 px-3 py-2 text-[13.5px]"><b>{n.title}</b> <span className="text-slate-500">— {n.body.slice(0, 60)}</span></p>)}
            {notices.length === 0 && <p className="text-[13px] text-slate-400">No notices yet.</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
