"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2, Trash2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Badge, Card, Input, Label, Select, Textarea } from "@/components/ui/primitives";
import {
  assignUserRoleAction,
  bulkImportVocabularyAction,
  deleteCategoryAction,
  deleteVocabularyWordAction,
  saveCategoryAction,
  savePlatformSettingAction,
  saveVocabularyWordAction,
  toggleRolePermissionAction,
  updateFeedbackAction,
  updateUserStatusAction,
  updateWordStatusAction
} from "@/app/actions/admin";
import type {
  FeedbackStatus,
  VocabularyCategoryRow,
  VocabularyWordRow,
  WordStatus
} from "@/types/database";

export function VocabularyForm({
  categories,
  initial
}: {
  categories: Pick<VocabularyCategoryRow, "id" | "name">[];
  initial?: VocabularyWordRow;
}) {
  const router = useRouter();
  const [word, setWord] = React.useState(initial?.word ?? "");
  const [definition, setDefinition] = React.useState(initial?.definition ?? "");
  const [explanation, setExplanation] = React.useState(initial?.explanation ?? "");
  const [pronunciation, setPronunciation] = React.useState(initial?.pronunciation ?? "");
  const [partOfSpeech, setPartOfSpeech] = React.useState(initial?.part_of_speech ?? "Noun");
  const [exampleSentence, setExampleSentence] = React.useState(initial?.example_sentence ?? "");
  const [synonyms, setSynonyms] = React.useState((initial?.synonyms ?? []).join(", "));
  const [antonyms, setAntonyms] = React.useState((initial?.antonyms ?? []).join(", "));
  const [imageUrl, setImageUrl] = React.useState(initial?.image_url ?? "");
  const [difficulty, setDifficulty] = React.useState<"Easy" | "Medium" | "Hard">(
    initial?.difficulty ?? "Medium"
  );
  const [status, setStatus] = React.useState<WordStatus>(initial?.status ?? "published");
  const [categoryId, setCategoryId] = React.useState(
    initial?.category_id ?? categories[0]?.id ?? ""
  );
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [msg, setMsg] = React.useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setMsg(null);
    const splitCsv = (s: string) =>
      s
        .split(",")
        .map((v) => v.trim())
        .filter(Boolean);

    const res = await saveVocabularyWordAction(
      {
        word,
        definition,
        explanation,
        pronunciation,
        partOfSpeech,
        exampleSentence,
        synonyms: splitCsv(synonyms),
        antonyms: splitCsv(antonyms),
        imageUrl,
        difficulty,
        status,
        categoryId
      },
      initial?.id
    );
    setSaving(false);
    if (!res.ok) {
      setError(res.error ?? "Could not save word.");
      return;
    }
    setMsg(res.message ?? "Saved.");
    router.push("/admin/vocabulary");
    router.refresh();
  }

  return (
    <Card className="p-6">
      <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2">
        {error ? (
          <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800 sm:col-span-2">
            {error}
          </p>
        ) : null}
        {msg ? (
          <p className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800 sm:col-span-2">
            {msg}
          </p>
        ) : null}

        <div className="space-y-1.5">
          <Label htmlFor="w-word">Word *</Label>
          <Input id="w-word" value={word} onChange={(e) => setWord(e.target.value)} required />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="w-pron">Pronunciation (IPA)</Label>
          <Input
            id="w-pron"
            value={pronunciation}
            onChange={(e) => setPronunciation(e.target.value)}
            placeholder="/ˈel.ə.kwənt/"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="w-pos">Part of Speech *</Label>
          <Input id="w-pos" value={partOfSpeech} onChange={(e) => setPartOfSpeech(e.target.value)} required />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="w-cat">Category *</Label>
          <Select id="w-cat" value={categoryId} onChange={(e) => setCategoryId(e.target.value)} required>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="w-diff">Difficulty *</Label>
          <Select
            id="w-diff"
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value as "Easy" | "Medium" | "Hard")}
          >
            <option value="Easy">Easy</option>
            <option value="Medium">Medium</option>
            <option value="Hard">Hard</option>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="w-status">Status *</Label>
          <Select id="w-status" value={status} onChange={(e) => setStatus(e.target.value as WordStatus)}>
            <option value="published">Published</option>
            <option value="draft">Draft</option>
            <option value="archived">Archived</option>
          </Select>
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="w-def">Definition *</Label>
          <Textarea id="w-def" value={definition} onChange={(e) => setDefinition(e.target.value)} required />
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="w-exp">Simple Explanation</Label>
          <Textarea id="w-exp" value={explanation} onChange={(e) => setExplanation(e.target.value)} />
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="w-ex">Example Sentence *</Label>
          <Input
            id="w-ex"
            value={exampleSentence}
            onChange={(e) => setExampleSentence(e.target.value)}
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="w-syn">Synonyms (comma-separated)</Label>
          <Input id="w-syn" value={synonyms} onChange={(e) => setSynonyms(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="w-ant">Antonyms (comma-separated)</Label>
          <Input id="w-ant" value={antonyms} onChange={(e) => setAntonyms(e.target.value)} />
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="w-img">Optional Image URL (https:// or /path)</Label>
          <Input id="w-img" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} />
        </div>
        <div className="flex gap-3 pt-2 sm:col-span-2">
          <Button type="submit" disabled={saving}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {initial ? "Save Changes" : "Create Word"}
          </Button>
          <Button type="button" variant="outline" onClick={() => router.back()}>
            Cancel
          </Button>
        </div>
      </form>
    </Card>
  );
}

