"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Users, Building2, UserCheck, ClipboardList, Plus, Upload, Megaphone, CalendarCheck } from "lucide-react";
import { StatCard, PageHeader, StatusBadge } from "@/components/ui";
import { useI18n } from "@/lib/i18n";
import { fmtDateTime } from "@/lib/utils";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";

const COLORS = ["#1D4ED8", "#0F766E", "#D97706", "#0284C7", "#7C3AED", "#DC2626"];

export default function AdminDashboard() {
  const { t } = useI18n();
  const [d, setD] = useState<Record<string, unknown> | null>(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    fetch("/api/dashboard").then(async (r) => {
      if (!r.ok) { setErr("Failed to load dashboard."); return; }
      setD(await r.json());
    }).catch(() => setErr("Network error."));
  }, []);

  if (err) return <div className="card p-8 text-center text-red-700">{err}</div>;
  if (!d) return (
    <div className="space-y-4">
      <div className="skeleton h-10 w-64" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{[0,1,2,3].map((i) => <div key={i} className="skeleton h-28" />)}</div>
      <div className="skeleton h-72" />
    </div>
  );

  const cards = d.cards as { totalStudents: number; totalFloors: number; activeIncharges: number; pendingReviews: number };
  const att = d.attendance as { present: number; absent: number; late: number; total: number };
  const dist = (d.distribution as { name: string; value: number }[]) || [];
  const audits = (d.recentAudit as { id: string; action: string; entity: string; createdAt: string }[]) || [];
  const imps = (d.recentImports as { id: string; filename: string; successRows: number; errorRows: number; createdAt: string }[]) || [];

  return (
    <div>
      <PageHeader
        title="Overview"
        desc="System-wide students, floors, tasks and attendance."
        actions={
          <>
            <Link href="/admin/students" className="btn-ghost"><Plus size={16} /> {t("add_student")}</Link>
            <Link href="/admin/import" className="btn-primary"><Upload size={16} /> {t("import_sheet")}</Link>
          </>
        }
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label={t("total_students")} value={cards.totalStudents} icon={<Users size={20} />} tone="bg-blue-50 text-blue-700" />
        <StatCard label={t("total_floors")} value={cards.totalFloors} icon={<Building2 size={20} />} tone="bg-teal-50 text-teal-700" />
        <StatCard label={t("active_incharges")} value={cards.activeIncharges} icon={<UserCheck size={20} />} tone="bg-violet-50 text-violet-700" />
        <StatCard label={t("pending_reviews")} value={cards.pendingReviews} sub="awaiting in-charge review" icon={<ClipboardList size={20} />} tone="bg-amber-50 text-amber-700" />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <div className="card p-5">
          <h2 className="text-[16px] font-bold">Students by floor</h2>
          <p className="text-[13px] text-slate-500">Distribution across hostels &amp; floors</p>
          <div className="mt-3 h-64">
            {dist.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dist}>
                  <XAxis dataKey="name" fontSize={12} />
                  <YAxis fontSize={12} allowDecimals={false} />
                  <Tooltip />
                  <Bar dataKey="value" fill="#1D4ED8" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : <p className="py-16 text-center text-[13px] text-slate-400">No student data yet — import a spreadsheet to begin.</p>}
          </div>
        </div>
        <div className="card p-5">
          <h2 className="text-[16px] font-bold">Attendance overview</h2>
          <p className="text-[13px] text-slate-500">{att.total} records in scope</p>
          <div className="mt-3 h-64">
            {att.total ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={[{ name: "Present", value: att.present }, { name: "Absent", value: att.absent }, { name: "Late", value: att.late }]} dataKey="value" nameKey="name" outerRadius={90} label>
                    {[0, 1, 2].map((i) => <Cell key={i} fill={COLORS[i]} />)}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            ) : <p className="py-16 text-center text-[13px] text-slate-400">No attendance recorded yet.</p>}
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            <StatusBadge status={`Present ${att.present}`} />
            <StatusBadge status={`Absent ${att.absent}`} />
            <StatusBadge status={`Late ${att.late}`} />
          </div>
        </div>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <div className="card p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-[16px] font-bold">Recent imports</h2>
            <Link href="/admin/import" className="text-[13px] font-bold text-blue-700">{t("view_all")}</Link>
          </div>
          <div className="mt-3 space-y-2">
            {imps.length === 0 && <p className="text-[13px] text-slate-400">No imports yet.</p>}
            {imps.map((m) => (
              <div key={m.id} className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-[13px]">
                <span className="truncate font-semibold">{m.filename}</span>
                <span className="text-slate-500">{m.successRows} ok · {m.errorRows} errors · {fmtDateTime(m.createdAt)}</span>
              </div>
            ))}
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <Link href="/admin/attendance" className="btn-ghost justify-center"><CalendarCheck size={16} /> Attendance</Link>
            <Link href="/admin/notices" className="btn-ghost justify-center"><Megaphone size={16} /> Notices</Link>
          </div>
        </div>
        <div className="card p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-[16px] font-bold">{t("recent_activity")}</h2>
            <Link href="/admin/audit" className="text-[13px] font-bold text-blue-700">{t("view_all")}</Link>
          </div>
          <div className="mt-3 space-y-2">
            {audits.length === 0 && <p className="text-[13px] text-slate-400">No activity yet.</p>}
            {audits.slice(0, 6).map((a) => (
              <div key={a.id} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-[13px]">
                <span><b>{a.action}</b> <span className="text-slate-500">· {a.entity}</span></span>
                <span className="text-slate-400">{fmtDateTime(a.createdAt)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
