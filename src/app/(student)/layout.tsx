import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth/session";
import { hasPermission } from "@/lib/permissions/rbac";
import { ROUTES } from "@/config/site";
import { StudentShell } from "@/components/layout/student-shell";

export const dynamic = "force-dynamic";

export default async function StudentLayout({ children }: { children: React.ReactNode }) {
  const auth = await getAuthContext();
  if (!auth) {
    redirect(ROUTES.login);
  }
  if (auth.accountStatus === "suspended") {
    redirect(`${ROUTES.login}?error=account_suspended`);
  }

  return (
    <StudentShell
      user={{
        fullName: auth.fullName,
        email: auth.email,
        avatarUrl: auth.avatarUrl,
        roles: auth.roles
      }}
      isAdmin={hasPermission(auth, "admin:dashboard")}
    >
      {children}
    </StudentShell>
  );
}
