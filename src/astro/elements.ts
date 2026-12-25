import {
  mountCase,
  mountShelf,
  type CaseShelfOptions,
  type GameCaseOptions,
  type Mounted,
} from "../mount";
import type { CaseBackDetails } from "../types";

interface ElementProps {
  class?: string;
  style?: string;
}

export interface GameCaseProps
  extends
    ElementProps,
    Pick<
      GameCaseOptions,
      "item" | "fonts" | "pace" | "autoFocus" | "warmUp" | "dismissible"
    > {
  details?: CaseBackDetails;
  detailsUrl?: string;
}

export interface CaseShelfProps
  extends
    ElementProps,
    Pick<
      CaseShelfOptions,
      "items" | "fonts" | "pace" | "autoFocus" | "warmUp"
    > {
  details?: Record<string, CaseBackDetails>;
  detailsUrl?: string;
}

async function fetchDetails(pattern: string | undefined, id: string) {
  if (!pattern) return undefined;
  const url = pattern.replaceAll("[id]", () => encodeURIComponent(id));
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url} returned ${response.status}`);
  return (await response.json()) as CaseBackDetails;
}

function define<Props, Options>(
  name: string,
  mount: (container: HTMLElement) => Mounted<Options>,
  toOptions: (props: Props, onError: (error: unknown) => void) => Options
) {
  if (customElements.get(name)) return;

  class KeepcaseElement extends HTMLElement {
    static observedAttributes = ["data-props"];
    mounted: Mounted<Options> | null = null;

    connectedCallback() {
      this.mounted = mount(this);
      this.refresh();
    }

    disconnectedCallback() {
      this.mounted?.destroy();
      this.mounted = null;
    }

    attributeChangedCallback() {
      this.refresh();
    }

    refresh() {
      const script = this.querySelector(":scope > script[data-case-props]");
      const props: Props = JSON.parse(
        this.dataset.props ?? script?.textContent ?? "{}"
      );
      this.mounted?.update(toOptions(props, (error) => this.report(error)));
    }

    report(error: unknown) {
      this.dispatchEvent(
        new CustomEvent("keepcase-error", { detail: error, bubbles: true })
      );
    }
  }

  customElements.define(name, KeepcaseElement);
}

export function defineGameCase() {
  define<GameCaseProps, GameCaseOptions>(
    "keepcase-case",
    mountCase,
    ({ details, detailsUrl, ...options }, onError) => ({
      ...options,
      onError,
      loadDetails: async (id) => details ?? fetchDetails(detailsUrl, id),
    })
  );
}

export function defineCaseShelf() {
  define<CaseShelfProps, CaseShelfOptions>(
    "keepcase-shelf",
    mountShelf,
    ({ details, detailsUrl, items = [], ...options }, onError) => ({
      ...options,
      items,
      onError,
      loadDetails: async (id) => details?.[id] ?? fetchDetails(detailsUrl, id),
    })
  );
}