export function WordRowActions({ wordId, status }: { wordId: string; status: WordStatus }) {
  const router = useRouter();
  const [busy, setBusy] = React.useState(false);
  const [confirmOpen, setConfirmOpen] = React.useState(false);

  async function togglePublish() {
    setBusy(true);
    await updateWordStatusAction(wordId, status === "published" ? "draft" : "published");
    setBusy(false);
    router.refresh();
  }

  async function onDeleteConfirm() {
    setBusy(true);
    await deleteVocabularyWordAction(wordId);
    setBusy(false);
    setConfirmOpen(false);
    router.refresh();
  }

  return (
    <div className="flex items-center gap-1.5">
      <Button variant="outline" size="sm" onClick={togglePublish} disabled={busy}>
        {status === "published" ? "Unpublish" : "Publish"}
      </Button>
      <Button
        variant="ghost"
        size="sm"
        onClick={() => setConfirmOpen(true)}
        disabled={busy}
        aria-label="Delete word"
      >
        <Trash2 className="h-3.5 w-3.5 text-destructive" />
      </Button>
      <ConfirmDialog
        open={confirmOpen}
        title="Delete vocabulary word?"
        description="Permanently delete this vocabulary word? This cannot be undone."
        confirmLabel="Delete Word"
        destructive
        busy={busy}
        onConfirm={onDeleteConfirm}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}

export function CsvImportPanel() {
  const router = useRouter();
  const [csvText, setCsvText] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [result, setResult] = React.useState<{ imported: number; skipped: number; errors: string[] } | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  async function onImport() {
    setBusy(true);
    setError(null);
    setResult(null);
    const res = await bulkImportVocabularyAction(csvText);
    setBusy(false);
    if (!res.ok) setError(res.error ?? "Import failed.");
    else if (res.data) {
      setResult(res.data);
      router.refresh();
    }
  }

  function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setCsvText(String(reader.result ?? ""));
    reader.readAsText(file);
  }

  return (
    <Card className="p-5">
      <h2 className="text-sm font-bold">Bulk CSV Import</h2>
      <p className="mt-1 text-xs text-muted-foreground">
        Required columns: <code>word,definition,part_of_speech,example_sentence,difficulty,category</code>
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border border-input bg-card px-3 text-xs font-semibold hover:bg-muted">
          <Upload className="h-3.5 w-3.5" /> Choose CSV File
          <input type="file" accept=".csv,text/csv" className="sr-only" onChange={onFile} />
        </label>
        <Button size="sm" onClick={onImport} disabled={busy || !csvText.trim()}>
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
          Run Import
        </Button>
      </div>
      {error ? <p className="mt-2 text-xs text-destructive">{error}</p> : null}
      {result ? (
        <div className="mt-3 rounded-lg bg-muted p-3 text-xs">
          <p className="font-semibold">
            Imported: {result.imported} · Skipped duplicates: {result.skipped} · Errors:{" "}
            {result.errors.length}
          </p>
          {result.errors.slice(0, 5).map((er, i) => (
            <p key={i} className="mt-1 text-destructive">
              {er}
            </p>
          ))}
        </div>
      ) : null}
    </Card>
  );
}

