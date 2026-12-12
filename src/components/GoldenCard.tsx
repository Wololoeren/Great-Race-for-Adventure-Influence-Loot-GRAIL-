import AdventureCard from "./AdventureCard";
import { golden, goldenAsCard, goldenFooter, type GoldenId } from "@/game/golden";
import type { Card } from "@/cards/types";

/**
 * A Coop golden card, drawn like the Table's cards: the cost of each tier in
 * a medallion and its type on the ribbon, each tier giving the same reward
 * (or, for the Imperial Treasury and the Pillar of Prowess, its own).
 * `card` is the card as the game has priced it so far; without it, the card
 * as it starts the game.
 */
export default function GoldenCard({
  id,
  card,
  onTier,
}: {
  id: GoldenId;
  card?: Card;
  /** Makes the tier rows tappable, as on the Table's cards. */
  onTier?: (tier: number) => void;
}) {
  const g = golden(id);
  return (
    <AdventureCard
      card={card ?? goldenAsCard(id)}
      onTier={onTier}
      golden={{ family: "Golden card · Coop", reward: g.tiers ? undefined : g.text, footer: goldenFooter(id) }}
    />
  );
}
