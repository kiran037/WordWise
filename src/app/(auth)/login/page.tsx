import Link from "next/link";
import { AuthShell } from "@/components/shared/auth-shell";
import { LoginForm } from "@/features/auth/auth-forms";
import { ROUTES } from "@/config/site";

export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const params = await searchParams;
  return (
    <AuthShell
      title="Welcome back"
      subtitle="Sign in to continue your vocabulary learning journey."
      footer={
        <>
          Don&apos;t have an account?{" "}
          <Link href={ROUTES.register} className="font-semibold text-primary hover:underline">
            Create one
          </Link>
        </>
      }
    >
      <LoginForm nextPath={params.next} initialError={params.error} />
    </AuthShell>
  );
}
