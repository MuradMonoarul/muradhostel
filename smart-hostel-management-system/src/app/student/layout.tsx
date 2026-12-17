import { RoleShell } from "@/components/shell";

export default function StudentLayout({ children }: { children: React.ReactNode }) {
  return <RoleShell role="student" defaultLocale="bn">{children}</RoleShell>;
}
