import { StrictMode, useState } from "react";
import { GameCase, useCaseShelf } from "@draguta/keepcase/react";
import { fonts, items, loadDetails } from "./shelf";

function Example() {
  const [index, setIndex] = useState(0);
  const step = (by: number) =>
    setIndex((index + by + items.length) % items.length);
  const shelf = useCaseShelf({ items, loadDetails, fonts });

  return (
    <>
      <GameCase
        item={items[index]}
        loadDetails={loadDetails}
        fonts={fonts}
        onStep={step}
      />
      <button type="button" onClick={() => step(1)}>
        Next game
      </button>
      <ul ref={shelf} className="covers">
        {items.map(({ id, title, cover }) => (
          <li key={id}>
            <button type="button" data-case={id}>
              <img src={cover} alt={title} />
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

export function ReactExample() {
  return (
    <StrictMode>
      <Example />
    </StrictMode>
  );
}
