import type { Metadata } from "next";
import AugmentationCard from "@/components/AugmentationCard";
import CardGallery from "@/components/CardGallery";
import CardTabs from "@/components/CardTabs";
import GoldenCard from "@/components/GoldenCard";
import LegendCard from "@/components/LegendCard";
import { AUGMENTATIONS } from "@/cards/augmentations";
import { CARDS } from "@/cards/catalogue";
import { GOLDEN } from "@/game/golden";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";

export const metadata: Metadata = {
  title: "Cards — GRAIL",
  description:
    "Every card in GRAIL: the adventure deck, the Coop golden cards and the meta-rule augmentations, with their costs and rewards.",
};

/** The golden cards, one row per reward: Pay, Attack, Defense and Power. */
const GOLDEN_KINDS = GOLDEN.filter((g) => g.cost === "pay");

/** Every card, a tab per kind: the adventure deck (filterable by what a card
 * gives and what it costs), the golden cards and the rules. */
export default function CardsPage() {
  return (
    <main className="app">
      <SiteHeader current="cards" />
      <div className="rulesTitle">
        <p className="eyebrow">Every card in the game</p>
        <h1>Cards</h1>
      </div>
      <CardTabs
        tabs={[
          {
            id: "adventure",
            label: "Adventure cards",
            note: `${CARDS.length}`,
            content: <CardGallery />,
          },
          {
            id: "golden",
            label: "Golden cards",
            note: `${GOLDEN.length + 1} · Coop`,
            content: (
              <section className="ruleGallery">
                <p className="boardCaption">
                  Coop only. The golden cards chosen at setup lie beside the Table and never leave: one may be used
                  each turn, before or after the card from the Table. Each reward comes in four costs. Pay: each
                  price rises by its base when it is paid. Attack, Defense and Power: each tier rises by 2 when it
                  is won. Shown at their starting prices.
                </p>
                {GOLDEN_KINDS.map((base) => (
                  <div key={base.kind} className="goldenGroup">
                    <h2 className="sectionTitle">
                      <span>{base.name}</span>
                    </h2>
                    <div className="galleryGrid">
                      {GOLDEN.filter((g) => g.kind === base.kind).map((g) => (
                        <GoldenCard key={g.id} id={g.id} />
                      ))}
                    </div>
                  </div>
                ))}
                <div className="goldenGroup">
                  <h2 className="sectionTitle">
                    <span>Trial of Legends</span>
                  </h2>
                  <p className="boardCaption">
                    Legendary, not chosen at setup: it joins the golden cards once the party has failed 3 Victory
                    point cards. Each win makes that fight a difficulty harder.
                  </p>
                  <div className="galleryGrid">
                    <LegendCard />
                  </div>
                </div>
              </section>
            ),
          },
          {
            id: "rules",
            label: "Meta-rule augmentations",
            note: `${AUGMENTATIONS.length}`,
            content: (
              <section className="ruleGallery">
                <p className="boardCaption">
                  A deck of their own. At the start of every round, the rules in play are discarded and new ones
                  are drawn, as many as chosen at setup. They take no slot on the Table and last until the round
                  ends.
                </p>
                <div className="galleryGrid">
                  {AUGMENTATIONS.map((a) => (
                    <AugmentationCard key={a.id} rule={a} />
                  ))}
                </div>
              </section>
            ),
          },
        ]}
      />
      <SiteFooter />
    </main>
  );
}
