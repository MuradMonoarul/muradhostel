import { RoleShell } from "@/components/shell";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <RoleShell role="super_admin" defaultLocale="en">{children}</RoleShell>;
}
