"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, LogIn } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    if (!identifier.trim() || !password) {
      setErr("Enter your email/Student ID and password.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier, password }),
      });
      const j = await res.json();
      if (!res.ok) {
        setErr(j.error || "Login failed.");
        return;
      }
      router.push(j.redirect || "/");
      router.refresh();
    } catch {
      setErr("Network error. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="grid min-h-screen place-items-center bg-slate-100 px-4 py-10">
      <div className="w-full max-w-md">
        <div className="card p-7 shadow-[0_20px_50px_rgba(15,23,42,0.10)]">
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-blue-700 text-lg font-extrabold text-white">H</span>
            <div>
              <h1 className="text-xl font-extrabold">HostelHub</h1>
              <p className="text-[13px] text-slate-500">Access your hostel dashboard</p>
            </div>
          </div>
          <h2 className="mt-6 text-[22px] font-bold">Sign in</h2>
          <p className="mt-0.5 text-[13px] text-slate-500">Students can sign in with their Student ID.</p>
          <form onSubmit={submit} className="mt-5 space-y-4">
            <div>
              <label className="label" htmlFor="identifier">Email or Student ID</label>
              <input
                id="identifier" className="input" autoComplete="username" placeholder="e.g. admin@hostelhub.local or HH-2024-001"
                value={identifier} onChange={(e) => setIdentifier(e.target.value)}
              />
            </div>
            <div>
              <label className="label" htmlFor="password">Password</label>
              <div className="relative">
                <input
                  id="password" className="input pr-12" type={show ? "text" : "password"} autoComplete="current-password"
                  value={password} onChange={(e) => setPassword(e.target.value)}
                />
                <button type="button" onClick={() => setShow(!show)} className="absolute right-2 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-lg text-slate-500" aria-label={show ? "Hide password" : "Show password"}>
                  {show ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>
            {err && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2.5 text-[13px] font-semibold text-red-700">{err}</p>}
            <button className="btn-primary w-full" disabled={busy}>
              <LogIn size={17} /> {busy ? "Signing in…" : "Sign in"}
            </button>
          </form>
          <div className="mt-5 rounded-xl bg-slate-50 p-4 text-[12.5px] leading-relaxed text-slate-600">
            <p className="font-bold text-slate-700">Demo accounts</p>
            <p className="mt-1 font-mono">admin@hostelhub.local / Admin@123</p>
            <p className="font-mono">incharge@hostelhub.local / Incharge@123</p>
            <p className="font-mono">HH-2024-001 / Student@123</p>
            <p className="mt-2 text-slate-500">No public self-registration. Accounts are created by the admin.</p>
          </div>
        </div>
        <p className="mt-4 text-center text-[12.5px] text-slate-500">Protected by server-side role checks on every request.</p>
      </div>
    </main>
  );
}
