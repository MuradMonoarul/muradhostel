"use client";

import { useEffect, useState } from "react";
import { CalendarCheck } from "lucide-react";
import { PageHeader, StatCard, StatusBadge } from "@/components/ui";
import { useI18n } from "@/lib/i18n";
import { fmtDate } from "@/lib/utils";

export default function StudentAttendance() {
  const { t } = useI18n();
  const [rows, setRows] = useState<{ status: string; session: { title: string; sessionDate: string; subject: string | null } | null }[]>([]);
  const [sum, setSum] = useState({ total: 0, present: 0, absent: 0, late: 0, rate: 0 });

  useEffect(() => {
    fetch("/api/attendance?mine=1").then(async (r) => { if (r.ok) { const j = await r.json(); setRows(j.rows || []); if (j.summary) setSum(j.summary); } });
  }, []);

  const bnStatus = (s: string) => s === "present" ? t("present") : s === "absent" ? t("absent") : t("late");

  return (
    <div className="font-bn">
      <PageHeader title={t("attendance")} desc={t("attendance_summary")} />
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-5">
        <StatCard label={t("total_classes")} value={sum.total} icon={<CalendarCheck size={18} />} />
        <StatCard label={t("present")} value={sum.present} icon={<CalendarCheck size={18} />} tone="bg-green-50 text-green-700" />
        <StatCard label={t("absent")} value={sum.absent} icon={<CalendarCheck size={18} />} tone="bg-red-50 text-red-700" />
        <StatCard label={t("late")} value={sum.late} icon={<CalendarCheck size={18} />} tone="bg-amber-50 text-amber-700" />
        <div className="col-span-2 xl:col-span-1"><StatCard label={t("attendance_rate")} value={`${sum.rate}%`} icon={<CalendarCheck size={18} />} tone="bg-teal-50 text-teal-700" /></div>
      </div>
      <div className="card mt-4 p-5">
        <h2 className="font-bold">ইতিহাস</h2>
        <div className="mt-3 space-y-2">
          {rows.map((r, i) => (
            <div key={i} className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2.5 text-[13.5px]">
              <span><b>{r.session?.title ?? "—"}</b> <span className="text-slate-500">· {r.session ? fmtDate(r.session.sessionDate) : ""}</span></span>
              <StatusBadge status={bnStatus(r.status)} />
            </div>
          ))}
          {rows.length === 0 && <p className="py-6 text-center text-[13px] text-slate-400">এখনো কোনো উপস্থিতি রেকর্ড নেই।</p>}
        </div>
      </div>
    </div>
  );
}
