import AdventureCard from "./AdventureCard";
import { ROMAN } from "@/cards/difficulty";
import { DIFFICULTY_NAME } from "@/cards/text";
import { LEGEND_LEVEL, LEGEND_VP, legendCard, legendDifficulties } from "@/game/coop";
import type { GameState } from "@/game/engine";

/**
 * Coop's Trial of Legends, a legendary golden card: three level VII fights
 * for 2 victory points each, in play once the party has failed 3 Victory
 * point cards. Without a game, as it comes into play.
 */
export default function LegendCard({ game, onTier }: { game?: GameState; onTier?: (tier: number) => void }) {
  return (
    <div className="legendCard">
      <AdventureCard
        card={legendCard(game)}
        onTier={onTier}
        golden={{
          family: "Legendary golden card · Coop",
          type: `Combat · Level ${ROMAN[LEGEND_LEVEL]}`,
          rows: legendDifficulties(game).map((d) => `${DIFFICULTY_NAME[d]}: ${LEGEND_VP} Victory points`),
          footer: "Each win makes that fight a difficulty harder",
        }}
      />
    </div>
  );
}
