"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ClipboardList, Megaphone, CalendarCheck, Bell } from "lucide-react";
import { Avatar, StatCard, StatusBadge } from "@/components/ui";
import { useI18n } from "@/lib/i18n";
import { fmtDate } from "@/lib/utils";

type Dash = {
  student: { fullName: string; studentId: string; photoUrl: string | null; roomNumber: string | null; department: string | null };
  cards: { pending: number; submitted: number; done: number; total: number };
  attendance: { total: number; present: number; absent: number; late: number; rate: number };
  notices: { id: string; title: string; body: string; publishAt: string }[];
};

export default function StudentHome() {
  const { t } = useI18n();
  const [d, setD] = useState<Dash | null>(null);
  const [tasks, setTasks] = useState<{ assignee: { id: string; status: string }; task: { title: string; deadline: string | null } | null }[]>([]);
  const [notifs, setNotifs] = useState<{ id: string; title: string; body: string | null; isRead: boolean }[]>([]);

  useEffect(() => {
    fetch("/api/dashboard").then(async (r) => { if (r.ok) setD(await r.json()); });
    fetch("/api/tasks").then(async (r) => { if (r.ok) setTasks(((await r.json()).rows || []).slice(0, 4)); });
    fetch("/api/notifications").then(async (r) => { if (r.ok) setNotifs(((await r.json()).rows || []).slice(0, 5)); });
  }, []);

  if (!d) return <div className="space-y-3"><div className="skeleton h-32" /><div className="grid grid-cols-2 gap-3">{[0,1,2,3].map((i) => <div key={i} className="skeleton h-24" />)}</div></div>;

  return (
    <div className="font-bn">
      <div className="card flex items-center gap-4 p-5">
        <Avatar name={d.student.fullName} url={d.student.photoUrl} size={64} />
        <div className="min-w-0">
          <h1 className="truncate text-[20px] font-bold">{t("welcome")}, {d.student.fullName}</h1>
          <p className="font-mono text-[13px] text-slate-500">{d.student.studentId} · {t("room")} {d.student.roomNumber ?? "—"} · {d.student.department ?? ""}</p>
        </div>
        <Link href="/student/notices" className="btn-ghost ml-auto !min-h-[40px] !p-2.5" aria-label={t("notifications")}><Bell size={18} /></Link>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatCard label={t("total_classes")} value={d.attendance.total} icon={<CalendarCheck size={19} />} tone="bg-blue-50 text-blue-700" />
        <StatCard label={t("present")} value={d.attendance.present} icon={<CalendarCheck size={19} />} tone="bg-green-50 text-green-700" />
        <StatCard label={t("absent")} value={d.attendance.absent} icon={<CalendarCheck size={19} />} tone="bg-red-50 text-red-700" />
        <StatCard label={t("attendance_rate")} value={`${d.attendance.rate}%`} icon={<CalendarCheck size={19} />} tone="bg-teal-50 text-teal-700" />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <section className="card p-5">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-[16px] font-bold"><ClipboardList size={18} /> আমার চলমান কাজ ({d.cards.pending})</h2>
            <Link href="/student/tasks" className="text-[13px] font-bold text-blue-700">{t("view_all")}</Link>
          </div>
          <div className="mt-3 space-y-2">
            {tasks.length === 0 && <p className="rounded-xl bg-slate-50 p-4 text-center text-[14px] text-slate-500">{t("no_tasks")}</p>}
            {tasks.map((x) => (
              <div key={x.assignee.id} className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 p-3">
                <div className="min-w-0"><p className="truncate text-[14px] font-bold">{x.task?.title}</p><p className="text-[12px] text-slate-500">{t("deadline")}: {x.task?.deadline ? fmtDate(x.task.deadline) : "—"}</p></div>
                <StatusBadge status={x.assignee.status} />
              </div>
            ))}
          </div>
          <Link href="/student/tasks" className="btn-primary mt-3 w-full">{t("my_tasks")}</Link>
        </section>

        <div className="space-y-4">
          <section className="card p-5">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-[16px] font-bold"><Megaphone size={18} /> {t("latest_notices")}</h2>
              <Link href="/student/notices" className="text-[13px] font-bold text-blue-700">{t("view_all")}</Link>
            </div>
            <div className="mt-3 space-y-2">
              {d.notices.map((n) => (
                <Link key={n.id} href="/student/notices" className="block rounded-xl bg-slate-50 p-3 hover:bg-slate-100">
                  <p className="text-[14px] font-bold">{n.title}</p>
                  <p className="line-clamp-1 text-[13px] text-slate-500">{n.body}</p>
                </Link>
              ))}
              {d.notices.length === 0 && <p className="text-[13px] text-slate-400">কোনো নোটিশ নেই।</p>}
            </div>
          </section>
          <section className="card p-5">
            <h2 className="text-[16px] font-bold">{t("recent_updates")}</h2>
            <div className="mt-3 space-y-2">
              {notifs.map((n) => (
                <p key={n.id} className={`rounded-xl p-3 text-[13.5px] ${n.isRead ? "bg-slate-50" : "bg-blue-50 font-semibold"}`}>{n.title}</p>
              ))}
              {notifs.length === 0 && <p className="text-[13px] text-slate-400">কোনো আপডেট নেই।</p>}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
