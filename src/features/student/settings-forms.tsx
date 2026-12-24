"use client";

import * as React from "react";
import { Loader2, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, Input, Label, Select, Textarea } from "@/components/ui/primitives";
import { submitFeedbackAction, updateSettingsAction } from "@/app/actions/student";
import type { PronunciationAccent, QuizDifficulty, ThemePreference, UserSettingsRow } from "@/types/database";

export function SettingsForm({ initial }: { initial: UserSettingsRow | null }) {
  const [theme, setTheme] = React.useState<ThemePreference>(initial?.theme ?? "light");
  const [dailyGoal, setDailyGoal] = React.useState(initial?.daily_goal ?? 5);
  const [preferredDifficulty, setPreferredDifficulty] = React.useState<QuizDifficulty>(
    initial?.preferred_difficulty ?? "Mixed"
  );
  const [pronunciationRate, setPronunciationRate] = React.useState(
    Number(initial?.pronunciation_rate ?? 0.92)
  );
  const [pronunciationAccent, setPronunciationAccent] = React.useState<PronunciationAccent>(
    initial?.pronunciation_accent ?? "en-US"
  );
  const [autoPlayAudio, setAutoPlayAudio] = React.useState(Boolean(initial?.auto_play_audio));
  const [dailyReminder, setDailyReminder] = React.useState(
    Boolean(initial?.notification_preferences?.daily_reminder)
  );
  const [quizSummary, setQuizSummary] = React.useState(
    initial?.notification_preferences?.quiz_summary !== false
  );
  const [saving, setSaving] = React.useState(false);
  const [msg, setMsg] = React.useState<string | null>(null);
  const [err, setErr] = React.useState<string | null>(null);

  async function onSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    setErr(null);
    const res = await updateSettingsAction({
      theme,
      dailyGoal,
      preferredDifficulty,
      pronunciationRate,
      pronunciationAccent,
      autoPlayAudio,
      notificationPreferences: { daily_reminder: dailyReminder, quiz_summary: quizSummary }
    });
    setSaving(false);
    if (!res.ok) setErr(res.error ?? "Failed to save preferences.");
    else {
      setMsg(res.message ?? "Saved.");
      if (theme === "dark" || theme === "light") {
        document.documentElement.classList.toggle("dark", theme === "dark");
        document.documentElement.setAttribute("data-theme", theme);
        try {
          localStorage.setItem("wordwise_theme", theme);
        } catch {
          // Ignore
        }
      }
    }
  }

  return (
    <Card className="p-6">
      <h2 className="text-base font-bold">Learning &amp; Display Preferences</h2>
      <form onSubmit={onSave} className="mt-5 grid max-w-2xl gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="st-theme">Theme</Label>
          <Select id="st-theme" value={theme} onChange={(e) => setTheme(e.target.value as ThemePreference)}>
            <option value="light">Light</option>
            <option value="dark">Dark</option>
            <option value="system">System</option>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="st-goal">Daily Word Goal</Label>
          <Input
            id="st-goal"
            type="number"
            min={1}
            max={100}
            value={dailyGoal}
            onChange={(e) => setDailyGoal(Number(e.target.value))}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="st-diff">Preferred Quiz Difficulty</Label>
          <Select
            id="st-diff"
            value={preferredDifficulty}
            onChange={(e) => setPreferredDifficulty(e.target.value as QuizDifficulty)}
          >
            <option value="Mixed">Mixed</option>
            <option value="Easy">Easy</option>
            <option value="Medium">Medium</option>
            <option value="Hard">Hard</option>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="st-accent">Pronunciation Accent</Label>
          <Select
            id="st-accent"
            value={pronunciationAccent}
            onChange={(e) => setPronunciationAccent(e.target.value as PronunciationAccent)}
          >
            <option value="en-US">English (US)</option>
            <option value="en-GB">English (UK)</option>
            <option value="en-AU">English (AU)</option>
            <option value="en-IN">English (India)</option>
          </Select>
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="st-rate">Speech Rate ({pronunciationRate.toFixed(2)}×)</Label>
          <input
            id="st-rate"
            type="range"
            min={0.5}
            max={1.5}
            step={0.05}
            value={pronunciationRate}
            onChange={(e) => setPronunciationRate(Number(e.target.value))}
            className="w-full accent-primary"
          />
        </div>
        <label className="flex items-center gap-2 text-xs font-medium sm:col-span-2">
          <input
            type="checkbox"
            checked={autoPlayAudio}
            onChange={(e) => setAutoPlayAudio(e.target.checked)}
          />
          Auto-play pronunciation when opening a word detail page
        </label>
        <label className="flex items-center gap-2 text-xs font-medium">
          <input
            type="checkbox"
            checked={dailyReminder}
            onChange={(e) => setDailyReminder(e.target.checked)}
          />
          Daily reminder notifications
        </label>
        <label className="flex items-center gap-2 text-xs font-medium">
          <input
            type="checkbox"
            checked={quizSummary}
            onChange={(e) => setQuizSummary(e.target.checked)}
          />
          Quiz summary updates
        </label>
        {err ? <p className="text-xs font-semibold text-destructive sm:col-span-2">{err}</p> : null}
        {msg ? <p className="text-xs font-semibold text-emerald-700 sm:col-span-2">{msg}</p> : null}
        <div className="sm:col-span-2">
          <Button type="submit" disabled={saving}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Save Preferences
          </Button>
        </div>
      </form>
    </Card>
  );
}

export function FeedbackForm() {
  const [subject, setSubject] = React.useState("");
  const [message, setMessage] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [status, setStatus] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setStatus(null);
    setError(null);
    const res = await submitFeedbackAction({ subject, message });
    setSaving(false);
    if (!res.ok) setError(res.error ?? "Could not send feedback.");
    else {
      setStatus(res.message ?? "Feedback submitted.");
      setSubject("");
      setMessage("");
    }
  }

  return (
    <Card className="p-6">
      <h2 className="text-base font-bold">Send Feedback</h2>
      <p className="mt-1 text-xs text-muted-foreground">
        Report a word correction, suggest a category, or share ideas with the WordWise admins.
      </p>
      <form onSubmit={onSubmit} className="mt-4 max-w-xl space-y-3">
        <div className="space-y-1.5">
          <Label htmlFor="fb-subject">Subject</Label>
          <Input
            id="fb-subject"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="e.g., Suggest adding 'Idiom' examples"
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="fb-msg">Message</Label>
          <Textarea
            id="fb-msg"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Tell us more..."
            required
          />
        </div>
        {error ? <p className="text-xs font-semibold text-destructive">{error}</p> : null}
        {status ? <p className="text-xs font-semibold text-emerald-700">{status}</p> : null}
        <Button type="submit" size="sm" disabled={saving}>
          {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
          Submit Feedback
        </Button>
      </form>
    </Card>
  );
}
