import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth/session";
import { hasPermission, hasRole } from "@/lib/permissions/rbac";
import { ROUTES } from "@/config/site";
import { AdminShell } from "@/components/layout/admin-shell";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const auth = await getAuthContext();
  if (!auth) {
    redirect(`${ROUTES.login}?next=${ROUTES.admin.overview}`);
  }
  if (!hasPermission(auth, "admin:dashboard")) {
    redirect(ROUTES.dashboard);
  }

  return (
    <AdminShell isSuperAdmin={hasRole(auth, "super_admin")} email={auth.email}>
      {children}
    </AdminShell>
  );
}
