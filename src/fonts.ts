import type { CaseFonts } from "./types";

export interface ResolvedFonts {
  sans: string;
  mono: string;
}

export const DEFAULT_FONTS: ResolvedFonts = {
  sans: "system-ui, -apple-system, BlinkMacSystemFont, sans-serif",
  mono: "ui-monospace, SFMono-Regular, SF Mono, Menlo, Consolas, monospace",
};

function resolveStack(stack = "") {
  const variable = /^var\((--[\w-]+)\)$/.exec(stack.trim())?.[1];
  return variable
    ? getComputedStyle(document.documentElement)
        .getPropertyValue(variable)
        .trim()
    : stack.trim();
}

export function resolveFonts(fonts?: CaseFonts): ResolvedFonts {
  return {
    sans: resolveStack(fonts?.sans) || DEFAULT_FONTS.sans,
    mono: resolveStack(fonts?.mono) || DEFAULT_FONTS.mono,
  };
}

const primaryLoads = new Map<string, Promise<unknown>>();

export function loadPrimaryFonts(fonts: ResolvedFonts): Promise<unknown> {
  if (typeof document === "undefined" || !("fonts" in document)) {
    return Promise.resolve();
  }
  const key = `${fonts.sans}|${fonts.mono}`;
  let pending = primaryLoads.get(key);
  if (!pending) {
    pending = Promise.all([
      document.fonts.load(`600 13px ${fonts.sans}`),
      document.fonts.load(`500 8px ${fonts.mono}`),
    ]).catch(() => null);
    primaryLoads.set(key, pending);
  }
  return pending;
}
