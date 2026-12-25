<script lang="ts">
  import { mountCase } from "../mount.js";
  import type { GameCaseProps } from "./index.js";

  let { class: className, style, ...options }: GameCaseProps = $props();
  let container: HTMLElement;

  $effect(() => {
    const mounted = mountCase(container);
    $effect(() => mounted.update({ ...options }));
    return mounted.destroy;
  });
</script>

<div bind:this={container} class={["keepcase-view", className]} {style}></div>
