import Link from "next/link";
import {
  Brain,
  CalendarCheck,
  Compass,
  GitCompare,
  MessageCircle,
  PenTool,
  Repeat,
  Sparkles,
  Type
} from "lucide-react";
import { requireAuth } from "@/lib/permissions/rbac";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getGeminiBackendStatus } from "@/lib/ai/gemini";
import { Badge, Card } from "@/components/ui/primitives";
import { AiPreferencesForm } from "@/features/ai/ai-tools-client";
import type { LearningLevel } from "@/lib/ai/schemas";

export const dynamic = "force-dynamic";

const AI_TOOLS = [
  { href: "/ai/tutor", title: "AI English Tutor", desc: "Interactive chat tutor adapted to your proficiency level.", icon: Sparkles },
  { href: "/ai/writing", title: "Writing Assistant", desc: "8 writing modes: grammar, tone, clarity, vocabulary & rewrites.", icon: PenTool },
  { href: "/ai/smart-quiz", title: "Smart Quiz Generator", desc: "Custom Zod-validated quizzes using your real learning history.", icon: Brain },
  { href: "/ai/conversation", title: "Conversation Practice", desc: "9 realistic scenarios with end-of-session grammar feedback.", icon: MessageCircle },
  { href: "/ai/sentence-builder", title: "Sentence Builder", desc: "Contextual examples, fill-in-the-blank & word scramble practice.", icon: Type },
  { href: "/ai/word-comparison", title: "Word Comparison", desc: "Compare confusing words side by side with memory tricks & quiz.", icon: GitCompare },
  { href: "/ai/word-discovery", title: "Word Discovery", desc: "Find vocabulary using natural language prompts.", icon: Compass },
  { href: "/ai/daily-plan", title: "Daily Learning Plan", desc: "Balanced study plans honoring your chosen time budget.", icon: CalendarCheck },
  { href: "/revision", title: "Smart Revision (SRS)", desc: "Deterministic SM-2 spaced repetition review queue.", icon: Repeat }
];

export default async function AiStudioHubPage() {
  const auth = await requireAuth();
  const aiStatus = await getGeminiBackendStatus();
  const isConfigured = aiStatus.isConfigured;
  const supabase = await createSupabaseServerClient();
  const { data: prefs } = await supabase
    .from("ai_user_preferences")
    .select("*")
    .eq("user_id", auth.userId)
    .maybeSingle();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">AI Learning Studio</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Powered by Google Gemini (<code>@google/genai</code>) via secure server-side actions.
          </p>
        </div>
        <Badge
          variant={
            aiStatus.state === "available"
              ? "success"
              : aiStatus.state === "unavailable"
                ? "danger"
                : "warning"
          }
        >
          {aiStatus.state === "available"
            ? `Gemini Ready · ${aiStatus.model}`
            : aiStatus.state === "unavailable"
              ? "Backend API Offline"
              : "Gemini Not Configured"}
        </Badge>
      </div>

      {!isConfigured ? (
        <Card className="border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-200">
          {aiStatus.state === "unavailable" ? (
            <>
              The WordWise backend API could not be reached. Start it with{" "}
              <code>npm run dev:api</code> to activate live Gemini features.
            </>
          ) : (
            <>
              Add <code>GEMINI_API_KEY</code> to <code>apps/api/.env</code> on the backend API
              server to activate live Gemini responses.
            </>
          )}
        </Card>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {AI_TOOLS.map(({ href, title, desc, icon: Icon }) => (
          <Link key={href} href={href}>
            <Card className="h-full p-5 transition-colors hover:border-primary/40">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-secondary text-primary">
                <Icon className="h-5 w-5" />
              </div>
              <h2 className="mt-4 text-base font-bold">{title}</h2>
              <p className="mt-1 text-xs text-muted-foreground">{desc}</p>
            </Card>
          </Link>
        ))}
      </div>

      <AiPreferencesForm
        initial={
          prefs
            ? {
                proficiency_level: prefs.proficiency_level as LearningLevel,
                explanation_complexity: prefs.explanation_complexity as "simple" | "normal" | "advanced",
                daily_study_minutes: Number(prefs.daily_study_minutes),
                correction_style: prefs.correction_style as "gentle" | "balanced" | "strict"
              }
            : null
        }
      />
    </div>
  );
}
