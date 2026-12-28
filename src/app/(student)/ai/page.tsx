import Link from "next/link";
import {
  ArrowRight,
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
import { FadeInItem, FadeInStagger } from "@/components/shared/motion";
import { TiltCard } from "@/components/shared/spatial-3d";
import { Badge, Card } from "@/components/ui/primitives";
import { buttonVariants } from "@/components/ui/button";
import { AiPreferencesForm } from "@/features/ai/ai-tools-client";
import { cn } from "@/lib/utils";
import type { LearningLevel } from "@/lib/ai/schemas";

export const dynamic = "force-dynamic";

const AI_TOOLS = [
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
  const supabase = await createSupabaseServerClient();
  const [aiStatus, { data: prefs }] = await Promise.all([
    getGeminiBackendStatus(),
    supabase
      .from("ai_user_preferences")
      .select("*")
      .eq("user_id", auth.userId)
      .maybeSingle()
  ]);
  const isConfigured = aiStatus.isConfigured;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">
            AI Atelier
          </p>
          <h1 className="font-display mt-1 text-4xl leading-none text-foreground sm:text-5xl">
            AI Learning Studio
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Powered by Google Gemini (<code>@google/genai</code>) with real-time streaming and RAG.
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
        <Card className="border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-900 dark:text-amber-200">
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

      {/* Flagship AI Tutor Spotlight Card */}
      <TiltCard className="group" maxTilt={3}>
        <Link href="/ai/tutor" className="block">
          <div className="atelier-grid flex flex-col justify-between gap-6 rounded-[28px] border border-primary/20 bg-foreground p-7 text-background shadow-[var(--shadow-elevated)] sm:flex-row sm:items-center sm:p-9">
            <div className="max-w-xl">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-background/12 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.12em]">
                <span className="h-1.5 w-1.5 rounded-full bg-ember" />
                Flagship Experience
              </span>
              <h2 className="font-display mt-3 text-4xl leading-none sm:text-5xl">
                AI English Tutor
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed opacity-80">
                Real-time streamed tutoring grounded in our 546-word dictionary, tailored to your
                level, with persistent saved conversations.
              </p>
            </div>
            <span
              className={cn(
                buttonVariants({ size: "lg" }),
                "shrink-0 bg-background text-foreground hover:bg-background/90"
              )}
            >
              <Sparkles className="h-4 w-4 text-primary" /> Open Tutor{" "}
              <ArrowRight className="h-4 w-4" />
            </span>
          </div>
        </Link>
      </TiltCard>

      <FadeInStagger className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {AI_TOOLS.map(({ href, title, desc, icon: Icon }) => (
          <FadeInItem key={href}>
            <Link href={href} className="block h-full">
              <Card className="group h-full p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/35">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-secondary text-primary transition-transform duration-200 group-hover:scale-105">
                  <Icon className="h-5 w-5" />
                </div>
                <h2 className="mt-4 text-[15px] font-semibold tracking-[-0.015em] group-hover:text-primary">
                  {title}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{desc}</p>
              </Card>
            </Link>
          </FadeInItem>
        ))}
      </FadeInStagger>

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
