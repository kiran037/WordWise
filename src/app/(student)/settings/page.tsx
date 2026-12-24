import { requireAuth } from "@/lib/permissions/rbac";
import { createSupabaseServerClient } from "@/lib/supabase/server";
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
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">Settings &amp; Preferences</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Personalize your theme, learning goals, pronunciation options, and data migration.
        </p>
      </div>
      <SettingsForm initial={(data as UserSettingsRow | null) ?? null} />
      <LegacyMigrationCard />
      <FeedbackForm />
    </div>
  );
}
