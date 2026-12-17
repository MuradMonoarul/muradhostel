"use client";

import { useEffect, useState } from "react";
import { Avatar, PageHeader } from "@/components/ui";
import { useI18n } from "@/lib/i18n";

export default function StudentProfile() {
  const { t } = useI18n();
  const [s, setS] = useState<Record<string, string | null> | null>(null);
  const [form, setForm] = useState({ phone: "", email: "", photoUrl: "" });
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    const d = await fetch("/api/dashboard").then((r) => r.json());
    setS(d.student);
    setForm({ phone: d.student.phone || "", email: d.student.email || "", photoUrl: d.student.photoUrl || "" });
  }
  useEffect(() => { load(); }, []);

  async function save() {
    if (!s) return;
    setBusy(true); setMsg("");
    const r = await fetch("/api/me/student", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
    const j = await r.json();
    setBusy(false);
    setMsg(r.ok ? "সংরক্ষিত হয়েছে।" : j.error || "ব্যর্থ হয়েছে।");
    if (r.ok) load();
  }

  if (!s) return <div className="skeleton h-64" />;

  return (
    <div className="font-bn">
      <PageHeader title={t("profile")} />
      <div className="card flex flex-wrap items-center gap-4 p-5">
        <Avatar name={String(s.fullName)} url={s.photoUrl as string | null} size={72} />
        <div>
          <h1 className="text-[20px] font-bold">{String(s.fullName)}</h1>
          <p className="font-mono text-[13px] text-slate-500">{String(s.studentId)}</p>
          <p className="text-[13px] text-slate-500">{String(s.department ?? "")} · {String(s.batchSession ?? "")} · {t("room")} {String(s.roomNumber ?? "—")}</p>
        </div>
      </div>
      <div className="card mt-3 p-5">
        <h2 className="font-bold">যোগাযোগের তথ্য (আপনি আপডেট করতে পারবেন)</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div><label className="label">ফোন</label><input className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
          <div><label className="label">ইমেইল</label><input className="input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
          <div className="sm:col-span-2"><label className="label">ছবির URL</label><input className="input" value={form.photoUrl} onChange={(e) => setForm({ ...form, photoUrl: e.target.value })} /></div>
        </div>
        <p className="mt-3 rounded-xl bg-amber-50 p-3 text-[13px] text-amber-800">স্টুডেন্ট আইডি, বিভাগ, ব্যাচ, রুম — এগুলো অফিসিয়াল রেকর্ড; পরিবর্তন করতে ইনচার্জের সাথে যোগাযোগ করুন।</p>
        {msg && <p className="mt-2 text-[13px] font-bold">{msg}</p>}
        <button className="btn-primary mt-3" disabled={busy} onClick={save}>{busy ? "…" : "সংরক্ষণ করুন"}</button>
      </div>
    </div>
  );
}
