"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  BarChart3,
  Bookmark,
  BookOpen,
  Brain,
  FolderKanban,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  Repeat,
  Settings,
  Shield,
  Sparkles,
  User,
  X
} from "lucide-react";
import { cn } from "@/lib/utils";
import { ROUTES, SITE_CONFIG } from "@/config/site";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { CommandPalette } from "@/components/shared/command-palette";
import { CALM_EASE, PageTransition, SUBTLE_SPRING } from "@/components/shared/motion";
import { signOutAction } from "@/app/actions/student";

const NAV_GROUPS = [
  {
    label: "Learn",
    items: [
      { href: ROUTES.dashboard, label: "Dashboard", icon: LayoutDashboard },
      { href: ROUTES.vocabulary, label: "Vocabulary", icon: BookOpen },
      { href: "/categories", label: "Categories", icon: FolderKanban },
      { href: "/learn", label: "Learn Mode", icon: GraduationCap }
    ]
  },
  {
    label: "Practice",
    items: [
      { href: "/quiz", label: "Quizzes", icon: Brain },
      { href: "/revision", label: "Smart Revision", icon: Repeat },
      { href: "/ai", label: "AI Studio", icon: Sparkles }
    ]
  },
  {
    label: "Library",
    items: [
      { href: ROUTES.progress, label: "Progress", icon: BarChart3 },
      { href: ROUTES.bookmarks, label: "Bookmarks", icon: Bookmark },
      { href: ROUTES.profile, label: "Profile", icon: User },
      { href: ROUTES.settings, label: "Settings", icon: Settings }
    ]
  }
];

const MOBILE_TABS = [
  { href: ROUTES.dashboard, label: "Home", icon: LayoutDashboard },
  { href: ROUTES.vocabulary, label: "Words", icon: BookOpen },
  { href: "/quiz", label: "Quiz", icon: Brain },
  { href: "/ai", label: "AI", icon: Sparkles }
];

