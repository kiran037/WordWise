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
import { FadeInItem, FadeInStagger, PageTransition } from "@/components/shared/motion";
import { ROUTES, SITE_CONFIG } from "@/config/site";
import { cn } from "@/lib/utils";

export default function HomePage() {
  return (
    <div className="min-h-screen bg-background">
      {/* Refined translucent top bar */}
      <header className="sticky top-0 z-30 border-b bg-card/80 backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">
          <Link href={ROUTES.home} className="flex items-center gap-2.5">
            <Image src="/logo.svg" alt="WordWise logo" width={28} height={28} className="rounded-lg" />
            <span className="text-[15px] font-semibold tracking-[-0.02em]">
              {SITE_CONFIG.name}
            </span>
          </Link>

          <nav className="hidden items-center gap-6 text-[13px] text-muted-foreground md:flex">
            <a href="#features" className="transition-colors hover:text-foreground">
              Features
            </a>
            <a href="#preview" className="transition-colors hover:text-foreground">
              Experience
            </a>
            <a href="#security" className="transition-colors hover:text-foreground">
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
            <Link href={ROUTES.register} className={cn(buttonVariants({ size: "sm" }), "rounded-full px-4")}>
              Get Started
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-5 pb-20 pt-16 sm:px-8 sm:pt-24">
        {/* Hero */}
        <PageTransition className="mx-auto max-w-3xl text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">
            {SITE_CONFIG.institution}
          </p>
          <h1 className="mt-4 text-4xl font-semibold leading-[1.06] tracking-[-0.035em] text-foreground sm:text-6xl">
            Build lasting vocabulary.
            <br />
            Without the clutter.
          </h1>
          <p className="mx-auto mt-6 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-[17px]">
            A calm, focused workspace pairing {SITE_CONFIG.wordCount} curated words across{" "}
            {SITE_CONFIG.categoryCount} categories with spaced repetition, server-graded quizzes,
            and thoughtful AI guidance.
          </p>
          <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
            <Link href={ROUTES.register} className={cn(buttonVariants({ size: "lg" }))}>
              Start Learning <ArrowRight className="h-4 w-4" />
            </Link>
            <Link href={ROUTES.login} className={cn(buttonVariants({ variant: "outline", size: "lg" }), "rounded-full")}>
              Sign In
            </Link>
          </div>
        </PageTransition>

        {/* Clean editorial product preview (illustrative UI sample, zero fabricated stats) */}
        <section id="preview" className="mx-auto mt-16 max-w-4xl sm:mt-20">
          <div className="overflow-hidden rounded-3xl border bg-card shadow-[0_20px_60px_rgba(0,0,0,0.06)] dark:shadow-none">
            <div className="flex items-center justify-between border-b bg-surface px-5 py-3">
              <div className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-black/15 dark:bg-white/20" />
                <span className="h-2.5 w-2.5 rounded-full bg-black/15 dark:bg-white/20" />
                <span className="h-2.5 w-2.5 rounded-full bg-black/15 dark:bg-white/20" />
              </div>
              <span className="text-[11px] font-medium text-muted-foreground">
                Dictionary Preview
              </span>
              <span className="text-[11px] font-medium text-primary">Intermediate</span>
            </div>

            <div className="grid gap-8 p-7 sm:grid-cols-[1.2fr_1fr] sm:p-10">
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <span className="rounded-full bg-secondary px-2.5 py-0.5 font-medium text-secondary-foreground">
                    Adjective
                  </span>
                  <span>·</span>
                  <span>Communication</span>
                </div>
                <div>
                  <h2 className="text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">
                    Eloquent
                  </h2>
                  <p className="mt-1 inline-flex items-center gap-2 text-sm text-primary">
                    <span>/ˈel.ə.kwənt/</span>
                    <Volume2 className="h-3.5 w-3.5" />
                  </p>
                </div>
                <p className="text-[15px] leading-relaxed text-foreground">
                  Fluent, clear, and persuasive in speaking or writing.
                </p>
                <blockquote className="border-l-2 border-primary/40 pl-3.5 text-sm italic text-muted-foreground">
                  &ldquo;She delivered an eloquent speech that kept the entire hall engaged.&rdquo;
                </blockquote>
              </div>

              <div className="flex flex-col justify-between gap-4 rounded-2xl border bg-surface p-5">
                <div className="space-y-2.5">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                    Inside every entry
                  </p>
                  {[
                    "Simple explanation for fast recall",
                    "Multiple natural example sentences",
                    "Verified synonyms & antonyms",
                    "On-demand AI context feedback"
                  ].map((item) => (
                    <div key={item} className="flex items-start gap-2.5 text-[13px] text-foreground">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                      <span>{item}</span>
                    </div>
                  ))}
                </div>
                <Link
                  href={ROUTES.register}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
                >
                  Open full {SITE_CONFIG.wordCount}-word library <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Core pillars */}
        <section id="features" className="mt-24">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">
              Everything you need to remember what you read.
            </h2>
            <p className="mt-3 text-[15px] text-muted-foreground">
              Designed around steady daily progress rather than noisy gamification.
            </p>
          </div>

          <FadeInStagger className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[
              {
                icon: BookOpen,
                title: `${SITE_CONFIG.wordCount} Curated Words`,
                desc: `Organized across ${SITE_CONFIG.categoryCount} categories from Beginner to Advanced with pronunciations and two natural examples each.`
              },
              {
                icon: Repeat,
                title: "Smart Spaced Repetition",
                desc: "Deterministic SM-2 scheduling brings words back right before they fade, persisted directly to PostgreSQL."
              },
              {
                icon: Brain,
                title: "Server-Graded Quizzes",
                desc: "Six interactive formats with 60 pre-verified quiz items. Correct answers stay hidden until after you submit."
              },
              {
                icon: Sparkles,
                title: "Integrated AI Studio",
                desc: "Gemini-powered tutor, word explainer, writing reviewer, sentence checker, and smart quiz builder—all server-side."
              },
              {
                icon: Volume2,
                title: "Pronunciation & Reading",
                desc: "Clean typographic dictionary cards paired with customizable speech speed and accent controls."
              },
              {
                icon: ShieldCheck,
                title: "Role-Based Architecture",
                desc: "Dedicated Student, Admin, and Super Admin experiences secured with Supabase Auth and 70 Row Level Security policies."
              }
            ].map(({ icon: Icon, title, desc }) => (
              <FadeInItem key={title}>
                <div className="h-full rounded-2xl border bg-card p-6 transition-colors hover:bg-surface">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-secondary text-primary">
                    <Icon className="h-4.5 w-4.5" />
                  </div>
                  <h3 className="mt-4 text-[15px] font-semibold tracking-[-0.01em]">{title}</h3>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">{desc}</p>
                </div>
              </FadeInItem>
            ))}
          </FadeInStagger>
        </section>

        {/* Architecture band */}
        <section
          id="security"
          className="mt-20 rounded-3xl border bg-card p-8 text-center sm:p-12"
        >
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">
            Built with integrity
          </p>
          <h2 className="mx-auto mt-3 max-w-xl text-2xl font-semibold tracking-[-0.025em] sm:text-3xl">
            Real database persistence. Zero invented metrics.
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground">
            Powered by Next.js 16, a standalone Express 5 TypeScript API, Drizzle ORM, Supabase
            PostgreSQL with Row Level Security, and server-side Google Gemini integration.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link href={ROUTES.register} className={cn(buttonVariants({ size: "lg" }))}>
              Create Your Account
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-7 text-xs text-muted-foreground sm:px-8">
          <span className="font-medium text-foreground">{SITE_CONFIG.name}</span>
          <span>{SITE_CONFIG.institution}</span>
        </div>
      </footer>
    </div>
  );
}
