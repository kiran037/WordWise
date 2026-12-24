import { AuthShell } from "@/components/shared/auth-shell";
import { ResetPasswordForm } from "@/features/auth/auth-forms";

export default function ResetPasswordPage() {
  return (
    <AuthShell
      title="Set a new password"
      subtitle="Choose a strong password with at least 8 characters including letters and numbers."
    >
      <ResetPasswordForm />
    </AuthShell>
  );
}
