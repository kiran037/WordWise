import Image from "next/image";
import Link from "next/link";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { SpatialWordPrism } from "@/components/shared/spatial-3d";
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
    <div className="atelier-grid min-h-screen bg-background">
      <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b bg-background/85 px-5 backdrop-blur-xl sm:px-8">
        <Link href={ROUTES.home} className="flex items-center gap-2.5">
          <Image src="/logo.svg" alt="WordWise logo" width={28} height={28} className="rounded-lg" />
          <span className="font-display text-xl tracking-[-0.02em]">{SITE_CONFIG.name}</span>
        </Link>
        <ThemeToggle />
      </header>

      <div className="mx-auto grid min-h-[calc(100vh-4rem)] max-w-5xl items-center gap-12 px-5 py-12 lg:grid-cols-[1fr_420px] lg:gap-16">
        {/* Editorial introduction + live interactive 3D word prism */}
        <aside className="hidden space-y-8 lg:block">
          <div className="space-y-3">
            <p className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">
              <span className="h-1.5 w-1.5 rounded-full bg-ember" />
              {SITE_CONFIG.institution}
            </p>
            <h2 className="font-display text-5xl leading-[1.02] text-foreground">
              Words, <em className="text-primary">sculpted</em> for calm focus.
            </h2>
            <p className="max-w-md text-[15px] leading-relaxed text-muted-foreground">
              {SITE_CONFIG.wordCount} curated words across {SITE_CONFIG.categoryCount} categories,
              spaced repetition, server-graded quizzes, and streaming AI coaching.
            </p>
          </div>

          <div className="pt-2">
            <SpatialWordPrism compact />
          </div>
        </aside>

        {/* Focused auth card */}
        <main className="w-full">
          <div className="rounded-[28px] border border-border bg-card p-7 shadow-[var(--shadow-elevated)] sm:p-9">
            <h1 className="font-display text-3xl leading-tight text-foreground sm:text-4xl">
              {title}
            </h1>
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
