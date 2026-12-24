import Link from "next/link";
import { AuthShell } from "@/components/shared/auth-shell";
import { RegisterForm } from "@/features/auth/auth-forms";
import { ROUTES } from "@/config/site";

export default function RegisterPage() {
  return (
    <AuthShell
      title="Create your account"
      subtitle="New accounts receive the Student role automatically with secure personal progress tracking."
      footer={
        <>
          Already have an account?{" "}
          <Link href={ROUTES.login} className="font-semibold text-primary hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <RegisterForm />
    </AuthShell>
  );
}
