export interface CaseDock {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type CaseDockSource = CaseDock | (() => CaseDock);

export interface CaseSpineSprite {
  /** Sprite sheet image URL(s) layered in order (e.g. art strip + logo strip). */
  sheets: string[];
  /** Zero-based column index inside each sprite sheet. */
  index: number;
  /** Logical spine width in px (defaults to 22). */
  width?: number;
  /** Logical spine height in px (defaults to 294). */
  height?: number;
  /** Vertical title padding in logical px (defaults to 14). */
  pad?: number;
  /** Tracking divisor applied to font size (defaults to 12). */
  tracking?: number;
}

export interface CaseSpine {
  /** Solid base color behind the spine art (defaults to item.color or "#1a1a1a"). */
  tone?: string;
  /** Optional standalone spine image URL. */
  image?: string;
  /** Optional horizontal sprite-sheet descriptor for shelf sprite strips. */
  sprite?: CaseSpineSprite;
  /** Skip fallback rotated title text when the spine image already includes a logo. */
  hasLogo?: boolean;
  /** Fallback title font size in logical spine px (defaults to auto-fit). */
  fontSize?: number;
  /** Fallback title text color (defaults to "#f2ecdf"). */
  ink?: string;
  /** Horizontal lighting gradient stops `[percent, cssColor]`. */
  lighting?: [number, string][];
}

export interface CaseDisc {
  /** Optional transparent disc logo image URL. */
  logo?: string;
  art?: string;
  /** Outer band ink hex color (defaults to "#1b1b1b"). */
  ink?: string;
}

export interface CaseItem {
  id: string;
  title: string;
  /** Front cover image URL. */
  cover: string;
  /** Short subtitle or year shown on the back cover and disc (e.g. "1998"). */
  meta?: string;
  /** Base color used for the back cover wash and fallback spine (defaults to "#1a1a1a"). */
  color?: string;
  plastic?: string;
  translucent?: boolean;
  foil?: string;
  developer?: string;
  publisher?: string;
  spine?: CaseSpine;
  disc?: CaseDisc;
}

export interface CaseBackDetails {
  blurb?: string;
  note?: string;
  developer?: string;
  publisher?: string;
  /** Screenshot URLs drawn on the back cover. */
  shots?: string[];
  logo?: string;
}

export interface CaseFonts {
  /** Sans-serif font stack for titles, captions, and spine text. */
  sans?: string;
  /** Monospace font stack for metadata, credits, and disc ring etching. */
  mono?: string;
  /** Handwritten font stack for the taped note inside the case. */
  hand?: string;
}

export interface CaseState {
  open: boolean;
  inspecting: boolean;
}

export interface CaseViewerHooks {
  onChange?: (state: CaseState) => void;
  onShown?: () => void;
  onClosing?: () => void;
  onClosed?: () => void;
  onStep?: (direction: 1 | -1) => void;
  onError?: (error: unknown) => void;
}

export interface CaseViewerOptions {
  /** Custom font stacks used on canvas-rendered textures. */
  fonts?: CaseFonts;
  /** Optional async loader for back-cover details and note text when a case opens. */
  loadDetails?: (id: string) => Promise<CaseBackDetails | null | undefined>;
  /** Fired whenever the active case changes (item id when shown, null when closed). */
  onActiveChange?: (id: string | null) => void;
  /** Fired when a required asset (such as the front cover) fails to load. */
  onError?: (error: unknown) => void;
  /** Move keyboard focus to the viewer when a case opens (defaults to true). */
  autoFocus?: boolean;
  /** Pre-compile WebGL shaders immediately on creation (defaults to true). */
  warmUp?: boolean;
  pace?: number;
}

export interface CaseViewer {
  /** Show a game case, animating from an optional dock rect (or directly centered if omitted). */
  show(item: CaseItem, dock?: CaseDockSource, hooks?: CaseViewerHooks): void;
  /** Close the currently open case, returning it to its dock if one was provided. */
  requestClose(): void;
  /** Update the handwritten note inside the currently active case. */
  setNote(id: string, note: string | undefined): void;
  /** Update back-cover details and screenshots for the currently active case. */
  setBack(id: string, details: CaseBackDetails): void;
  /** Preload a case's images and fonts ahead of showing it. */
  preload(item: CaseItem): void;
  /** Pre-compile Three.js shaders and render pipelines. */
  warmUp(): Promise<void>;
  toggle(): void;
  flip(): void;
  toggleDisc(): void;
  setPlastic(finish: { color?: string; translucent?: boolean }): void;
  /** Dispose WebGL resources, observers, event listeners, and DOM nodes. */
  destroy(): void;
}
