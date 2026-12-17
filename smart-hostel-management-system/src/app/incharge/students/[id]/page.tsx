"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Avatar, StatusBadge } from "@/components/ui";
import { fmtDate, fmtDateTime } from "@/lib/utils";

export default function InchargeStudentProfile({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [d, setD] = useState<{
    student: { fullName: string; studentId: string; photoUrl: string | null; status: string; floorName: string | null; department: string | null; batchSession: string | null; roomNumber: string | null; phone: string | null };
    tasks: { assignee: { status: string; assignedAt: string }; task: { title: string; deadline: string | null } | null }[];
    attendance: { summary: { total: number; present: number; absent: number; late: number; rate: number }; history: { r: { status: string; markedAt: string }; sess: { title: string; sessionDate: string } | null }[] };
  } | null>(null);

  useEffect(() => { fetch(`/api/students/${id}`).then(async (r) => { if (r.ok) setD(await r.json()); }); }, [id]);
  if (!d) return <div className="space-y-3"><div className="skeleton h-40" /><div className="skeleton h-64" /></div>;
  const s = d.student;
  return (
    <div>
      <Link href="/incharge/students" className="mb-3 inline-flex items-center gap-1 text-[13px] font-bold text-blue-700"><ArrowLeft size={15} /> Students</Link>
      <div className="card p-5">
        <div className="flex flex-wrap items-center gap-4">
          <Avatar name={s.fullName} url={s.photoUrl} size={68} />
          <div className="flex-1">
            <h1 className="text-[22px] font-extrabold">{s.fullName}</h1>
            <p className="font-mono text-slate-500">{s.studentId} · Room {s.roomNumber ?? "—"} · {s.floorName ?? ""}</p>
            <p className="text-[13px] text-slate-500">{s.department ?? "—"} · {s.batchSession ?? "—"} · {s.phone ?? ""}</p>
          </div>
          <StatusBadge status={s.status} />
        </div>
        <div className="mt-4 grid grid-cols-5 gap-2 text-center">
          {[["Total", d.attendance.summary.total], ["P", d.attendance.summary.present], ["A", d.attendance.summary.absent], ["L", d.attendance.summary.late], ["%", d.attendance.summary.rate]].map(([l, v]) => (
            <div key={l as string} className="rounded-xl bg-slate-50 p-2.5"><p className="text-lg font-extrabold">{v as number}</p><p className="text-[11px] font-bold text-slate-500">{l as string}</p></div>
          ))}
        </div>
      </div>
      <div className="mt-3 grid gap-3 xl:grid-cols-2">
        <div className="card p-5">
          <h2 className="font-bold">Task history</h2>
          <div className="mt-2 space-y-2">
            {d.tasks.map((x, i) => <div key={i} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-[13.5px]"><span><b>{x.task?.title}</b> <span className="text-slate-500">· {fmtDate(x.assignee.assignedAt)}</span></span><StatusBadge status={x.assignee.status} /></div>)}
            {d.tasks.length === 0 && <p className="text-[13px] text-slate-400">No tasks.</p>}
          </div>
        </div>
        <div className="card p-5">
          <h2 className="font-bold">Attendance history</h2>
          <div className="mt-2 space-y-2">
            {d.attendance.history.slice(0, 12).map((h, i) => <div key={i} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-[13.5px]"><span>{h.sess?.title} · {h.sess ? fmtDate(h.sess.sessionDate) : ""}</span><StatusBadge status={h.r.status} /></div>)}
            {d.attendance.history.length === 0 && <p className="text-[13px] text-slate-400">No records.</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
