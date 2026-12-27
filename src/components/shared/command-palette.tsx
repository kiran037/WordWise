"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  BarChart3,
  Bookmark,
  BookOpen,
  Brain,
  CalendarCheck,
  Compass,
  FolderKanban,
  GitCompare,
  GraduationCap,
  LayoutDashboard,
  MessageCircle,
  Moon,
  PenTool,
  Repeat,
  Search,
  Settings,
  Shield,
  Sparkles,
  Sun,
  Type,
  User
} from "lucide-react";
import { CALM_EASE, SUBTLE_SPRING } from "@/components/shared/motion";
import { cn } from "@/lib/utils";

interface CommandItem {
  id: string;
  label: string;
  group: "Jump to" | "AI Studio" | "Quick Actions" | "Administration";
  hint?: string;
  icon: typeof Search;
  href?: string;
  action?: () => void;
}

/**
 * Raycast / Linear-inspired global Command Palette (⌘K / Ctrl+K).
 * Instant keyboard navigation across routes, AI Studio tools, and theme toggle.
 */
export function CommandPalette({
  isAdmin = false,
  triggerClassName
}: {
  isAdmin?: boolean;
  triggerClassName?: string;
}) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [activeIndex, setActiveIndex] = React.useState(0);
  const inputRef = React.useRef<HTMLInputElement>(null);

  const items = React.useMemo<CommandItem[]>(() => {
    const base: CommandItem[] = [
      { id: "dash", label: "Dashboard", group: "Jump to", icon: LayoutDashboard, href: "/dashboard" },
      { id: "vocab", label: "Vocabulary Library", group: "Jump to", hint: "546 words", icon: BookOpen, href: "/vocabulary" },
      { id: "cats", label: "Categories", group: "Jump to", icon: FolderKanban, href: "/categories" },
      { id: "learn", label: "3D Flashcards (Learn)", group: "Jump to", icon: GraduationCap, href: "/learn" },
      { id: "quiz", label: "Quizzes", group: "Jump to", icon: Brain, href: "/quiz" },
      { id: "rev", label: "Smart Revision (SRS)", group: "Jump to", icon: Repeat, href: "/revision" },
      { id: "prog", label: "Progress & Analytics", group: "Jump to", icon: BarChart3, href: "/progress" },
      { id: "bm", label: "Bookmarks", group: "Jump to", icon: Bookmark, href: "/bookmarks" },
      { id: "prof", label: "Profile", group: "Jump to", icon: User, href: "/profile" },
      { id: "set", label: "Settings", group: "Jump to", icon: Settings, href: "/settings" },
      { id: "ai-hub", label: "AI Learning Studio", group: "AI Studio", icon: Sparkles, href: "/ai" },
      { id: "ai-tutor", label: "AI English Tutor", group: "AI Studio", hint: "Streaming", icon: Sparkles, href: "/ai/tutor" },
      { id: "ai-conv", label: "Conversation Practice", group: "AI Studio", icon: MessageCircle, href: "/ai/conversation" },
      { id: "ai-write", label: "Writing Assistant", group: "AI Studio", icon: PenTool, href: "/ai/writing" },
      { id: "ai-quiz", label: "Smart Quiz Generator", group: "AI Studio", icon: Brain, href: "/ai/smart-quiz" },
      { id: "ai-sent", label: "Sentence Builder", group: "AI Studio", icon: Type, href: "/ai/sentence-builder" },
      { id: "ai-cmp", label: "Word Comparison", group: "AI Studio", icon: GitCompare, href: "/ai/word-comparison" },
      { id: "ai-disc", label: "Word Discovery", group: "AI Studio", icon: Compass, href: "/ai/word-discovery" },
      { id: "ai-plan", label: "Daily Learning Plan", group: "AI Studio", icon: CalendarCheck, href: "/ai/daily-plan" },
      {
        id: "theme",
        label: "Toggle Light / Dark Theme",
        group: "Quick Actions",
        icon: Moon,
        action: () => {
          const isDark = document.documentElement.classList.contains("dark");
          const next = !isDark;
          document.documentElement.classList.toggle("dark", next);
          document.documentElement.setAttribute("data-theme", next ? "dark" : "light");
          try {
            localStorage.setItem("wordwise_theme", next ? "dark" : "light");
          } catch {
            // ignore
          }
          window.dispatchEvent(new Event("wordwise-theme-change"));
        }
      }
    ];
    if (isAdmin) {
      base.push(
        { id: "adm", label: "Admin Overview", group: "Administration", icon: Shield, href: "/admin" },
        { id: "adm-v", label: "Admin Vocabulary CMS", group: "Administration", icon: BookOpen, href: "/admin/vocabulary" },
        { id: "adm-u", label: "Admin Users", group: "Administration", icon: User, href: "/admin/users" },
        { id: "adm-ai", label: "Admin AI Management", group: "Administration", icon: Sparkles, href: "/admin/ai" }
      );
    }
    return base;
  }, [isAdmin]);

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (i) =>
        i.label.toLowerCase().includes(q) ||
        i.group.toLowerCase().includes(q) ||
        (i.hint?.toLowerCase().includes(q) ?? false)
    );
  }, [items, query]);

  const openPalette = React.useCallback(() => {
    setQuery("");
    setActiveIndex(0);
    setOpen(true);
  }, []);

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((v) => {
          if (!v) {
            setQuery("");
            setActiveIndex(0);
          }
          return !v;
        });
      } else if (e.key === "Escape" && open) {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  React.useEffect(() => {
    if (open) {
      const t = window.setTimeout(() => inputRef.current?.focus(), 40);
      const prev = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      return () => {
        window.clearTimeout(t);
        document.body.style.overflow = prev;
      };
    }
    return undefined;
  }, [open]);

  function runItem(item: CommandItem) {
    setOpen(false);
    if (item.action) {
      item.action();
    } else if (item.href) {
      router.push(item.href);
    }
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((i) => (filtered.length ? (i + 1) % filtered.length : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((i) => (filtered.length ? (i - 1 + filtered.length) % filtered.length : 0));
    } else if (e.key === "Enter" && filtered[activeIndex]) {
      e.preventDefault();
      runItem(filtered[activeIndex]!);
    }
  }

  const groups = Array.from(new Set(filtered.map((i) => i.group)));

  return (
    <>
      <button
        type="button"
        onClick={openPalette}
        aria-label="Open command palette"
        className={cn(
          "inline-flex h-9 items-center gap-2 rounded-full border border-input bg-card px-3 text-xs font-medium text-muted-foreground transition-all hover:border-foreground/25 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          triggerClassName
        )}
      >
        <Search className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">Search…</span>
        <kbd className="hidden rounded border border-border bg-surface px-1.5 py-0.5 font-mono text-[10px] font-medium text-muted-foreground md:inline">
          ⌘K
        </kbd>
      </button>

      <AnimatePresence>
        {open ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={(e) => {
              if (e.target === e.currentTarget) setOpen(false);
            }}
            className="fixed inset-0 z-50 flex items-start justify-center bg-black/45 px-4 pt-[12vh] backdrop-blur-[3px]"
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Command palette"
              initial={{ opacity: 0, scale: 0.96, y: -10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: -8 }}
              transition={{ duration: 0.2, ease: CALM_EASE }}
              onKeyDown={handleKeyDown}
              className="w-full max-w-lg overflow-hidden rounded-2xl border border-border bg-card shadow-[var(--shadow-elevated)]"
            >
              <div className="flex items-center gap-3 border-b px-4 py-3">
                <Search className="h-4 w-4 shrink-0 text-primary" />
                <input
                  ref={inputRef}
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setActiveIndex(0);
                  }}
                  placeholder="Jump to a page, AI tool, or action…"
                  className="w-full bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
                />
                <kbd className="shrink-0 rounded-md border border-border bg-surface px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                  ESC
                </kbd>
              </div>

              <div className="max-h-[340px] overflow-y-auto p-2">
                {filtered.length === 0 ? (
                  <p className="py-10 text-center text-xs text-muted-foreground">
                    No matching commands for &ldquo;{query}&rdquo;.
                  </p>
                ) : (
                  groups.map((group) => {
                    const groupItems = filtered.filter((i) => i.group === group);
                    return (
                      <div key={group} className="mb-2 last:mb-0">
                        <p className="px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                          {group}
                        </p>
                        {groupItems.map((item) => {
                          const flatIdx = filtered.indexOf(item);
                          const active = flatIdx === activeIndex;
                          const Icon =
                            item.id === "theme" &&
                            typeof document !== "undefined" &&
                            document.documentElement.classList.contains("dark")
                              ? Sun
                              : item.icon;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onMouseEnter={() => setActiveIndex(flatIdx)}
                              onClick={() => runItem(item)}
                              className={cn(
                                "relative flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[13px] font-medium transition-colors",
                                active ? "text-primary" : "text-foreground"
                              )}
                            >
                              {active ? (
                                <motion.span
                                  layoutId="cmd-active-bg"
                                  transition={SUBTLE_SPRING}
                                  className="absolute inset-0 rounded-xl bg-secondary"
                                />
                              ) : null}
                              <Icon className="relative z-10 h-4 w-4 shrink-0" />
                              <span className="relative z-10 flex-1 truncate">{item.label}</span>
                              {item.hint ? (
                                <span className="relative z-10 rounded-full bg-surface px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                                  {item.hint}
                                </span>
                              ) : null}
                              <ArrowRight
                                className={cn(
                                  "relative z-10 h-3.5 w-3.5 transition-opacity",
                                  active ? "opacity-100" : "opacity-0"
                                )}
                              />
                            </button>
                          );
                        })}
                      </div>
                    );
                  })
                )}
              </div>
              <div className="flex items-center justify-between border-t bg-surface/50 px-4 py-2 text-[10px] text-muted-foreground">
                <span>↑↓ navigate · Enter open</span>
                <span>WordWise Command</span>
              </div>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  );
}
