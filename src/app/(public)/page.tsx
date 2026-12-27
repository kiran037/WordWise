import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Brain,
  CheckCircle2,
  Repeat,
  ShieldCheck,
  Sparkles,
  Volume2
} from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { FadeInItem, FadeInStagger, PageTransition, ScrollReveal } from "@/components/shared/motion";
import { SpatialWordPrism, TiltCard } from "@/components/shared/spatial-3d";
import { ROUTES, SITE_CONFIG } from "@/config/site";
import { cn } from "@/lib/utils";

export default function HomePage() {
  return (
    <div className="min-h-screen bg-background">
      {/* Refined sticky atelier navbar */}
      <header className="sticky top-0 z-30 border-b bg-background/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">
          <Link href={ROUTES.home} className="flex items-center gap-2.5">
            <Image src="/logo.svg" alt="WordWise logo" width={28} height={28} className="rounded-lg" />
            <span className="font-display text-xl tracking-[-0.02em] text-foreground">
              {SITE_CONFIG.name}
            </span>
          </Link>

          <nav className="hidden items-center gap-7 text-[13px] font-medium text-muted-foreground md:flex">
            <a href="#experience" className="transition-colors hover:text-foreground">
              Experience
            </a>
            <a href="#pillars" className="transition-colors hover:text-foreground">
              Pillars
            </a>
            <a href="#architecture" className="transition-colors hover:text-foreground">
              Architecture
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link
              href={ROUTES.login}
              className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "hidden sm:inline-flex")}
            >
              Sign In
            </Link>
            <Link
              href={ROUTES.register}
              className={cn(buttonVariants({ variant: "ink", size: "sm" }), "rounded-full px-4")}
            >
              Get Started
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* Asymmetric editorial hero with live interactive 3D word prism */}
        <section className="atelier-grid relative overflow-x-clip border-b">
          <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 pb-20 pt-12 sm:px-8 sm:pb-24 sm:pt-20 lg:grid-cols-[1.15fr_0.85fr] lg:gap-12">
            <PageTransition className="min-w-0">
              <div className="inline-flex items-center gap-2 rounded-full border border-border bg-card/90 px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-foreground shadow-[var(--shadow-card)]">
                <span className="h-1.5 w-1.5 rounded-full bg-ember" />
                {SITE_CONFIG.institution}
              </div>

              <h1 className="font-display mt-6 text-5xl leading-[0.98] text-foreground sm:text-7xl lg:text-[78px]">
                Words, <em className="text-primary">sculpted</em>
                <br />
                for lasting mastery.
              </h1>

              <p className="mt-6 max-w-lg text-[15px] leading-relaxed text-muted-foreground sm:text-[17px]">
                A serene editorial workspace pairing {SITE_CONFIG.wordCount} curated words across{" "}
                {SITE_CONFIG.categoryCount} categories with 3D active recall, spaced repetition,
                server-graded quizzes, and a streaming AI English Tutor.
              </p>

              <div className="mt-9 flex flex-wrap items-center gap-3">
                <Link href={ROUTES.register} className={cn(buttonVariants({ size: "lg" }))}>
                  Start Learning <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href={ROUTES.login}
                  className={cn(buttonVariants({ variant: "outline", size: "lg" }), "rounded-full")}
                >
                  Sign In
                </Link>
              </div>

              <div className="mt-10 flex flex-wrap items-center gap-x-8 gap-y-3 border-t pt-6 text-xs">
                <div>
                  <span className="block font-display text-3xl leading-none text-foreground tabular-nums">
                    {SITE_CONFIG.wordCount}
                  </span>
                  <span className="mt-1 block font-medium text-muted-foreground">
                    Curated words
                  </span>
                </div>
                <div>
                  <span className="block font-display text-3xl leading-none text-foreground tabular-nums">
                    {SITE_CONFIG.categoryCount}
                  </span>
                  <span className="mt-1 block font-medium text-muted-foreground">
                    Topics &amp; tiers
                  </span>
                </div>
                <div>
                  <span className="block font-display text-3xl leading-none text-foreground">
                    SM-2
                  </span>
                  <span className="mt-1 block font-medium text-muted-foreground">
                    Spaced repetition
                  </span>
                </div>
              </div>
            </PageTransition>

            {/* Interactive 3D Floating Specimen Card Stack */}
            <div className="relative min-w-0 px-2 py-4 sm:px-0 lg:py-0">
              <SpatialWordPrism />
            </div>
          </div>
        </section>

        {/* Interactive Experience Showcase */}
        <section id="experience" className="mx-auto max-w-6xl px-5 py-20 sm:px-8 sm:py-24">
          <ScrollReveal className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">
                Inside the Atelier
              </p>
              <h2 className="font-display mt-2 text-4xl leading-[1.04] text-foreground sm:text-5xl">
                Built like a collector&apos;s dictionary.
                <br />
                Powered like a modern AI studio.
              </h2>
            </div>
            <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">
              Every detail—from IPA pronunciation to real-time Gemini explanations—is tuned for
              deep retention instead of noisy streaks and clutter.
            </p>
          </ScrollReveal>

          <div className="mt-12 grid gap-5 lg:grid-cols-[1.25fr_0.75fr]">
            <ScrollReveal>
              <TiltCard className="group h-full" maxTilt={4}>
                <div className="flex h-full flex-col justify-between rounded-[28px] border bg-card p-7 shadow-[var(--shadow-card)] sm:p-9">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1 text-[11px] font-semibold text-secondary-foreground">
                      <Sparkles className="h-3.5 w-3.5" /> Streaming AI Tutor
                    </span>
                    <span className="text-[11px] font-medium text-muted-foreground">
                      Grounded in 546 curated entries
                    </span>
                  </div>

                  <div className="my-8 space-y-4">
                    <div className="ml-auto max-w-[82%] rounded-2xl bg-foreground px-4 py-3 text-sm text-background">
                      How do I remember the difference between <em>affect</em> and <em>effect</em>?
                    </div>
                    <div className="max-w-[90%] rounded-2xl border bg-surface px-5 py-4 text-sm leading-relaxed text-foreground">
                      <p className="font-semibold text-primary">Think R·A·V·E·N:</p>
                      <p className="mt-1.5 text-muted-foreground">
                        <strong className="text-foreground">Affect</strong> is usually a{" "}
                        <strong className="text-foreground">Verb</strong> (an action) →{" "}
                        <em>&ldquo;Rain affected our plans.&rdquo;</em>
                        <br />
                        <strong className="text-foreground">Effect</strong> is usually a{" "}
                        <strong className="text-foreground">Noun</strong> (a result) →{" "}
                        <em>&ldquo;The effect was immediate.&rdquo;</em>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t pt-4 text-xs text-muted-foreground">
                    <span>Real-time Server-Sent Events · Persistent Saved History</span>
                    <Link
                      href={ROUTES.register}
                      className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
                    >
                      Try it <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              </TiltCard>
            </ScrollReveal>

            <ScrollReveal delay={0.08}>
              <div className="flex h-full flex-col justify-between rounded-[28px] border bg-foreground p-7 text-background shadow-[var(--shadow-elevated)] sm:p-9">
                <div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-background/12 px-3 py-1 text-[11px] font-semibold">
                    <CheckCircle2 className="h-3.5 w-3.5 text-ember" /> Inside every entry
                  </span>
                  <h3 className="font-display mt-5 text-3xl leading-tight sm:text-4xl">
                    Clarity over complexity.
                  </h3>
                </div>

                <ul className="my-8 space-y-3.5 text-sm">
                  {[
                    "Expressive serif headwords & IPA guides",
                    "Plain-English explanations for quick recall",
                    "Multiple real-world example sentences",
                    "Verified synonyms, antonyms & contexts",
                    "One-tap speech pronunciation & bookmarks",
                    "On-demand AI context & sentence checks"
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2.5 opacity-90">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-ember" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>

                <Link
                  href={ROUTES.register}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-background underline underline-offset-4 hover:opacity-80"
                >
                  Open the full {SITE_CONFIG.wordCount}-word library{" "}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </ScrollReveal>
          </div>
        </section>

        {/* Core pillars grid */}
        <section id="pillars" className="border-t bg-surface/40 py-20 sm:py-24">
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <ScrollReveal className="mx-auto max-w-2xl text-center">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ember">
                Six Pillars
              </p>
              <h2 className="font-display mt-2 text-4xl leading-tight text-foreground sm:text-5xl">
                Everything you need to remember what you read.
              </h2>
            </ScrollReveal>

            <FadeInStagger className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[
                {
                  icon: BookOpen,
                  title: `${SITE_CONFIG.wordCount} Curated Words`,
                  desc: `Structured across ${SITE_CONFIG.categoryCount} categories from Beginner to Advanced with pronunciations and rich example sentences.`
                },
                {
                  icon: Repeat,
                  title: "Smart Spaced Repetition",
                  desc: "Deterministic SM-2 scheduling resurfaces words right before memory fades, synced directly to PostgreSQL."
                },
                {
                  icon: Brain,
                  title: "Server-Graded Quizzes",
                  desc: "Six interactive formats with 60 pre-verified items. Correct answers stay hidden until after submission."
                },
                {
                  icon: Sparkles,
                  title: "9-Tool AI Studio",
                  desc: "Streaming tutor, role-play practice, daily planner, sentence builder, word comparison, discovery, and writing review."
                },
                {
                  icon: Volume2,
                  title: "Audio & 3D Flashcards",
                  desc: "Interactive flip cards paired with adjustable speech rate and accent controls for natural pronunciation practice."
                },
                {
                  icon: ShieldCheck,
                  title: "RBAC & Row Level Security",
                  desc: "Dedicated Student, Admin, and Super Admin experiences protected by Supabase Auth and 70 PostgreSQL RLS policies."
                }
              ].map(({ icon: Icon, title, desc }) => (
                <FadeInItem key={title}>
                  <div className="group h-full rounded-2xl border bg-card p-6 transition-all duration-200 hover:-translate-y-1 hover:border-primary/25 hover:shadow-[var(--shadow-card)]">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-secondary text-primary transition-transform duration-200 group-hover:scale-105">
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="mt-5 text-[15px] font-semibold tracking-[-0.015em]">{title}</h3>
                    <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">
                      {desc}
                    </p>
                  </div>
                </FadeInItem>
              ))}
            </FadeInStagger>
          </div>
        </section>

        {/* Closing architectural CTA */}
        <section id="architecture" className="mx-auto max-w-6xl px-5 py-20 sm:px-8 sm:py-24">
          <ScrollReveal>
            <div className="atelier-grid overflow-hidden rounded-[32px] border bg-card px-7 py-14 text-center shadow-[var(--shadow-card)] sm:px-12 sm:py-20">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-primary">
                Crafted for real progress
              </p>
              <h2 className="font-display mx-auto mt-3 max-w-2xl text-4xl leading-[1.03] text-foreground sm:text-6xl">
                Real database persistence.
                <br />
                Zero invented metrics.
              </h2>
              <p className="mx-auto mt-5 max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-[15px]">
                Built on Next.js 16, standalone Express 5 TypeScript API, Drizzle ORM, Supabase
                PostgreSQL with Row Level Security, and server-side Google Gemini with RAG.
              </p>
              <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
                <Link href={ROUTES.register} className={cn(buttonVariants({ size: "lg" }))}>
                  Create Your Free Account <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href={ROUTES.login}
                  className={cn(buttonVariants({ variant: "outline", size: "lg" }), "rounded-full")}
                >
                  Sign In
                </Link>
              </div>
            </div>
          </ScrollReveal>
        </section>
      </main>

      <footer className="border-t bg-card/50">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-7 text-xs text-muted-foreground sm:px-8">
          <div className="flex items-center gap-2">
            <span className="font-display text-lg text-foreground">{SITE_CONFIG.name}</span>
            <span>·</span>
            <span>Editorial Vocabulary Studio</span>
          </div>
          <span>{SITE_CONFIG.institution}</span>
        </div>
      </footer>
    </div>
  );
}
