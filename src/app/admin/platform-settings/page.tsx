import { requirePermission } from "@/lib/permissions/rbac";
import { listPlatformSettings } from "@/services/admin.service";
import { Card } from "@/components/ui/primitives";
import { PlatformSettingRow } from "@/features/admin/admin-clients";

export const dynamic = "force-dynamic";

export default async function PlatformSettingsPage() {
  await requirePermission("platform:settings");
  const settings = await listPlatformSettings();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">Platform Settings</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Global platform configuration restricted strictly to Super Admins.
        </p>
      </div>

      <Card className="p-6">
        {settings.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Run migration <code>005_phase2_enhancements.sql</code> to seed default platform
            settings.
          </p>
        ) : (
          settings.map((s) => (
            <PlatformSettingRow
              key={s.key}
              settingKey={s.key}
              initialValue={s.value}
              description={s.description}
            />
          ))
        )}
      </Card>
    </div>
  );
}
