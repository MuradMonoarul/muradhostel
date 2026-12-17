import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import Link from "next/link";
import { Building2, ClipboardList, Megaphone, CalendarCheck, Users, ArrowRight } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await getSessionUser();
  if (user) {
    if (user.role === "super_admin") redirect("/admin");
    if (user.role === "incharge") redirect("/incharge");
    redirect("/student");
  }
  return (
    <main className="min-h-screen">
      <div className="mx-auto max-w-6xl px-5 py-10">
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-blue-700 text-lg font-extrabold text-white">H</span>
            <span className="text-lg font-extrabold">HostelHub</span>
          </div>
          <Link href="/login" className="btn-primary !min-h-[44px]">Sign in <ArrowRight size={16} /></Link>
        </header>

        <section className="mt-12 grid items-center gap-10 lg:grid-cols-2">
          <div>
            <p className="badge badge-blue">Smart Hostel &amp; Floor Management</p>
            <h1 className="mt-4 text-[clamp(2rem,5vw,3.2rem)] font-extrabold leading-[1.08]">
              One floor today.<br />Every hostel tomorrow.
            </h1>
            <p className="mt-4 max-w-lg text-[15px] leading-relaxed text-slate-600">
              HostelHub replaces scattered spreadsheets with a searchable student database,
              role-based dashboards, task verification, notices, and class attendance —
              starting with one floor of ~100 students.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/login" className="btn-primary">Open dashboard</Link>
              <a href="#roles" className="btn-ghost">See how it works</a>
            </div>
            <div className="mt-6 grid grid-cols-3 gap-3 text-center">
              {[
                ["100+", "students / floor"],
                ["3", "roles, strict RBAC"],
                ["5", "core modules"],
              ].map(([v, l]) => (
                <div key={l} className="card p-3">
                  <p className="text-xl font-extrabold text-blue-800">{v}</p>
                  <p className="text-[12px] text-slate-500">{l}</p>
                </div>
              ))}
            </div>
          </div>
          <div className="card overflow-hidden">
            <div className="border-b border-slate-200 bg-slate-50 px-5 py-3 text-[13px] font-bold text-slate-600">Live floor snapshot</div>
            <div className="grid grid-cols-2 gap-3 p-5">
              {[
                { i: <Users size={18} />, t: "Student directory", d: "Search by ID or name, filter by dept / batch / room." },
                { i: <ClipboardList size={18} />, t: "Tasks & verification", d: "Assigned → Submitted → Approved / Rejected." },
                { i: <Megaphone size={18} />, t: "Notices & alerts", d: "Pinned floor notices + in-app notifications." },
                { i: <CalendarCheck size={18} />, t: "Sessions & attendance", d: "Present / Absent / Late with audit trail." },
              ].map((c) => (
                <div key={c.t} className="rounded-xl border border-slate-200 p-4">
                  <div className="grid h-9 w-9 place-items-center rounded-lg bg-blue-50 text-blue-700">{c.i}</div>
                  <p className="mt-2 text-[14px] font-bold">{c.t}</p>
                  <p className="mt-1 text-[12.5px] leading-relaxed text-slate-500">{c.d}</p>
                </div>
              ))}
            </div>
            <div className="flex items-center gap-2 bg-slate-900 px-5 py-3 text-[12.5px] text-slate-200">
              <Building2 size={15} /> Pilot: Sunshine Hostel · Floor A-3 · 100 students
            </div>
          </div>
        </section>

        <section id="roles" className="mt-12 grid gap-4 md:grid-cols-3">
          {[
            { r: "Super Admin", p: "Hostels, floors, in-charges, imports, system reports & audit logs.", c: "bg-blue-700" },
            { r: "Floor In-charge", p: "Own floor only: students, tasks, notices, sessions & attendance.", c: "bg-teal-700" },
            { r: "Student (বাংলা)", p: "নিজের প্রোফাইল, কাজ, নোটিশ ও উপস্থিতি — শুধু নিজের তথ্য।", c: "bg-slate-900" },
          ].map((x) => (
            <div key={x.r} className="card p-5">
              <span className={`badge text-white ${x.c}`}>{x.r}</span>
              <p className="mt-3 text-[14px] leading-relaxed text-slate-600">{x.p}</p>
            </div>
          ))}
        </section>

        <footer className="mt-10 border-t border-slate-200 pt-5 text-[12.5px] text-slate-500">
          HostelHub · Responsive on desktop &amp; phone · Data stays server-side with role checks on every request.
        </footer>
      </div>
    </main>
  );
}
