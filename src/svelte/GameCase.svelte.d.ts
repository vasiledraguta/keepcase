import type { Component } from "svelte";
import type { GameCaseProps } from "./index.js";

declare const GameCase: Component<GameCaseProps>;
type GameCase = ReturnType<typeof GameCase>;
export default GameCase;
