"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard, Users, ClipboardList, Megaphone, CalendarCheck,
  BarChart3, ScrollText, Building2, Upload, Bell, LogOut, Menu, X,
  Home, User as UserIcon, Search,
} from "lucide-react";
import { cn, initials } from "@/lib/utils";
import { useI18n, type Locale } from "@/lib/i18n";

export function StatusBadge({ status }: { status: string }) {
  const s = status.toLowerCase();
  const cls =
    s === "approved" || s === "present" || s === "active" || s === "completed"
      ? "badge-green"
      : s === "rejected" || s === "absent" || s === "inactive" || s === "cancelled"
        ? "badge-red"
        : s === "submitted" || s === "late" || s === "pending" || s === "scheduled"
          ? "badge-amber"
          : s === "assigned" || s === "normal" || s === "floor"
            ? "badge-blue"
            : s === "high" || s === "urgent" || s === "pinned"
              ? "badge-red"
              : "badge-slate";
  return <span className={cn("badge", cls)}><span aria-hidden>●</span> {status}</span>;
}

export function PriorityBadge({ p }: { p: string }) {
  const cls =
    p === "urgent" ? "badge-red" : p === "high" ? "badge-amber" : p === "medium" || p === "normal" ? "badge-blue" : "badge-slate";
  return <span className={cn("badge", cls)}>{p}</span>;
}

export function StatCard({ label, value, sub, icon, tone }: { label: string; value: string | number; sub?: string; icon?: React.ReactNode; tone?: string }) {
  return (
    <div className="card p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[12px] font-bold uppercase tracking-wide text-slate-500">{label}</p>
          <p className="mt-1 text-3xl font-extrabold text-slate-900">{value}</p>
          {sub && <p className="mt-1 text-[13px] text-slate-500">{sub}</p>}
        </div>
        <div className={cn("grid h-11 w-11 place-items-center rounded-xl", tone ?? "bg-blue-50 text-blue-700")}>{icon}</div>
      </div>
    </div>
  );
}

