"use client";

import {
  useCallback,
  useEffect,
  useRef,
  type CSSProperties,
  type RefCallback,
} from "react";
import {
  mountCase,
  mountShelf,
  type CaseShelfOptions,
  type GameCaseOptions,
  type Mounted,
} from "./mount";

export interface GameCaseProps extends GameCaseOptions {
  className?: string;
  style?: CSSProperties;
}

function useMounted<Options>(
  mount: (container: HTMLElement) => Mounted<Options>,
  options: Options
): RefCallback<HTMLElement> {
  const mounted = useRef<Mounted<Options> | null>(null);
  const latest = useRef(options);

  useEffect(() => {
    latest.current = options;
    mounted.current?.update(options);
  });

  return useCallback(
    (container: HTMLElement | null) => {
      mounted.current?.destroy();
      mounted.current = container && mount(container);
      mounted.current?.update(latest.current);
    },
    [mount]
  );
}

export function GameCase({ className, style, ...options }: GameCaseProps) {
  const container = useMounted(mountCase, options);
  const classes = className ? `keepcase-view ${className}` : "keepcase-view";
  return <div ref={container} className={classes} style={style} />;
}

export function useCaseShelf(
  options: CaseShelfOptions
): RefCallback<HTMLElement> {
  return useMounted(mountShelf, options);
}

export type { CaseShelfOptions } from "./mount";
export type { CaseBackDetails, CaseItem, CaseState } from "./types";