export function CategoryManagerClient({
  categories
}: {
  categories: Array<VocabularyCategoryRow & { wordCount: number }>;
}) {
  const router = useRouter();
  const [name, setName] = React.useState("");
  const [slug, setSlug] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [color, setColor] = React.useState("#4f46e5");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function onCreate(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await saveCategoryAction({
      name,
      slug: slug || name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
      description,
      icon: "book-open",
      color,
      isVisible: true
    });
    setBusy(false);
    if (!res.ok) setError(res.error ?? "Failed to create category.");
    else {
      setName("");
      setSlug("");
      setDescription("");
      router.refresh();
    }
  }

  const [pendingDeleteId, setPendingDeleteId] = React.useState<string | null>(null);
  const [deleting, setDeleting] = React.useState(false);

  async function onDeleteConfirm() {
    if (!pendingDeleteId) return;
    setDeleting(true);
    const res = await deleteCategoryAction(pendingDeleteId);
    setDeleting(false);
    setPendingDeleteId(null);
    if (!res.ok) setError(res.error ?? "Delete failed.");
    else router.refresh();
  }

  return (
    <div className="space-y-5">
      <Card className="p-5">
        <h2 className="text-sm font-bold">Create Category</h2>
        <form onSubmit={onCreate} className="mt-3 grid gap-3 sm:grid-cols-4">
          <Input placeholder="Category name" value={name} onChange={(e) => setName(e.target.value)} required />
          <Input placeholder="slug (auto)" value={slug} onChange={(e) => setSlug(e.target.value)} />
          <Input placeholder="Short description" value={description} onChange={(e) => setDescription(e.target.value)} />
          <div className="flex gap-2">
            <Input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="w-14 p-1" />
            <Button type="submit" disabled={busy}>
              Add
            </Button>
          </div>
        </form>
        {error ? <p className="mt-2 text-xs text-destructive">{error}</p> : null}
      </Card>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {categories.map((c) => (
          <Card key={c.id} className="flex flex-col justify-between p-4">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="h-3 w-3 rounded-full" style={{ backgroundColor: c.color }} />
                <Badge>{c.wordCount} words</Badge>
              </div>
              <h3 className="mt-2 font-bold">{c.name}</h3>
              <p className="mt-1 text-xs text-muted-foreground">{c.description}</p>
            </div>
            <div className="mt-3 flex justify-end border-t pt-2">
              <Button variant="ghost" size="sm" onClick={() => setPendingDeleteId(c.id)} disabled={c.wordCount > 0}>
                <Trash2 className="h-3.5 w-3.5" /> Delete
              </Button>
            </div>
          </Card>
        ))}
      </div>
      <ConfirmDialog
        open={pendingDeleteId !== null}
        title="Delete category?"
        description="This empty category will be permanently removed."
        confirmLabel="Delete Category"
        destructive
        busy={deleting}
        onConfirm={onDeleteConfirm}
        onCancel={() => setPendingDeleteId(null)}
      />
    </div>
  );
}

export function FeedbackStatusControl({
  feedbackId,
  initialStatus,
  initialNotes
}: {
  feedbackId: string;
  initialStatus: FeedbackStatus;
  initialNotes: string;
}) {
  const router = useRouter();
  const [status, setStatus] = React.useState<FeedbackStatus>(initialStatus);
  const [notes, setNotes] = React.useState(initialNotes);
  const [saving, setSaving] = React.useState(false);

  async function onSave() {
    setSaving(true);
    await updateFeedbackAction({ feedbackId, status, internalNotes: notes });
    setSaving(false);
    router.refresh();
  }

  return (
    <div className="mt-3 flex flex-col gap-2 border-t pt-3">
      <div className="flex flex-wrap gap-2">
        <Select value={status} onChange={(e) => setStatus(e.target.value as FeedbackStatus)} className="w-40">
          <option value="open">Open</option>
          <option value="in_review">In Review</option>
          <option value="resolved">Resolved</option>
          <option value="dismissed">Dismissed</option>
        </Select>
        <Input
          placeholder="Private internal admin note..."
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className="flex-1"
        />
        <Button size="sm" onClick={onSave} disabled={saving}>
          Save
        </Button>
      </div>
    </div>
  );
}

