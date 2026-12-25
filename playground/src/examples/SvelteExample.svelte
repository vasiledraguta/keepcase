<script lang="ts">
  import { GameCase, caseShelf } from "@draguta/keepcase/svelte";
  import { fonts, items, loadDetails } from "./shelf";

  let index = $state(0);
  const step = (by: number) => {
    index = (index + by + items.length) % items.length;
  };
</script>

<GameCase item={items[index]} {loadDetails} {fonts} onStep={step} />
<button type="button" onclick={() => step(1)}>Next game</button>
<ul {@attach caseShelf(() => ({ items, loadDetails, fonts }))} class="covers">
  {#each items as { id, title, cover } (id)}
    <li>
      <button type="button" data-case={id}>
        <img src={cover} alt={title} />
      </button>
    </li>
  {/each}
</ul>
