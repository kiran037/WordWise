import Image from "next/image";
import Link from "next/link";
import { BookOpen, Brain, ShieldCheck } from "lucide-react";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { SITE_CONFIG, ROUTES } from "@/config/site";

export function AuthShell({
  title,
  subtitle,
  children,
  footer
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b bg-card/80 px-5 backdrop-blur-xl sm:px-8">
        <Link href={ROUTES.home} className="flex items-center gap-2.5">
          <Image src="/logo.svg" alt="WordWise logo" width={28} height={28} className="rounded-lg" />
          <span className="text-[15px] font-semibold tracking-[-0.02em]">{SITE_CONFIG.name}</span>
        </Link>
        <ThemeToggle />
      </header>

      <div className="mx-auto grid min-h-[calc(100vh-3.5rem)] max-w-5xl items-center gap-12 px-5 py-12 lg:grid-cols-[1fr_420px] lg:gap-16">
        {/* Quiet editorial introduction */}
        <aside className="hidden space-y-8 lg:block">
          <div className="space-y-4">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">
              {SITE_CONFIG.institution}
            </p>
            <h2 className="text-4xl font-semibold leading-[1.08] tracking-[-0.03em] text-foreground">
              Thoughtful vocabulary practice, designed for calm focus.
            </h2>
            <p className="max-w-md text-[15px] leading-relaxed text-muted-foreground">
              Explore {SITE_CONFIG.wordCount} curated words across {SITE_CONFIG.categoryCount}{" "}
              categories with clear pronunciation, spaced repetition, server-graded quizzes, and
              guided AI coaching.
            </p>
          </div>

          <div className="space-y-4 border-t pt-6">
            {[
              {
                icon: BookOpen,
                title: `${SITE_CONFIG.wordCount} curated entries`,
                desc: "Pronunciation, simple explanations, examples, synonyms, and antonyms."
              },
              {
                icon: Brain,
                title: "Server-graded quizzes",
                desc: "Answers stay hidden until submission with immediate explanations."
              },
              {
                icon: ShieldCheck,
                title: "Private by design",
                desc: "Protected by Supabase Auth, Row Level Security, and role-based access."
              }
            ].map(({ icon: Icon, title: t, desc }) => (
              <div key={t} className="flex items-start gap-3.5">
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary">
                  <Icon className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-foreground">{t}</p>
                  <p className="text-xs leading-relaxed text-muted-foreground">{desc}</p>
                </div>
              </div>
            ))}
          </div>
        </aside>

        {/* Focused form card */}
        <main className="w-full">
          <div className="rounded-3xl border bg-card p-7 shadow-[0_8px_30px_rgba(0,0,0,0.04)] dark:shadow-none sm:p-9">
            <h1 className="text-2xl font-semibold tracking-[-0.025em]">{title}</h1>
            <p className="mt-1.5 text-sm text-muted-foreground">{subtitle}</p>
            <div className="mt-6">{children}</div>
          </div>
          {footer ? (
            <div className="mt-5 text-center text-sm text-muted-foreground">{footer}</div>
          ) : null}
        </main>
      </div>
    </div>
  );
}