export function StudentShell({
  user,
  isAdmin,
  children
}: {
  user: { fullName: string; email: string; avatarUrl: string | null; roles: string[] };
  isAdmin: boolean;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [open, setOpen] = React.useState(false);

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && open) setOpen(false);
    };
    const onResize = () => {
      if (window.innerWidth >= 1024 && open) setOpen(false);
    };
    document.body.style.overflow = open ? "hidden" : "";
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", onResize);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onResize);
    };
  }, [open]);

  const initials = (user.fullName || user.email || "U")
    .split(/\s+/)
    .map((p) => p[0] ?? "")
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const currentSection =
    NAV_GROUPS.flatMap((g) => g.items).find(
      (i) => pathname === i.href || pathname.startsWith(`${i.href}/`)
    )?.label ?? "Workspace";

  return (
    <div className="flex min-h-screen bg-background">
      {/* Mobile drawer backdrop */}
      <AnimatePresence>
        {open ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-30 bg-black/40 backdrop-blur-[2px] lg:hidden"
            onClick={() => setOpen(false)}
            aria-hidden="true"
          />
        ) : null}
      </AnimatePresence>

      {/* macOS-inspired grouped sidebar */}
      <aside
        aria-label="Student navigation"
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex w-[252px] flex-col border-r bg-card/95 backdrop-blur-xl transition-transform duration-200 ease-out lg:translate-x-0",
          open ? "translate-x-0 shadow-2xl" : "-translate-x-full"
        )}
      >
        <div className="flex h-14 items-center justify-between border-b px-4">
          <Link
            href={ROUTES.dashboard}
            className="flex items-center gap-2.5"
            onClick={() => setOpen(false)}
          >
            <Image src="/logo.svg" alt="WordWise logo" width={28} height={28} className="rounded-lg" />
            <div className="leading-none">
              <span className="font-display block text-lg tracking-[-0.02em]">
                {SITE_CONFIG.name}
              </span>
              <span className="block text-[10px] font-medium text-muted-foreground">
                {SITE_CONFIG.institution}
              </span>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close navigation menu"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
          {NAV_GROUPS.map((group) => (
            <div key={group.label}>
              <p className="mb-1 px-2.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                {group.label}
              </p>
              <div className="space-y-0.5">
                {group.items.map(({ href, label, icon: Icon }) => {
                  const active = pathname === href || pathname.startsWith(`${href}/`);
                  return (
                    <Link
                      key={href}
                      href={href}
                      onClick={() => setOpen(false)}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "relative flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors",
                        active
                          ? "text-primary"
                          : "text-muted-foreground hover:bg-muted/70 hover:text-foreground"
                      )}
                    >
                      {active ? (
                        <motion.span
                          layoutId="student-nav-pill"
                          transition={SUBTLE_SPRING}
                          className="absolute inset-0 rounded-lg bg-secondary"
                        />
                      ) : null}
                      <Icon className="relative z-10 h-4 w-4 shrink-0" />
                      <span className="relative z-10">{label}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}

          {isAdmin ? (
            <div className="border-t pt-4">
              <p className="mb-1 px-2.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-primary">
                Administration
              </p>
              <Link
                href={ROUTES.admin.overview}
                onClick={() => setOpen(false)}
                className="flex items-center gap-2.5 rounded-lg bg-secondary px-2.5 py-2 text-[13px] font-semibold text-secondary-foreground transition-opacity hover:opacity-90"
              >
                <Shield className="h-4 w-4 shrink-0" />
                <span>Admin Panel</span>
              </Link>
            </div>
          ) : null}
        </nav>

        <div className="border-t p-3">
          <Link
            href={ROUTES.profile}
            onClick={() => setOpen(false)}
            className="flex items-center gap-2.5 rounded-xl p-2 transition-colors hover:bg-muted/70"
          >
            {user.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={user.avatarUrl}
                alt=""
                className="h-8 w-8 rounded-full object-cover ring-1 ring-border"
              />
            ) : (
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-[11px] font-semibold text-primary-foreground">
                {initials}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-medium leading-tight">
                {user.fullName || "Learner"}
              </p>
              <p className="truncate text-[11px] text-muted-foreground">{user.email}</p>
            </div>
          </Link>
          <form action={signOutAction} className="mt-1.5">
            <button
              type="submit"
              className="flex w-full items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted/70 hover:text-foreground"
            >
              <LogOut className="h-3.5 w-3.5" /> Sign Out
            </button>
          </form>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-h-screen min-w-0 flex-1 flex-col lg:pl-[252px]">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-4 border-b bg-card/80 px-4 backdrop-blur-xl sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setOpen(true)}
              aria-label="Open navigation menu"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted lg:hidden"
            >
              <Menu className="h-4.5 w-4.5" />
            </button>
            <span className="text-[13px] font-semibold tracking-[-0.01em] text-foreground">
              {currentSection}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <CommandPalette isAdmin={isAdmin} />
            <Link
              href="/ai/tutor"
              className="hidden rounded-full border border-input bg-card px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-primary/40 hover:text-primary md:inline-flex"
            >
              AI Tutor
            </Link>
            <Link
              href="/quiz"
              className="hidden rounded-full bg-secondary px-3 py-1.5 text-xs font-medium text-secondary-foreground transition-opacity hover:opacity-85 sm:inline-flex"
            >
              Quick Quiz
            </Link>
            <ThemeToggle />
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-24 pt-6 sm:px-6 sm:pb-10 sm:pt-8">
          <PageTransition key={pathname}>{children}</PageTransition>
        </main>

        <footer className="hidden items-center justify-between border-t px-6 py-4 text-xs text-muted-foreground sm:flex">
          <span>{SITE_CONFIG.title}</span>
          <span>{SITE_CONFIG.institution}</span>
        </footer>

        {/* Native iOS-style mobile bottom tab bar */}
        <nav
          aria-label="Mobile quick navigation"
          className="pb-safe fixed inset-x-0 bottom-0 z-20 flex items-center justify-around border-t bg-card/90 px-2 pt-1.5 backdrop-blur-xl lg:hidden"
        >
          {MOBILE_TABS.map(({ href, label, icon: Icon }) => {
            const active = pathname === href || pathname.startsWith(`${href}/`);
            return (
              <Link
                key={href}
                href={href}
                className={cn(
                  "flex min-w-[60px] flex-col items-center gap-0.5 rounded-xl px-2 py-1 text-[10px] font-medium transition-colors",
                  active ? "text-primary" : "text-muted-foreground"
                )}
              >
                <Icon className="h-5 w-5" />
                <span>{label}</span>
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label="More navigation items"
            className="flex min-w-[60px] flex-col items-center gap-0.5 rounded-xl px-2 py-1 text-[10px] font-medium text-muted-foreground"
          >
            <Menu className="h-5 w-5" />
            <span>More</span>
          </button>
        </nav>
      </div>
    </div>
  );
}

// Re-export unused easing cleanly avoided; reference ensures tree-shake stability
export { CALM_EASE };
