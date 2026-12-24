"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Camera, Loader2, Trash2 } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { SITE_CONFIG } from "@/config/site";
import { updateProfileAction } from "@/app/actions/student";
import { Button } from "@/components/ui/button";
import { Card, Input, Label } from "@/components/ui/primitives";

export function ProfileForm({
  userId,
  initialName,
  email,
  initialAvatarUrl,
  createdAt
}: {
  userId: string;
  initialName: string;
  email: string;
  initialAvatarUrl: string | null;
  createdAt: string;
}) {
  const router = useRouter();
  const [fullName, setFullName] = React.useState(initialName);
  const [avatarUrl, setAvatarUrl] = React.useState<string | null>(initialAvatarUrl);
  const [saving, setSaving] = React.useState(false);
  const [uploading, setUploading] = React.useState(false);
  const [message, setMessage] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [newPassword, setNewPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");

  async function onSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setMessage(null);
    const res = await updateProfileAction({ fullName });
    setSaving(false);
    if (!res.ok) setError(res.error ?? "Failed to update profile.");
    else {
      setMessage(res.message ?? "Profile updated.");
      router.refresh();
    }
  }

  async function onUploadAvatar(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setMessage(null);

    if (!SITE_CONFIG.avatarAllowedMimeTypes.includes(file.type as "image/jpeg" | "image/png" | "image/webp")) {
      setError("Please upload a JPG, PNG, or WebP image.");
      return;
    }
    if (file.size > SITE_CONFIG.avatarMaxBytes) {
      setError("Avatar must be 2 MB or smaller.");
      return;
    }

    setUploading(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
      const filePath = `${userId}/${crypto.randomUUID()}.${ext}`;

      const { error: uploadErr } = await supabase.storage
        .from(SITE_CONFIG.avatarBucket)
        .upload(filePath, file, { upsert: true, contentType: file.type });
      if (uploadErr) {
        setError(uploadErr.message);
        return;
      }

      const { data: pub } = supabase.storage.from(SITE_CONFIG.avatarBucket).getPublicUrl(filePath);
      const { error: dbErr } = await supabase
        .from("profiles")
        .update({ avatar_url: pub.publicUrl })
        .eq("id", userId);
      if (dbErr) {
        setError(dbErr.message);
        return;
      }

      setAvatarUrl(pub.publicUrl);
      setMessage("Avatar uploaded successfully.");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Avatar upload failed.");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  async function onRemoveAvatar() {
    if (!avatarUrl) return;
    setUploading(true);
    setError(null);
    try {
      const supabase = createSupabaseBrowserClient();
      const marker = `/${SITE_CONFIG.avatarBucket}/`;
      const idx = avatarUrl.indexOf(marker);
      if (idx !== -1) {
        const storagePath = decodeURIComponent(avatarUrl.slice(idx + marker.length));
        await supabase.storage.from(SITE_CONFIG.avatarBucket).remove([storagePath]);
      }
      await supabase.from("profiles").update({ avatar_url: null }).eq("id", userId);
      setAvatarUrl(null);
      setMessage("Avatar removed.");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove avatar.");
    } finally {
      setUploading(false);
    }
  }

  async function onChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    if (newPassword.length < 8 || !/[A-Za-z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
      setError("Password must be at least 8 characters and include letters and numbers.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    setSaving(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error: pwErr } = await supabase.auth.updateUser({ password: newPassword });
      if (pwErr) setError(pwErr.message);
      else {
        setMessage("Password changed successfully.");
        setNewPassword("");
        setConfirmPassword("");
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      {error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-800">
          {error}
        </div>
      ) : null}
      {message ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-800">
          {message}
        </div>
      ) : null}

      <Card className="p-6">
        <h2 className="text-base font-bold">Profile Picture</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Stored privately in Supabase Storage bucket <code>{SITE_CONFIG.avatarBucket}</code> (JPG,
          PNG, WebP up to 2 MB).
        </p>
        <div className="mt-5 flex flex-wrap items-center gap-4">
          {avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={avatarUrl} alt="Profile avatar" className="h-20 w-20 rounded-full border object-cover" />
          ) : (
            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-secondary text-xl font-bold text-primary">
              {(fullName || email).slice(0, 2).toUpperCase()}
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-input bg-card px-3 text-xs font-semibold hover:bg-muted">
              {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Camera className="h-3.5 w-3.5" />}
              Upload Image
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                onChange={onUploadAvatar}
                disabled={uploading}
              />
            </label>
            {avatarUrl ? (
              <Button type="button" variant="outline" size="sm" onClick={onRemoveAvatar} disabled={uploading}>
                <Trash2 className="h-3.5 w-3.5" /> Remove
              </Button>
            ) : null}
          </div>
        </div>
      </Card>

      <Card className="p-6">
        <h2 className="text-base font-bold">Account Details</h2>
        <form onSubmit={onSaveProfile} className="mt-4 max-w-md space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="pf-name">Full name</Label>
            <Input id="pf-name" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pf-email">Email</Label>
            <Input id="pf-email" value={email} disabled />
          </div>
          <p className="text-xs text-muted-foreground">
            Account created: {new Date(createdAt).toLocaleDateString()}
          </p>
          <Button type="submit" disabled={saving}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Save Changes
          </Button>
        </form>
      </Card>

      <Card className="p-6">
        <h2 className="text-base font-bold">Change Password</h2>
        <form onSubmit={onChangePassword} className="mt-4 max-w-md space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="pw-new">New password</Label>
            <Input
              id="pw-new"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Min 8 chars, letters & numbers"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pw-confirm">Confirm password</Label>
            <Input
              id="pw-confirm"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
          </div>
          <Button type="submit" variant="outline" disabled={saving}>
            Update Password
          </Button>
        </form>
      </Card>
    </div>
  );
}
