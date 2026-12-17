"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { LanguageProvider, useI18n, type Locale } from "@/lib/i18n";
import { AppShell } from "@/components/ui";

type Me = { id: string; email: string; role: string; name: string; linkedStudentId: string | null };

function Inner({ role, defaultLocale, children }: { role: string; defaultLocale: Locale; children: React.ReactNode }) {
  const [me, setMe] = useState<Me | null>(null);
  const [unread, setUnread] = useState(0);
  const [locale, setLocale] = useState<Locale>(defaultLocale);
  const router = useRouter();

  useEffect(() => {
    const saved = window.localStorage.getItem("hh-locale");
    if (saved === "en" || saved === "bn") setLocale(saved);
    else setLocale(defaultLocale);
  }, [defaultLocale]);

  useEffect(() => {
    fetch("/api/auth/me").then(async (r) => {
      if (!r.ok) { router.push("/login"); return; }
      const j = await r.json();
      if (!j.user || j.user.role !== role) {
        if (!j.user) router.push("/login");
        else if (j.user.role === "super_admin") router.push("/admin");
        else if (j.user.role === "incharge") router.push("/incharge");
        else router.push("/student");
        return;
      }
      setMe(j.user);
    }).catch(() => router.push("/login"));
    const loadNotif = () => {
      fetch("/api/notifications").then(async (r) => {
        if (r.ok) { const j = await r.json(); setUnread(j.unread || 0); }
      }).catch(() => {});
    };
    loadNotif();
    const t = setInterval(loadNotif, 30000);
    return () => clearInterval(t);
  }, [router, role]);

  if (!me) {
    return (
      <div className="mx-auto max-w-7xl space-y-3 px-4 py-8">
        <div className="skeleton h-16 w-full" />
        <div className="grid gap-3 md:grid-cols-4">{[0,1,2,3].map((i) => <div key={i} className="skeleton h-28" />)}</div>
        <div className="skeleton h-64 w-full" />
      </div>
    );
  }

  return (
    <LanguageProvider defaultLocale={locale}>
      <ShellBody me={me} unread={unread} locale={locale} setLocale={setLocale}>{children}</ShellBody>
    </LanguageProvider>
  );
}

function ShellBody({ me, unread, locale, setLocale, children }: { me: Me; unread: number; locale: Locale; setLocale: (l: Locale) => void; children: React.ReactNode }) {
  const { setLocale: setCtx, locale: ctxLocale } = useI18n();
  useEffect(() => { setCtx(locale); }, [locale, setCtx]);
  useEffect(() => { document.documentElement.lang = ctxLocale === "bn" ? "bn" : "en"; }, [ctxLocale]);
  return (
    <AppShell role={me.role} name={me.name} sub={me.role === "student" ? (me.linkedStudentId ?? "") : me.email} unread={unread} locale={ctxLocale} onLocale={(l) => { setLocale(l); setCtx(l); try { window.localStorage.setItem("hh-locale", l); } catch {} }}>
      {children}
    </AppShell>
  );
}

export function RoleShell({ role, defaultLocale, children }: { role: string; defaultLocale: Locale; children: React.ReactNode }) {
  return <Inner role={role} defaultLocale={defaultLocale}>{children}</Inner>;
}

export function useMe() {
  const [me, setMe] = useState<Me | null>(null);
  useEffect(() => {
    fetch("/api/auth/me").then(async (r) => { if (r.ok) { const j = await r.json(); setMe(j.user); } }).catch(() => {});
  }, []);
  return me;
}