export function UserStatusButton({
  userId,
  currentStatus
}: {
  userId: string;
  currentStatus: "active" | "suspended" | "pending";
}) {
  const router = useRouter();
  const [busy, setBusy] = React.useState(false);
  const [confirmOpen, setConfirmOpen] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const next = currentStatus === "suspended" ? "active" : "suspended";

  async function onConfirm() {
    setBusy(true);
    setError(null);
    const res = await updateUserStatusAction({ targetUserId: userId, status: next });
    setBusy(false);
    setConfirmOpen(false);
    if (!res.ok) setError(res.error ?? "Update failed.");
    else router.refresh();
  }

  return (
    <div>
      <Button variant="outline" size="sm" onClick={() => setConfirmOpen(true)} disabled={busy}>
        {next === "suspended" ? "Suspend" : "Reactivate"}
      </Button>
      {error ? <p className="mt-1 text-[11px] text-destructive">{error}</p> : null}
      <ConfirmDialog
        open={confirmOpen}
        title={next === "suspended" ? "Suspend user account?" : "Reactivate user account?"}
        description={`Mark this user account as ${next}? This action is recorded in the audit log.`}
        confirmLabel={next === "suspended" ? "Suspend" : "Reactivate"}
        destructive={next === "suspended"}
        busy={busy}
        onConfirm={onConfirm}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}

export function RoleToggleButton({
  userId,
  roleName,
  hasRole
}: {
  userId: string;
  roleName: "student" | "admin" | "super_admin";
  hasRole: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = React.useState(false);
  const [confirmOpen, setConfirmOpen] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const action = hasRole ? "revoke" : "grant";

  async function onConfirm() {
    setBusy(true);
    setError(null);
    const res = await assignUserRoleAction({ targetUserId: userId, roleName }, action);
    setBusy(false);
    setConfirmOpen(false);
    if (!res.ok) setError(res.error ?? "Role update failed.");
    else router.refresh();
  }

  return (
    <div className="inline-flex flex-col items-start">
      <Button
        variant={hasRole ? "secondary" : "outline"}
        size="sm"
        onClick={() => setConfirmOpen(true)}
        disabled={busy}
      >
        {hasRole ? `Revoke ${roleName}` : `Grant ${roleName}`}
      </Button>
      {error ? <p className="mt-1 text-[11px] text-destructive">{error}</p> : null}
      <ConfirmDialog
        open={confirmOpen}
        title={`${action === "grant" ? "Grant" : "Revoke"} '${roleName}' role?`}
        description={`This will ${action} the '${roleName}' role for this user and write an immutable audit log entry.`}
        confirmLabel={action === "grant" ? "Grant Role" : "Revoke Role"}
        destructive={action === "revoke"}
        busy={busy}
        onConfirm={onConfirm}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}

export function PermissionToggleCheckbox({
  roleId,
  permissionId,
  initialEnabled
}: {
  roleId: string;
  permissionId: string;
  initialEnabled: boolean;
}) {
  const router = useRouter();
  const [checked, setChecked] = React.useState(initialEnabled);
  const [busy, setBusy] = React.useState(false);

  async function onChange(next: boolean) {
    setBusy(true);
    setChecked(next);
    const res = await toggleRolePermissionAction(roleId, permissionId, next);
    if (!res.ok) setChecked(!next);
    else router.refresh();
    setBusy(false);
  }

  return (
    <input
      type="checkbox"
      checked={checked}
      disabled={busy}
      onChange={(e) => onChange(e.target.checked)}
      className="h-4 w-4 accent-primary"
    />
  );
}

export function PlatformSettingRow({
  settingKey,
  initialValue,
  description
}: {
  settingKey: string;
  initialValue: unknown;
  description: string;
}) {
  const isBool = typeof initialValue === "boolean";
  const [value, setValue] = React.useState<string>(String(initialValue));
  const [busy, setBusy] = React.useState(false);
  const [msg, setMsg] = React.useState<string | null>(null);

  async function onSave() {
    setBusy(true);
    setMsg(null);
    const parsedVal = isBool ? value === "true" : Number(value);
    const res = await savePlatformSettingAction({ key: settingKey, value: parsedVal });
    setBusy(false);
    setMsg(res.ok ? "Saved" : res.error ?? "Failed");
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-4 border-b py-4 last:border-b-0">
      <div className="max-w-md">
        <p className="font-mono text-xs font-bold">{settingKey}</p>
        <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>
      </div>
      <div className="flex items-center gap-2">
        {isBool ? (
          <Select value={value} onChange={(e) => setValue(e.target.value)} className="w-28">
            <option value="true">Enabled</option>
            <option value="false">Disabled</option>
          </Select>
        ) : (
          <Input type="number" value={value} onChange={(e) => setValue(e.target.value)} className="w-28" />
        )}
        <Button size="sm" onClick={onSave} disabled={busy}>
          Save
        </Button>
        {msg ? <span className="text-[11px] font-semibold text-primary">{msg}</span> : null}
      </div>
    </div>
  );
}
