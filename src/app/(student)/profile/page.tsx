import { requireAuth } from "@/lib/permissions/rbac";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/ui/primitives";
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
      <PageHeader
        title="Profile"
        description="Manage your display name, avatar, and password."
      />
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
