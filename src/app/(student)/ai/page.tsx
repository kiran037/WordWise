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
import { Badge, Card, PageHeader } from "@/components/ui/primitives";
import { buttonVariants } from "@/components/ui/button";
import { AiPreferencesForm } from "@/features/ai/ai-tools-client";
import { cn } from "@/lib/utils";
import type { LearningLevel } from "@/lib/ai/schemas";

export const dynamic = "force-dynamic";

const AI_TOOLS = [
  { href: "/ai/writing", title: "Writing Assistant", desc: "Polish grammar, tone, clarity, and phrasing in 8 modes.", icon: PenTool },
  { href: "/ai/smart-quiz", title: "Smart Quiz Generator", desc: "Custom quizzes built from your learning history.", icon: Brain },
  { href: "/ai/conversation", title: "Conversation Practice", desc: "Role-play 9 real scenarios with end-of-session feedback.", icon: MessageCircle },
  { href: "/ai/sentence-builder", title: "Sentence Builder", desc: "Context examples, fill-in-the-blank, and scrambles.", icon: Type },
  { href: "/ai/word-comparison", title: "Word Comparison", desc: "Side-by-side differences, memory tricks, and quick check.", icon: GitCompare },
  { href: "/ai/word-discovery", title: "Word Discovery", desc: "Describe an idea and discover the exact right word.", icon: Compass },
  { href: "/ai/daily-plan", title: "Daily Learning Plan", desc: "A focused study plan matched to your available minutes.", icon: CalendarCheck },
  { href: "/revision", title: "Smart Revision", desc: "Spaced repetition queue for lasting word recall.", icon: Repeat }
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
      <PageHeader
        title="AI Learning Studio"
        description="Interactive tools to practice writing, speaking, and lasting recall."
        actions={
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
              ? "AI Ready"
              : aiStatus.state === "unavailable"
                ? "AI Service Offline"
                : "Not Configured"}
          </Badge>
        }
      />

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

      {/* Flagship AI Tutor Spotlight Card (Dark-Mode Safe!) */}
      <TiltCard className="group" maxTilt={2}>
        <Link href="/ai/tutor" className="block">
          <div className="flex flex-col justify-between gap-6 rounded-[24px] border border-[#141210]/10 bg-[#141210] p-7 text-[#F6F3EC] shadow-[var(--shadow-elevated)] dark:border-white/10 dark:bg-[#191B24] dark:text-[#F3EFE6] sm:flex-row sm:items-center sm:p-8">
            <div className="max-w-xl">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.12em]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#FF7A48]" />
                Recommended
              </span>
              <h2 className="font-display mt-3 text-4xl leading-none sm:text-5xl">
                AI English Tutor
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-[#F6F3EC]/75">
                Ask about meanings, grammar, or tone with instant streamed answers and saved
                conversation history.
              </p>
            </div>
            <span
              className={cn(
                buttonVariants({ size: "lg" }),
                "shrink-0 bg-[#F6F3EC] text-[#141210] hover:bg-white"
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
