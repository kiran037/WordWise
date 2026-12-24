"use client";

import * as React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { parseAiMarkdown, type BlockNode, type InlineNode } from "@/lib/ai/markdown";
import { CALM_EASE } from "@/components/shared/motion";
import { cn } from "@/lib/utils";

const THINKING_MESSAGES = [
  "Thinking...",
  "Understanding your question...",
  "Analyzing the context...",
  "Preparing your explanation...",
  "Organizing examples...",
  "Almost ready..."
];

/**
 * Refined, Apple-inspired AI thinking indicator.
 * Shows user-facing progress statuses (never fake percentages or internal model thoughts).
 */
export function AiThinkingIndicator({
  compact = false,
  className
}: {
  compact?: boolean;
  className?: string;
}) {
  const [index, setIndex] = React.useState(0);

  React.useEffect(() => {
    const id = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % THINKING_MESSAGES.length);
    }, 2200);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "relative overflow-hidden rounded-2xl border bg-surface",
        compact ? "px-3.5 py-2.5" : "px-4 py-3.5",
        className
      )}
    >
      <div className="flex items-center gap-3">
        {/* Subtle pulsing glowing orb */}
        <span className="relative flex h-5 w-5 shrink-0 items-center justify-center">
          <motion.span
            aria-hidden="true"
            className="absolute inset-0 rounded-full bg-primary/25"
            animate={{ scale: [1, 1.45, 1], opacity: [0.65, 0.2, 0.65] }}
            transition={{ duration: 2.1, repeat: Infinity, ease: "easeInOut" }}
          />
          <span className="relative h-2.5 w-2.5 rounded-full bg-primary" />
        </span>

        {/* Smooth rotating status copy */}
        <div className="relative h-5 min-w-0 flex-1 overflow-hidden">
          <AnimatePresence mode="wait">
            <motion.span
              key={THINKING_MESSAGES[index]}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.26, ease: CALM_EASE }}
              className="block truncate text-xs font-medium text-foreground/85"
            >
              {THINKING_MESSAGES[index]}
            </motion.span>
          </AnimatePresence>
        </div>

        {/* Restrained three-dot cadence */}
        <span className="flex items-center gap-1" aria-hidden="true">
          {[0, 1, 2].map((dot) => (
            <motion.span
              key={dot}
              className="h-1 w-1 rounded-full bg-primary/60"
              animate={{ opacity: [0.3, 1, 0.3], y: [0, -1.5, 0] }}
              transition={{
                duration: 1.2,
                repeat: Infinity,
                delay: dot * 0.18,
                ease: "easeInOut"
              }}
            />
          ))}
        </span>
      </div>

      {/* Subtle indeterminate shimmer progress line (no fake percentage) */}
      <div className="mt-2.5 h-[2px] w-full overflow-hidden rounded-full bg-muted">
        <motion.div
          className="h-full w-1/3 rounded-full bg-primary/60"
          animate={{ x: ["-100%", "300%"] }}
          transition={{ duration: 1.65, repeat: Infinity, ease: "easeInOut" }}
        />
      </div>
    </div>
  );
}

function renderInline(nodes: InlineNode[], keyPrefix: string): React.ReactNode {
  return nodes.map((node, i) => {
    const key = `${keyPrefix}-${i}`;
    switch (node.type) {
      case "bold":
        return (
          <strong key={key} className="font-semibold text-foreground">
            {renderInline(node.children, key)}
          </strong>
        );
      case "italic":
        return (
          <em key={key} className="italic text-foreground/90">
            {renderInline(node.children, key)}
          </em>
        );
      case "code":
        return (
          <code
            key={key}
            className="rounded-md bg-secondary px-1.5 py-0.5 font-mono text-[0.86em] font-medium text-secondary-foreground"
          >
            {node.value}
          </code>
        );
      default:
        return <React.Fragment key={key}>{node.value}</React.Fragment>;
    }
  });
}

function renderBlock(block: BlockNode, idx: number): React.ReactNode {
  const key = `b-${idx}`;
  switch (block.type) {
    case "heading": {
      const classes: Record<number, string> = {
        1: "text-base font-semibold tracking-[-0.02em] text-foreground pt-1",
        2: "text-[15px] font-semibold tracking-[-0.015em] text-foreground pt-1",
        3: "text-sm font-semibold tracking-[-0.01em] text-foreground pt-0.5",
        4: "text-xs font-semibold uppercase tracking-[0.06em] text-primary pt-0.5"
      };
      const cls = classes[block.level] ?? classes[3];
      if (block.level === 1) return <h2 className={cls}>{renderInline(block.children, key)}</h2>;
      if (block.level === 2) return <h3 className={cls}>{renderInline(block.children, key)}</h3>;
      return <h4 className={cls}>{renderInline(block.children, key)}</h4>;
    }
    case "paragraph":
      return (
        <p className="text-[13.5px] leading-[1.68] text-foreground/90">
          {renderInline(block.children, key)}
        </p>
      );
    case "unordered-list":
      return (
        <ul className="space-y-1.5 pl-4 text-[13.5px] leading-[1.62] text-foreground/90 marker:text-primary/70 list-disc">
          {block.items.map((item, j) => (
            <li key={`${key}-li-${j}`} className="pl-1">
              {renderInline(item, `${key}-li-${j}`)}
            </li>
          ))}
        </ul>
      );
    case "ordered-list":
      return (
        <ol className="space-y-2 pl-5 text-[13.5px] leading-[1.62] text-foreground/90 marker:font-semibold marker:text-primary list-decimal">
          {block.items.map((item, j) => (
            <li key={`${key}-ol-${j}`} className="pl-1">
              {renderInline(item, `${key}-ol-${j}`)}
            </li>
          ))}
        </ol>
      );
    case "blockquote":
      return (
        <blockquote className="space-y-1 rounded-r-xl border-l-2 border-primary/50 bg-secondary/45 px-3.5 py-2.5 text-[13px] italic leading-relaxed text-foreground/90">
          {block.lines.map((ln, j) => (
            <p key={`${key}-q-${j}`}>{renderInline(ln, `${key}-q-${j}`)}</p>
          ))}
        </blockquote>
      );
    case "code-block":
      return (
        <pre className="overflow-x-auto rounded-xl border bg-muted/60 p-3 font-mono text-xs leading-relaxed text-foreground">
          <code>{block.content}</code>
        </pre>
      );
    case "divider":
      return <hr className="my-2 border-border" />;
  }
}

/**
 * Centralized educational Markdown response renderer.
 * - Zero dangerouslySetInnerHTML.
 * - Calm section-level fade-in animation for newly generated replies.
 */
export function AiResponse({
  content,
  animate = false,
  className
}: {
  content: string;
  animate?: boolean;
  className?: string;
}) {
  const blocks = React.useMemo(() => parseAiMarkdown(content), [content]);

  if (blocks.length === 0) {
    return (
      <p className="text-xs italic text-muted-foreground">
        No explanation text was returned. Please try again.
      </p>
    );
  }

  return (
    <div className={cn("space-y-2.5 break-words", className)}>
      {blocks.map((block, idx) =>
        animate ? (
          <motion.div
            key={`anim-${idx}`}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: 0.28,
              delay: Math.min(idx * 0.045, 0.36),
              ease: CALM_EASE
            }}
          >
            {renderBlock(block, idx)}
          </motion.div>
        ) : (
          <React.Fragment key={`static-${idx}`}>{renderBlock(block, idx)}</React.Fragment>
        )
      )}
    </div>
  );
}
