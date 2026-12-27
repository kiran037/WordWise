"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  Activity,
  ArrowLeft,
  BookOpen,
  ClipboardList,
  FolderKanban,
  KeyRound,
  LayoutDashboard,
  Lock,
  Menu,
  MessageSquare,
  ScrollText,
  Settings,
  ShieldCheck,
  Sparkles,
  Users,
  X
} from "lucide-react";
import { cn } from "@/lib/utils";
import { ROUTES, SITE_CONFIG } from "@/config/site";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { CommandPalette } from "@/components/shared/command-palette";
import { PageTransition, SUBTLE_SPRING } from "@/components/shared/motion";

const ADMIN_NAV = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard },
  { href: "/admin/users", label: "Users", icon: Users },
  { href: "/admin/vocabulary", label: "Vocabulary CMS", icon: BookOpen },
  { href: "/admin/categories", label: "Categories", icon: FolderKanban },
  { href: "/admin/quizzes", label: "Quizzes", icon: ClipboardList },
  { href: "/admin/feedback", label: "Feedback", icon: MessageSquare },
  { href: "/admin/ai", label: "AI Management", icon: Sparkles },
  { href: "/admin/analytics", label: "Analytics", icon: Activity }
];

const SUPER_ADMIN_NAV = [
  { href: "/admin/administrators", label: "Administrators", icon: ShieldCheck },
  { href: "/admin/roles", label: "Roles", icon: KeyRound },
  { href: "/admin/permissions", label: "Permissions", icon: Lock },
  { href: "/admin/platform-settings", label: "Platform Settings", icon: Settings },
  { href: "/admin/audit-logs", label: "Audit Logs", icon: ScrollText },
  { href: "/admin/security", label: "Security", icon: ShieldCheck }
];

export function AdminShell({
  isSuperAdmin,
  email,
  children
}: {
  isSuperAdmin: boolean;
  email: string;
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

  const renderItem = (href: string, label: string, Icon: typeof LayoutDashboard) => {
    const active = href === "/admin" ? pathname === "/admin" : pathname.startsWith(href);
    return (
      <Link
        key={href}
        href={href}
        onClick={() => setOpen(false)}
        aria-current={active ? "page" : undefined}
        className={cn(
          "relative flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors",
          active ? "text-primary" : "text-muted-foreground hover:bg-muted/70 hover:text-foreground"
        )}
      >
        {active ? (
          <motion.span
            layoutId="admin-nav-pill"
            transition={SUBTLE_SPRING}
            className="absolute inset-0 rounded-lg bg-secondary"
          />
        ) : null}
        <Icon className="relative z-10 h-4 w-4 shrink-0" />
        <span className="relative z-10">{label}</span>
      </Link>
    );
  };

  const sectionLabel =
    pathname === "/admin"
      ? "Overview"
      : pathname
          .replace("/admin/", "")
          .split("/")[0]
          ?.replace(/-/g, " ")
          .replace(/\b\w/g, (c) => c.toUpperCase()) ?? "Overview";

  return (
    <div className="flex min-h-screen bg-background">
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

      <aside
        aria-label="Admin navigation"
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex w-[252px] flex-col border-r bg-card/95 backdrop-blur-xl transition-transform duration-200 ease-out lg:translate-x-0",
          open ? "translate-x-0 shadow-2xl" : "-translate-x-full"
        )}
      >
        <div className="flex h-14 items-center justify-between border-b px-4">
          <Link href="/admin" className="flex items-center gap-2.5">
            <Image src="/logo.svg" alt="WordWise logo" width={28} height={28} className="rounded-lg" />
            <div className="leading-none">
              <span className="font-display block text-lg tracking-[-0.02em]">
                {SITE_CONFIG.name}
              </span>
              <span className="block text-[10px] font-semibold uppercase tracking-[0.08em] text-primary">
                {isSuperAdmin ? "Super Admin" : "Administrator"}
              </span>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted lg:hidden"
            aria-label="Close admin menu"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
          <div>
            <p className="mb-1 px-2.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
              Administration
            </p>
            <div className="space-y-0.5">
              {ADMIN_NAV.map((i) => renderItem(i.href, i.label, i.icon))}
            </div>
          </div>

          {isSuperAdmin ? (
            <div>
              <p className="mb-1 px-2.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-primary">
                Super Admin
              </p>
              <div className="space-y-0.5">
                {SUPER_ADMIN_NAV.map((i) => renderItem(i.href, i.label, i.icon))}
              </div>
            </div>
          ) : null}
        </nav>

        <div className="border-t p-3">
          <p className="mb-2 truncate px-2 text-[11px] text-muted-foreground">{email}</p>
          <Link
            href={ROUTES.dashboard}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-input bg-card px-3 py-2 text-xs font-medium text-foreground transition-colors hover:bg-muted/70"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Student Studio
          </Link>
        </div>
      </aside>

      <div className="flex min-h-screen min-w-0 flex-1 flex-col lg:pl-[252px]">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-4 border-b bg-card/80 px-4 backdrop-blur-xl sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setOpen(true)}
              aria-label="Open admin menu"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted lg:hidden"
            >
              <Menu className="h-4.5 w-4.5" />
            </button>
            <div className="text-[13px]">
              <span className="text-muted-foreground">Admin</span>
              <span className="mx-1.5 text-muted-foreground/60">/</span>
              <span className="font-semibold text-foreground">{sectionLabel}</span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <CommandPalette isAdmin />
            <ThemeToggle />
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
          <PageTransition key={pathname}>{children}</PageTransition>
        </main>
      </div>
    </div>
  );
}
