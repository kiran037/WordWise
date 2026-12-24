import { requireAuth } from "@/lib/permissions/rbac";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { ProfileForm } from "@/features/student/profile-form";

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const auth = await requireAuth();
  const supabase = await createSupabaseServerClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select("created_at")
    .eq("id", auth.userId)
    .maybeSingle();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">Profile &amp; Account</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Manage your display name, profile avatar, and password.
        </p>
      </div>
      <ProfileForm
        userId={auth.userId}
        initialName={auth.fullName}
        email={auth.email}
        initialAvatarUrl={auth.avatarUrl}
        createdAt={(profile?.created_at as string) ?? new Date().toISOString()}
      />
    </div>
  );
}
