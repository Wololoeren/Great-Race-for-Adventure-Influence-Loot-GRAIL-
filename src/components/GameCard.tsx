/* eslint-disable @next/next/no-img-element -- static export, no image optimiser */
import type { CSSProperties } from "react";
import RichText, { Glyph } from "./RichText";
import { locationImage } from "@/lib/locations";

/**
 * An adventure card as it lies on the Table.
 *
 * The anatomy follows the printed Adventure cards (marble header, framed art,
 * type ribbon, leather body, round tier medallions) so it reads as part of the
 * board game. The chunky gold rim, the gem and the hover lift are there so it
 * also feels like a card you pick up, not a row in a list.
 *
 * Presentational only: the Phase 2 card model will feed it.
 */

export interface CardTier {
  threshold: number;
  reward: string;
}

export interface CardTreasure {
  glyph: string;
  n: number;
}

export interface GameCardProps {
  name: string;
  art: string;
  kind: "event" | "combat";
  /** Combat and strength cards: up to three tiers, lowest first. */
  tiers?: CardTier[];
  /** Event cards: the printed effect. */
  effect?: string;
  /** What has piled up on the card while nobody took it. */
  treasure?: CardTreasure[];
  /** A small tilt, for a hand of cards that does not look like a spreadsheet. */
  tilt?: number;
}

export default function GameCard({ name, art, kind, tiers, effect, treasure, tilt = 0 }: GameCardProps) {
  return (
    <article
      className={`gameCard ${kind}`}
      style={{ "--tilt": `${tilt}deg` } as CSSProperties}
      aria-label={name}
    >
      <div className="gameCardInner">
        <header className="gcHeader">
          <h4>{name}</h4>
        </header>
        <div className="gcArt">
          <img src={locationImage(art)} alt="" loading="lazy" />
          <span className="gcType">{kind === "combat" ? "Combat" : "Event"}</span>
        </div>
        <div className="gcBody">
          {tiers ? (
            <ol className="gcTiers">
              {tiers.map((t) => (
                <li key={t.threshold}>
                  <span className="gcThreshold">{t.threshold}</span>
                  <span>
                    <RichText text={t.reward} />
                  </span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="gcEffect">
              <RichText text={effect ?? ""} />
            </p>
          )}
        </div>
      </div>
      <span className="gcGem" aria-hidden="true" />
      {treasure && treasure.length > 0 && (
        <span className="gcTreasure" title="Treasure on this card">
          {treasure.map((t) => (
            <span key={t.glyph}>
              +{t.n}
              <Glyph name={t.glyph} />
            </span>
          ))}
        </span>
      )}
    </article>
  );
}
