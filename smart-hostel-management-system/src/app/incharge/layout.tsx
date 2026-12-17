import { RoleShell } from "@/components/shell";

export default function InchargeLayout({ children }: { children: React.ReactNode }) {
  return <RoleShell role="incharge" defaultLocale="en">{children}</RoleShell>;
}
