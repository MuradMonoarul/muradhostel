import { NextResponse } from "next/server";
import { findUserForLogin, verifyPassword, signSession, setSessionCookie, audit } from "@/lib/auth";

export async function POST(req: Request) {
  try {
    const { identifier, password } = await req.json();
    if (!identifier || !password)
      return NextResponse.json({ error: "Email/Student ID and password are required." }, { status: 400 });
    const user = await findUserForLogin(String(identifier));
    if (!user) return NextResponse.json({ error: "Invalid credentials." }, { status: 401 });
    if (user.status !== "active") return NextResponse.json({ error: "Account is deactivated. Contact admin." }, { status: 403 });
    const ok = await verifyPassword(String(password), user.passwordHash);
    if (!ok) return NextResponse.json({ error: "Invalid credentials." }, { status: 401 });
    const token = await signSession({
      id: user.id,
      email: user.email,
      role: user.role as "super_admin" | "incharge" | "student",
      name: user.name,
      linkedStudentId: user.linkedStudentId,
      status: user.status,
    });
    await setSessionCookie(token);
    await audit(user.id, "login", "user", user.id, { role: user.role });
    const dest = user.role === "super_admin" ? "/admin" : user.role === "incharge" ? "/incharge" : "/student";
    return NextResponse.json({ ok: true, role: user.role, redirect: dest });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Login failed. Try again." }, { status: 500 });
  }
}
