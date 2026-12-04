"use client";

import { useState } from "react";
import AdventureCard from "../AdventureCard";
import AugmentationCard from "../AugmentationCard";
import { augmentation, isAugmentation } from "@/cards/augmentations";
import { card as cardById } from "@/cards/catalogue";
import type { LogEntry } from "@/game/engine";

/** The name of a card or rule, or undefined if it left the deck since. */
const nameOf = (id: string) => (isAugmentation(id) ? augmentation(id)?.name : cardById(id)?.name);

/** A card's name, shown with the card: on hover with a mouse, or pinned
 * open by a click or tap until clicked again or left. */
export function CardName({ id }: { id: string }) {
  const [hover, setHover] = useState(false);
  const [pinned, setPinned] = useState(false);
  const rule = isAugmentation(id) ? augmentation(id) : undefined;
  const card = rule ? undefined : cardById(id);
  const open = hover || pinned;
  if (!rule && !card) return null;
  return (
    <span
      className="cardName"
      onPointerEnter={(e) => e.pointerType === "mouse" && setHover(true)}
      onPointerLeave={() => setHover(false)}
    >
      <button
        type="button"
        className="cardNameBtn"
        aria-expanded={open}
        onClick={() => setPinned((p) => !p)}
        onBlur={() => setPinned(false)}
      >
        {rule?.name ?? card?.name}
      </button>
      {open && (
        <span className="cardPeek" role="tooltip">
          {rule ? <AugmentationCard rule={rule} /> : card && <AdventureCard card={card} />}
        </span>
      )}
    </span>
  );
}

/** A log line, with the cards it names shown on hover. */
export function LogText({ entry }: { entry: LogEntry }) {
  const parts: React.ReactNode[] = [];
  let rest = entry.text;
  (entry.cards ?? []).forEach((id, i) => {
    const name = nameOf(id);
    const at = name ? rest.indexOf(name) : -1;
    if (!name || at < 0) return;
    parts.push(rest.slice(0, at), <CardName key={i} id={id} />);
    rest = rest.slice(at + name.length);
  });
  parts.push(rest);
  return <>{parts}</>;
}
