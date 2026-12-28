import { requireAuth } from "@/lib/permissions/rbac";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/ui/primitives";
import { FeedbackForm, SettingsForm } from "@/features/student/settings-forms";
import { LegacyMigrationCard } from "@/features/student/legacy-migration-banner";
import type { UserSettingsRow } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const auth = await requireAuth();
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("user_settings")
    .select("*")
    .eq("user_id", auth.userId)
    .maybeSingle();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        description="Personalize your theme, daily goal, and pronunciation."
      />
      <SettingsForm initial={(data as UserSettingsRow | null) ?? null} />
      <LegacyMigrationCard />
      <FeedbackForm />
    </div>
  );
}
