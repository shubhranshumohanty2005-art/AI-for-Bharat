import { BorrowerProvider } from "@/components/dashboard/BorrowerContext";
import { DashboardShell } from "@/components/dashboard/DashboardShell";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <BorrowerProvider>
      <DashboardShell>{children}</DashboardShell>
    </BorrowerProvider>
  );
}
