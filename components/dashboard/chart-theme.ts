"use client";

import { useTheme } from "next-themes";

export interface ChartTheme {
  dark: boolean;
  text: string;
  grid: string;
  tooltipBg: string;
  tooltipBorder: string;
  /** High-contrast text for tooltip content (not the muted axis grey). */
  tooltipText: string;
  series: [string, string, string, string, string];
  accentSoft: string;
}

const LIGHT: ChartTheme = {
  dark: false,
  text: "#5b6672",
  grid: "#e6eaef",
  tooltipBg: "#ffffff",
  tooltipBorder: "#e2e8ef",
  tooltipText: "#1f2937",
  series: ["#0f766e", "#0284c7", "#d97706", "#7c3aed", "#7c8896"],
  accentSoft: "rgba(15, 118, 110, 0.12)",
};

const DARK: ChartTheme = {
  dark: true,
  text: "#9aa5b1",
  grid: "#242b33",
  tooltipBg: "#151a20",
  tooltipBorder: "#262d36",
  tooltipText: "#e8edf3",
  series: ["#2dd4bf", "#38bdf8", "#fbbf24", "#a78bfa", "#94a3b8"],
  accentSoft: "rgba(45, 212, 191, 0.16)",
};

export function useChartTheme(): ChartTheme {
  const { resolvedTheme } = useTheme();
  return resolvedTheme === "dark" ? DARK : LIGHT;
}

export const tooltipStyle = (theme: ChartTheme) => ({
  background: theme.tooltipBg,
  border: `1px solid ${theme.tooltipBorder}`,
  borderRadius: 10,
  padding: "8px 10px",
  fontSize: 12,
  color: theme.tooltipText,
  boxShadow: "0 12px 32px -12px rgba(15, 23, 42, 0.28)",
});

export const axisTick = (theme: ChartTheme) => ({
  fill: theme.text,
  fontSize: 11,
});
