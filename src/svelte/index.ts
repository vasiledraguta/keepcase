import type { ClassValue } from "svelte/elements";
import type { GameCaseOptions } from "../mount";

export interface GameCaseProps extends GameCaseOptions {
  class?: ClassValue;
  style?: string;
}

export { default as GameCase } from "./GameCase.svelte";
export { caseShelf } from "./shelf.svelte.js";
export type { CaseShelfOptions } from "../mount";
export type { CaseBackDetails, CaseItem, CaseState } from "../types";