export function PageHeader({ title, desc, actions }: { title: string; desc?: string; actions?: React.ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="text-[26px] font-bold leading-tight text-slate-900">{title}</h1>
        {desc && <p className="mt-1 max-w-2xl text-[14px] text-slate-500">{desc}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function EmptyState({ title, desc, action }: { title: string; desc?: string; action?: React.ReactNode }) {
  return (
    <div className="card grid place-items-center p-10 text-center">
      <div className="grid h-12 w-12 place-items-center rounded-full bg-slate-100 text-slate-400"><Search size={22} /></div>
      <h3 className="mt-3 text-[16px] font-bold text-slate-800">{title}</h3>
      {desc && <p className="mt-1 max-w-md text-[13.5px] text-slate-500">{desc}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Avatar({ name, url, size = 40 }: { name: string; url?: string | null; size?: number }) {
  if (url) {
    return <img src={url} alt={`${name} photo`} width={size} height={size} className="rounded-full object-cover" style={{ width: size, height: size }} />;
  }
  return (
    <div className="grid place-items-center rounded-full bg-blue-100 font-bold text-blue-800" style={{ width: size, height: size, fontSize: size * 0.35 }} aria-label={name}>
      {initials(name || "?")}
    </div>
  );
}

export type NavItem = { href: string; label: string; icon: React.ReactNode };

export function navFor(role: string, t: (k: string) => string): NavItem[] {
  if (role === "super_admin")
    return [
      { href: "/admin", label: t("dashboard"), icon: <LayoutDashboard size={18} /> },
      { href: "/admin/students", label: t("students"), icon: <Users size={18} /> },
      { href: "/admin/import", label: t("import"), icon: <Upload size={18} /> },
      { href: "/admin/manage", label: t("manage"), icon: <Building2 size={18} /> },
      { href: "/admin/users", label: t("users"), icon: <UserIcon size={18} /> },
      { href: "/admin/tasks", label: t("tasks"), icon: <ClipboardList size={18} /> },
      { href: "/admin/notices", label: t("notices"), icon: <Megaphone size={18} /> },
      { href: "/admin/attendance", label: t("attendance"), icon: <CalendarCheck size={18} /> },
      { href: "/admin/reports", label: t("reports"), icon: <BarChart3 size={18} /> },
      { href: "/admin/audit", label: t("audit"), icon: <ScrollText size={18} /> },
    ];
  if (role === "incharge")
    return [
      { href: "/incharge", label: t("dashboard"), icon: <LayoutDashboard size={18} /> },
      { href: "/incharge/students", label: t("students"), icon: <Users size={18} /> },
      { href: "/incharge/tasks", label: t("tasks"), icon: <ClipboardList size={18} /> },
      { href: "/incharge/notices", label: t("notices"), icon: <Megaphone size={18} /> },
      { href: "/incharge/attendance", label: t("attendance"), icon: <CalendarCheck size={18} /> },
      { href: "/incharge/reports", label: t("reports"), icon: <BarChart3 size={18} /> },
    ];
  return [
    { href: "/student", label: t("home"), icon: <Home size={18} /> },
    { href: "/student/tasks", label: t("tasks"), icon: <ClipboardList size={18} /> },
    { href: "/student/notices", label: t("notices"), icon: <Megaphone size={18} /> },
    { href: "/student/attendance", label: t("attendance"), icon: <CalendarCheck size={18} /> },
    { href: "/student/profile", label: t("profile"), icon: <UserIcon size={18} /> },
  ];
}

export function AppShell({
  role, name, sub, children, unread = 0, locale, onLocale,
}: {
  role: string; name: string; sub?: string; children: React.ReactNode; unread?: number; locale: Locale; onLocale: (l: Locale) => void;
}) {
  const pathname = usePathname();
  const { t } = useI18n();
  const [open, setOpen] = React.useState(false);
  const items = navFor(role, t);
  const notifHref = role === "student" ? "/student/notices" : role === "incharge" ? "/incharge" : "/admin";
  return (
    <div className="min-h-screen">
      {/* Topbar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4">
          <button className="btn-ghost !min-h-[40px] !p-2 lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu"><Menu size={20} /></button>
          <Link href={role === "super_admin" ? "/admin" : role === "incharge" ? "/incharge" : "/student"} className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-blue-700 font-extrabold text-white">H</span>
            <span className="leading-tight">
              <span className="block text-[15px] font-extrabold text-slate-900">HostelHub</span>
              <span className="block text-[11px] font-semibold text-slate-500">{role === "super_admin" ? "Super Admin" : role === "incharge" ? "Floor In-charge" : "Student"}{sub ? ` · ${sub}` : ""}</span>
            </span>
          </Link>
          <div className="ml-auto flex items-center gap-2">
            <div className="hidden items-center rounded-full border border-slate-200 p-0.5 text-[12px] font-bold sm:flex" role="group" aria-label="Language">
              {(["en", "bn"] as Locale[]).map((l) => (
                <button key={l} onClick={() => onLocale(l)} className={cn("rounded-full px-3 py-1.5", locale === l ? "bg-slate-900 text-white" : "text-slate-500")}>
                  {l === "en" ? "EN" : "বাং"}
                </button>
              ))}
            </div>
            <Link href={notifHref} className="relative grid h-10 w-10 place-items-center rounded-full border border-slate-200 bg-white" aria-label={t("notifications")}>
              <Bell size={18} />
              {unread > 0 && <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-red-600 px-1 text-[11px] font-bold text-white">{unread > 9 ? "9+" : unread}</span>}
            </Link>
            <div className="hidden items-center gap-2 sm:flex">
              <Avatar name={name} size={36} />
              <span className="max-w-[140px] truncate text-[13px] font-bold text-slate-800">{name}</span>
            </div>
            <form action="/api/auth/logout" method="post">
              <button className="grid h-10 w-10 place-items-center rounded-full border border-slate-200 bg-white text-slate-500 hover:text-red-600" title={t("logout")} aria-label={t("logout")}><LogOut size={17} /></button>
            </form>
          </div>
        </div>
      </header>

      <div className="mx-auto flex max-w-7xl gap-6 px-4 py-6">
        {/* Desktop sidebar */}
        <aside className="hidden w-60 shrink-0 lg:block">
          <nav className="card sticky top-24 space-y-1 p-3" aria-label="Primary">
            {items.map((it) => (
              <Link key={it.href} href={it.href} className={cn("sidebar-link", pathname === it.href && "active")}>
                {it.icon}<span>{it.label}</span>
              </Link>
            ))}
            <div className="flex items-center rounded-full border border-slate-200 p-0.5 text-[12px] font-bold sm:hidden">
              {(["en", "bn"] as Locale[]).map((l) => (
                <button key={l} onClick={() => onLocale(l)} className={cn("flex-1 rounded-full px-3 py-1.5", locale === l ? "bg-slate-900 text-white" : "text-slate-500")}>{l === "en" ? "English" : "বাংলা"}</button>
              ))}
            </div>
          </nav>
        </aside>
        <main className="min-w-0 flex-1 pb-24 lg:pb-10">{children}</main>
      </div>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-slate-900/50" onClick={() => setOpen(false)} />
          <div className="absolute left-0 top-0 h-full w-72 bg-white p-4 shadow-xl">
            <div className="mb-3 flex items-center justify-between">
              <span className="font-extrabold">HostelHub</span>
              <button className="btn-ghost !min-h-[40px] !p-2" onClick={() => setOpen(false)} aria-label="Close menu"><X size={18} /></button>
            </div>
            <nav className="space-y-1">
              {items.map((it) => (
                <Link key={it.href} href={it.href} onClick={() => setOpen(false)} className={cn("sidebar-link", pathname === it.href && "active")}>
                  {it.icon}<span>{it.label}</span>
                </Link>
              ))}
            </nav>
          </div>
        </div>
      )}

      {/* Student bottom nav */}
      {role === "student" && (
        <nav className="fixed bottom-0 left-0 right-0 z-30 border-t border-slate-200 bg-white px-2 pb-[env(safe-area-inset-bottom)] pt-1 lg:hidden" aria-label="Mobile">
          <div className="grid grid-cols-5">
            {items.map((it) => (
              <Link key={it.href} href={it.href} className={cn("flex flex-col items-center gap-0.5 rounded-lg py-2 text-[11px] font-bold", pathname === it.href ? "text-blue-700" : "text-slate-500")}>
                {it.icon}<span className="truncate">{it.label}</span>
              </Link>
            ))}
          </div>
        </nav>
      )}
    </div>
  );
}
