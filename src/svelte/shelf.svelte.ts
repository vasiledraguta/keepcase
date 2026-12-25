import type { Attachment } from "svelte/attachments";
import { mountShelf, type CaseShelfOptions } from "../mount";

export function caseShelf(
  options: () => CaseShelfOptions
): Attachment<HTMLElement> {
  return (container) => {
    const shelf = mountShelf(container);
    $effect(() => shelf.update(options()));
    return shelf.destroy;
  };
}
