/* eslint-disable @next/next/no-img-element -- static export, no image optimiser */
import type { CSSProperties } from "react";
import RichText, { Glyph } from "./RichText";
import { locationImage } from "@/lib/locations";
import {
  FAMILY,
  TREASURE_GLYPH,
  costChip,
  costKind,
  costText,
  discardWhat,
  rewardsText,
  treasureKind,
  treasureText,
} from "@/cards/text";
import type { Card } from "@/cards/types";

/**
 * A GRAIL adventure card, drawn from the card model (src/cards).
 *
 * Marble header, framed art, a ribbon naming the cost, and a leather body
 * with one row per tier: the cost in a medallion and the reward. Under the
 * tiers, the card's one treasure: what it gains while it waits. The coin on
 * the rim shows the treasure piled up so far.
 */

/** The gem and ribbon colour follow the cost: red to fight, blue to pay. */
const TONE: Record<string, string> = {
  combat: "combat",
  attack: "combat",
  power: "event power",
  pay: "event pay",
  discard: "event",
  sacrifice: "combat",
};

export default function AdventureCard({
  card,
  pile,
  doubled,
  tilt = 0,
}: {
  card: Card;
  /** Treasure piled up on the card while it waited: shown on the coin. */
  pile?: number;
  /** A tier whose reward a rule in play doubles (three-tier cards only). */
  doubled?: number;
  tilt?: number;
}) {
  const first = card.tiers[0].cost;
  const family = FAMILY[card.family];
  const what = discardWhat(first);
  // A mine without a picture shows the resource it produces.
  const mined = card.tiers[0].reward.find((r) => r.kind === "mine");
  const placeholder = mined?.kind === "mine" ? mined.res : family.glyph;
  const per = card.treasure.per;
  return (
    <article
      className={`gameCard adventureCard ${TONE[first.kind]}`}
      style={{ "--tilt": `${tilt}deg` } as CSSProperties}
      aria-label={card.name}
    >
      <div className="gameCardInner">
        <header className="gcHeader">
          <h4>{card.name}</h4>
          <span className="acFamily">
            {family.name}
            {card.permanent && " · Permanent"}
          </span>
        </header>
        <div className={card.art ? "gcArt" : "gcArt noArt"}>
          {card.art ? (
            <img src={locationImage(card.art)} alt="" loading="lazy" />
          ) : (
            <Glyph name={placeholder} />
          )}
          <span className="gcType">{what ? `Discard ${what}` : costKind(first)}</span>
        </div>
        <div className="gcBody">
          <ol className="acTiers">
            {card.tiers.map((t, i) => (
              <li key={i} className={doubled === i ? "acDoubled" : undefined}>
                <span className="acCost" title={costText(t.cost).replace(/:[a-z_]+:/g, "").trim()}>
                  <RichText text={costChip(t.cost)} />
                </span>
                <span>
                  {doubled === i && <b className="acDouble">×2</b>}
                  <RichText text={rewardsText(t.reward)} />
                </span>
              </li>
            ))}
          </ol>
          <p className="acTreasure" title={`Gained for every ${per} this card waits on the Table`}>
            <span>Treasure</span> <RichText text={treasureText(card.treasure)} />
          </p>
        </div>
      </div>
      <span className="gcGem" aria-hidden="true" />
      {pile !== undefined && pile > 0 && (
        <span className="gcTreasure" title={`${pile} treasure piled up: whoever picks the card takes it`}>
          <span>
            +{pile}
            <Glyph name={TREASURE_GLYPH[treasureKind(card.treasure)]} />
          </span>
        </span>
      )}
    </article>
  );
}
