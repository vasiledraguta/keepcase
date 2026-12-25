<script lang="ts">
  import { GameCase, caseShelf, type CaseItem } from "../src/svelte";

  let { item, items }: { item: CaseItem; items: CaseItem[] } = $props();
</script>

<GameCase {item} class="hero" />
<div {@attach caseShelf(() => ({ items }))}>
  {#each items as { id } (id)}
    <button data-case={id} aria-label={id}></button>
  {/each}
</div>
