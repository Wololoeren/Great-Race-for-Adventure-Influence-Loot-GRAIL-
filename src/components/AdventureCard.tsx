/* eslint-disable @next/next/no-img-element -- static export, no image optimiser */
import type { CSSProperties, KeyboardEvent } from "react";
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
  rowName,
  pileText,
  treasureKind,
  treasureText,
  type TreasureKind,
} from "@/cards/text";
import type { Card } from "@/cards/types";
import type { CardMods } from "@/game/engine";

/**
 * A GRAIL adventure card, drawn from the card model (src/cards).
 *
 * Marble header, framed art, a ribbon naming the cost, and a leather body
 * with one row per tier: the cost in a medallion and the reward. Under the
 * tiers, the card's one treasure: what it gains while it waits. The coin on
 * the rim shows the treasure piled up so far.
 */

/** The gem and ribbon colour follow the cost: red to fight or test Attack,
 * swamp green to test Defense, violet for Power, emerald to pay. */
const TONE: Record<string, string> = {
  combat: "combat",
  attack: "combat",
  defense: "combat defense",
  power: "event power",
  pay: "event pay",
  discard: "event",
  remove: "event",
  removeAbility: "event",
  sacrifice: "combat",
  bank: "combat",
};

export default function AdventureCard({
  card,
  pile,
  carried,
  doubled,
  tilt = 0,
  onTier,
  picked,
  golden,
  mods,
}: {
  card: Card;
  /** Treasure piled up on the card while it waited: shown on the coin. */
  pile?: number;
  /** Treasure of other kinds carried over from cards this one replaced. */
  carried?: Partial<Record<TreasureKind, number>>;
  /** Tiers whose reward a rule in play doubles (three-tier cards only). */
  doubled?: number[];
  tilt?: number;
  /** Makes the tier rows tappable: resolves (or picks) that tier. */
  onTier?: (tier: number) => void;
  /** The tier picked so far, highlighted. */
  picked?: number | null;
  /** What the rules in play change on the card: those parts glow. */
  mods?: CardMods;
  /** A Coop golden card drawn as a card: its family line, its reward text
   * (the same on every tier; without it, each tier's own) and the line
   * under the tiers in place of the treasure. */
  golden?: {
    family: string;
    reward?: string;
    footer: string;
    /** In place of the ribbon's cost type. */
    type?: string;
    /** Each tier's own text, in place of `reward` (the Trial of Legends). */
    rows?: string[];
  };
}) {
  const first = card.tiers[0].cost;
  const family = FAMILY[card.family];
  const what = discardWhat(first);
  const per = card.treasure.per;
  const own = treasureKind(card.treasure);
  // Its own pile first, then what it carries, one coin line per kind.
  const piles = new Map<TreasureKind, number>(pile ? [[own, pile]] : []);
  for (const [kind, n] of Object.entries(carried ?? {}) as [TreasureKind, number][]) {
    if (n > 0) piles.set(kind, (piles.get(kind) ?? 0) + n);
  }
  const coins = [...piles];
  return (
    <article
      className={`gameCard adventureCard ${TONE[first.kind]}${golden ? " goldenCard" : " silverCard"}`}
      style={{ "--tilt": `${tilt}deg` } as CSSProperties}
      aria-label={card.name}
    >
      <div className="gameCardInner">
        <header className="gcHeader">
          <h4>{card.name}</h4>
          <span className="acFamily">
            {golden ? golden.family : family.name}
            {card.permanent && card.family !== "permanentLimit" && " · Permanent"}
          </span>
        </header>
        <div className="gcArt">
          <img src={locationImage(card.art)} alt="" loading="lazy" />
          <span className="gcType">{golden?.type ?? (what ? `Discard ${what}` : costKind(first))}</span>
        </div>
        <div className="gcBody">
          <ol className="acTiers">
            {card.tiers.map((t, i) => (
              <li
                key={i}
                className={
                  [
                    doubled?.includes(i) && "acDoubled",
                    onTier && !mods?.closed[i] && "acPick",
                    picked === i && "acPicked",
                    mods?.closed[i] && "acClosed",
                  ]
                    .filter(Boolean)
                    .join(" ") || undefined
                }
                {...(onTier &&
                  !mods?.closed[i] && {
                    role: "button",
                    tabIndex: 0,
                    "aria-label": `Resolve ${rowName(card, i)}`,
                    onClick: () => onTier(i),
                    onKeyDown: (e: KeyboardEvent) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onTier(i);
                      }
                    },
                  })}
              >
                <span
                  className={`acCost${mods?.cost[i] ? (mods.cost[i] < 0 ? " modDown" : " modUp") : ""}`}
                  title={costText(t.cost).replace(/:[a-z_]+:/g, "").trim()}
                >
                  <RichText text={costChip(t.cost)} />
                </span>
                <span
                  className={
                    [mods?.rich[i] && "modRich", mods?.half[i] && "modPoor", mods?.bonus[i] && "modBonus"]
                      .filter(Boolean)
                      .join(" ") || undefined
                  }
                >
                  {mods?.closed[i] && <b className="acClosedTag">Closed</b>}
                  {mods?.half[i] && <b className="acHalf">½</b>}
                  {doubled?.includes(i) && <b className="acDouble">×2</b>}
                  <RichText text={golden?.rows?.[i] ?? golden?.reward ?? rewardsText(t.reward)} />
                </span>
              </li>
            ))}
          </ol>
          {golden ? (
            <p className="acTreasure">
              <RichText text={golden.footer} />
            </p>
          ) : (
            <p className={`acTreasure${mods?.treasure ? " modRich" : ""}`} title={`Gained for every ${per} this card waits on the Table`}>
              <span>Treasure</span> <RichText text={treasureText(card.treasure)} />
            </p>
          )}
        </div>
      </div>
      <span className="gcGem" aria-hidden="true" />
      {coins.length > 0 && (
        <span
          className={`gcTreasure${coins.length > 1 ? " gcMixed" : ""}`}
          title={`${coins
            .map(([kind, n]) => pileText(kind, n).replace(/:([a-z_]+):/g, "$1").trim())
            .join(", ")} piled up${coins.some(([kind]) => kind !== own) ? " (some carried over from a replaced card)" : ""}: whoever picks the card takes it`}
        >
          {coins.map(([kind, n]) => (
            <span key={kind}>
              {kind === "gold" || kind === "building" || kind === "valuable" || kind === "card" ? `+${n}` : `(${n})`}
              <Glyph name={TREASURE_GLYPH[kind]} />
            </span>
          ))}
        </span>
      )}
    </article>
  );
}
