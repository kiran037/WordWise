"use client";

import * as React from "react";
import { motion } from "framer-motion";
import { CALM_EASE } from "@/components/shared/motion";

export function MasteryRing({
  percentage,
  label = "Mastered"
}: {
  percentage: number;
  label?: string;
}) {
  const pct = Math.max(0, Math.min(100, Math.round(percentage)));
  const r = 44;
  const c = 2 * Math.PI * r;
  const offset = c * (1 - pct / 100);
  return (
    <div className="relative h-28 w-28 shrink-0" role="img" aria-label={`${label}: ${pct}%`}>
      <svg className="h-28 w-28 -rotate-90" viewBox="0 0 108 108">
        <circle cx="54" cy="54" r={r} fill="none" stroke="var(--muted)" strokeWidth="9" />
        <motion.circle
          cx="54"
          cy="54"
          r={r}
          fill="none"
          stroke={pct >= 100 ? "var(--success)" : "var(--primary)"}
          strokeWidth="9"
          strokeLinecap="round"
          strokeDasharray={c.toFixed(2)}
          initial={{ strokeDashoffset: c }}
          whileInView={{ strokeDashoffset: offset }}
          viewport={{ once: true, amount: 0.4 }}
          transition={{ duration: 0.85, ease: CALM_EASE }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-display text-2xl leading-none tabular-nums">{pct}%</span>
        <span className="mt-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
          {label}
        </span>
      </div>
    </div>
  );
}

export function ScoreTrendChart({
  points
}: {
  points: Array<{ label: string; value: number; detail?: string }>;
}) {
  if (points.length === 0) return null;
  const w = 520;
  const h = 195;
  const padL = 38;
  const padR = 20;
  const padT = 18;
  const padB = 30;
  const iw = w - padL - padR;
  const ih = h - padT - padB;

  const coords = points.map((p, i) => {
    const x = points.length === 1 ? padL + iw / 2 : padL + (i / (points.length - 1)) * iw;
    const y = padT + ih - (Math.max(0, Math.min(100, p.value)) / 100) * ih;
    return { ...p, x, y };
  });

  const linePath = coords
    .map((c, i) => `${i === 0 ? "M" : "L"} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(" ");
  const area =
    coords.length > 1
      ? `M ${coords[0]!.x.toFixed(1)} ${padT + ih} L ${coords
          .map((c) => `${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
          .join(" L ")} L ${coords[coords.length - 1]!.x.toFixed(1)} ${padT + ih} Z`
      : "";

  return (
    <div className="w-full overflow-x-auto">
      <svg
        viewBox={`0 0 ${w} ${h}`}
        className="h-auto w-full min-w-[300px]"
        role="img"
        aria-label={`Score trend across ${points.length} quiz attempts`}
      >
        {[0, 25, 50, 75, 100].map((t) => {
          const y = padT + ih - (t / 100) * ih;
          return (
            <g key={t}>
              <line
                x1={padL}
                y1={y}
                x2={w - padR}
                y2={y}
                stroke="var(--border)"
                strokeDasharray="3 3"
              />
              <text
                x={padL - 8}
                y={y + 4}
                textAnchor="end"
                fontSize="10.5"
                fill="var(--muted-foreground)"
              >
                {t}%
              </text>
            </g>
          );
        })}
        {area ? (
          <motion.path
            d={area}
            fill="var(--primary)"
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 0.11 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.65, ease: CALM_EASE }}
          />
        ) : null}
        {coords.length > 1 ? (
          <motion.path
            d={linePath}
            fill="none"
            stroke="var(--primary)"
            strokeWidth="2.5"
            strokeLinejoin="round"
            strokeLinecap="round"
            initial={{ pathLength: 0 }}
            whileInView={{ pathLength: 1 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.9, ease: CALM_EASE }}
          />
        ) : null}
        {coords.map((c, idx) => (
          <motion.g
            key={`${c.label}-${idx}`}
            initial={{ opacity: 0, scale: 0.6 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.3, delay: Math.min(idx * 0.06, 0.45), ease: CALM_EASE }}
          >
            <title>{c.detail ?? `${c.label}: ${c.value}%`}</title>
            <circle
              cx={c.x}
              cy={c.y}
              r="4.5"
              fill="var(--card)"
              stroke="var(--primary)"
              strokeWidth="2.5"
            />
            <text
              x={c.x}
              y={Math.max(12, c.y - 11)}
              textAnchor="middle"
              fontSize="10.5"
              fontWeight="600"
              fill="var(--foreground)"
              stroke="var(--card)"
              strokeWidth="4"
              paintOrder="stroke"
            >
              {Math.round(c.value)}%
            </text>
            <text
              x={c.x}
              y={h - 10}
              textAnchor="middle"
              fontSize="10"
              fill="var(--muted-foreground)"
            >
              {c.label}
            </text>
          </motion.g>
        ))}
      </svg>
    </div>
  );
}

export function ActivityBarChart({
  data
}: {
  data: Array<{ label: string; count: number; date: string }>;
}) {
  const max = Math.max(1, ...data.map((d) => d.count));
  return (
    <div
      className="grid grid-cols-7 items-end gap-2 pt-4"
      role="img"
      aria-label="Weekly learning activity bar chart"
    >
      {data.map((d, idx) => {
        const heightPct = d.count === 0 ? 6 : Math.max(14, Math.round((d.count / max) * 100));
        return (
          <div
            key={d.date}
            className="flex flex-col items-center gap-1.5"
            title={`${d.date}: ${d.count} actions`}
          >
            <span className="text-[11px] font-semibold tabular-nums text-muted-foreground">
              {d.count}
            </span>
            <div className="flex h-24 w-full items-end justify-center rounded-xl bg-surface p-1">
              <motion.div
                initial={{ height: "0%" }}
                whileInView={{ height: `${heightPct}%` }}
                viewport={{ once: true, amount: 0.3 }}
                transition={{ duration: 0.55, delay: idx * 0.045, ease: CALM_EASE }}
                className={d.count > 0 ? "w-full rounded-lg bg-primary" : "w-full rounded-lg bg-border"}
              />
            </div>
            <span className="text-[11px] font-medium text-muted-foreground">{d.label}</span>
          </div>
        );
      })}
    </div>
  );
}
