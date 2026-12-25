<script lang="ts">
  import { GameCase, caseShelf, type CaseItem } from "../src/svelte";

  interface Props {
    item: CaseItem;
    items: CaseItem[];
    loadDetails?: (id: string) => Promise<object>;
  }

  let { item, items, loadDetails }: Props = $props();
</script>

<GameCase {item} class="hero" />
<div {@attach caseShelf(() => ({ items, loadDetails }))}>
  {#each items as { id } (id)}
    <button data-case={id} aria-label={id}></button>
  {/each}
</div>
