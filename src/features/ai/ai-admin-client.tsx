"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/primitives";
import {
  reviewAiDraftWordAction,
  updateAiFeatureConfigAction,
  updateGeminiModelSettingAction
} from "@/app/actions/ai-admin";

export function AiModelConfigForm({ initialModel }: { initialModel: string }) {
  const [model, setModel] = React.useState(initialModel);
  const [msg, setMsg] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  async function onSave(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const res = await updateGeminiModelSettingAction(model);
    setBusy(false);
    setMsg(res.ok ? res.message ?? "Saved" : res.error ?? "Failed");
  }

  return (
    <form onSubmit={onSave} className="flex flex-wrap items-center gap-2">
      <Input value={model} onChange={(e) => setModel(e.target.value)} className="w-60 font-mono text-xs" />
      <Button type="submit" size="sm" disabled={busy}>
        Update Model
      </Button>
      {msg ? <span className="text-xs font-semibold text-primary">{msg}</span> : null}
    </form>
  );
}

export function AiFeatureConfigRow({
  cfg
}: {
  cfg: {
    feature_key: string;
    label: string;
    enabled: boolean;
    daily_limit_per_user: number;
    max_input_chars: number;
  };
}) {
  const router = useRouter();
  const [enabled, setEnabled] = React.useState(cfg.enabled);
  const [limit, setLimit] = React.useState(cfg.daily_limit_per_user);
  const [maxChars, setMaxChars] = React.useState(cfg.max_input_chars);
  const [busy, setBusy] = React.useState(false);

  async function onSave() {
    setBusy(true);
    await updateAiFeatureConfigAction({
      featureKey: cfg.feature_key,
      enabled,
      dailyLimitPerUser: limit,
      maxInputChars: maxChars
    });
    setBusy(false);
    router.refresh();
  }

  return (
    <tr className="border-b last:border-b-0">
      <td className="py-2.5 pr-3">
        <p className="font-semibold">{cfg.label}</p>
        <p className="font-mono text-[10px] text-muted-foreground">{cfg.feature_key}</p>
      </td>
      <td className="py-2.5 pr-3">
        <Select value={String(enabled)} onChange={(e) => setEnabled(e.target.value === "true")} className="w-28">
          <option value="true">Enabled</option>
          <option value="false">Disabled</option>
        </Select>
      </td>
      <td className="py-2.5 pr-3">
        <Input
          type="number"
          min={1}
          max={1000}
          value={limit}
          onChange={(e) => setLimit(Number(e.target.value))}
          className="w-24"
        />
      </td>
      <td className="py-2.5 pr-3">
        <Input
          type="number"
          min={100}
          max={20000}
          value={maxChars}
          onChange={(e) => setMaxChars(Number(e.target.value))}
          className="w-28"
        />
      </td>
      <td className="py-2.5">
        <Button size="sm" variant="outline" onClick={onSave} disabled={busy}>
          Save
        </Button>
      </td>
    </tr>
  );
}

export function AiDraftReviewRow({
  draftId,
  categories
}: {
  draftId: string;
  categories: Array<{ id: string; name: string }>;
}) {
  const router = useRouter();
  const [catId, setCatId] = React.useState(categories[0]?.id ?? "");
  const [busy, setBusy] = React.useState(false);

  async function act(decision: "approved" | "rejected") {
    setBusy(true);
    await reviewAiDraftWordAction(draftId, decision, catId);
    setBusy(false);
    router.refresh();
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Select value={catId} onChange={(e) => setCatId(e.target.value)} className="w-44">
        {categories.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </Select>
      <Button size="sm" onClick={() => act("approved")} disabled={busy}>
        Approve &amp; Publish
      </Button>
      <Button size="sm" variant="outline" onClick={() => act("rejected")} disabled={busy}>
        Reject
      </Button>
    </div>
  );
}
