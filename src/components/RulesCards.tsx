"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import AdventureCard from "./AdventureCard";
import AugmentationCard from "./AugmentationCard";
import GoldenCard from "./GoldenCard";
import LegendCard from "./LegendCard";
import { FinalBattleCard } from "./FinalCards";
import { FINAL_KINDS, FINAL_NAME, type FinalKind } from "@/game/finals";
import { MarketBody, VISIT_NAME } from "./game/Market";
import { card } from "@/cards/catalogue";
import { AUGMENTATIONS } from "@/cards/augmentations";
import { golden, type GoldenId } from "@/game/golden";
import type { Visit } from "@/game/market";
import { readCardRefs, type CardRef } from "@/lib/cardRefs";

interface Shown {
  ref: CardRef;
  name: string;
  face: ReactNode;
}

/** A reference as a card to show, or null for a visit (or an unknown id). */
function cardFor(ref: CardRef): Shown | null {
  const [kind, ...rest] = ref.split(":");
  const id = rest.join(":");
  if (kind === "c") {
    const c = card(id);
    return c ? { ref, name: c.name, face: <AdventureCard card={c} /> } : null;
  }
  if (kind === "r") {
    const rule = AUGMENTATIONS.find((a) => a.id === id);
    return rule ? { ref, name: rule.name, face: <AugmentationCard rule={rule} /> } : null;
  }
  if (kind === "l") return { ref, name: "Trial of Legends", face: <LegendCard /> };
  if (kind === "f" && (FINAL_KINDS as string[]).includes(id)) {
    return { ref, name: FINAL_NAME[id as FinalKind], face: <FinalBattleCard kind={id as FinalKind} /> };
  }
  if (kind === "g") {
    return { ref, name: golden(id as GoldenId).name, face: <GoldenCard id={id as GoldenId} /> };
  }
  return null;
}

const isVisit = (ref: CardRef): ref is `m:${Visit}` => ref === "m:trade" || ref === "m:warMachine";

/**
 * The rules page's card viewer: the "?" after text that names cards (put
 * there by lib/cardRefs) opens a panel with those cards; a card opens big.
 */
export default function RulesCards() {
  const [refs, setRefs] = useState<CardRef[] | null>(null);
  const [big, setBig] = useState<CardRef | null>(null);
  const dialog = useRef<HTMLDivElement>(null);
  // Focus the panel, from its top: a button at its foot would scroll it down.
  useEffect(() => {
    if (refs) dialog.current?.focus({ preventScroll: true });
  }, [refs, big]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const button = (e.target as Element | null)?.closest?.(".cardsHelp");
      if (!(button instanceof HTMLElement)) return;
      e.preventDefault();
      setBig(null);
      setRefs(readCardRefs(button.dataset.cards ?? ""));
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  useEffect(() => {
    if (!refs) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (big) setBig(null);
      else setRefs(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [refs, big]);

  if (!refs) return null;
  const cards = refs.map(cardFor).filter((c): c is Shown => c !== null);
  const visits = refs.filter(isVisit).map((r) => r.slice(2) as Visit);
  const close = () => setRefs(null);
  // One card alone opens big at once.
  const shown = big ? cards.find((c) => c.ref === big) : cards.length === 1 && !visits.length ? cards[0] : undefined;
  const title = [...visits.map((v) => VISIT_NAME[v]), ...cards.map((c) => c.name)].join(", ");

  return (
    <div className="focusBackdrop" onClick={close}>
      <div
        ref={dialog}
        tabIndex={-1}
        className="focus helpDialog rulesCardsDialog"
        role="dialog"
        aria-modal="true"
        aria-label={`The cards: ${title}`}
        onClick={(e) => e.stopPropagation()}
      >
        {shown ? (
          <>
            <p className="eyebrow">In the rules</p>
            <h2 className="offerTitle">{shown.name}</h2>
            <div className="focusCard rulesCardBig">{shown.face}</div>
            {big ? (
              <button className="btnResolve" onClick={() => setBig(null)}>
                Back to the cards
              </button>
            ) : (
              <button className="btnResolve" onClick={close}>
                Close
              </button>
            )}
          </>
        ) : (
          <>
            <p className="eyebrow">In the rules</p>
            <h2 className="offerTitle">{cards.length + visits.length === 1 ? title : "The cards named here"}</h2>
            {cards.length > 1 && <p className="marketLead">Tap a card to see it big.</p>}
            {visits.map((v) => (
              <section key={v} className="rulesVisit">
                {(cards.length > 0 || visits.length > 1) && <h3>{VISIT_NAME[v]}</h3>}
                <MarketBody visit={v} />
              </section>
            ))}
            {cards.length > 0 && (
              <div className="rulesCardGrid">
                {cards.map((c) => (
                  <button
                    key={c.ref}
                    type="button"
                    className="rulesCardPick"
                    aria-label={`View ${c.name}`}
                    onClick={() => setBig(c.ref)}
                  >
                    {c.face}
                  </button>
                ))}
              </div>
            )}
            <button className="btnResolve" onClick={close}>
              Close
            </button>
          </>
        )}
      </div>
    </div>
  );
}
