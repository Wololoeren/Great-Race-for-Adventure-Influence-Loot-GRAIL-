import type { Metadata } from "next";
import AugmentationCard from "@/components/AugmentationCard";
import CardGallery from "@/components/CardGallery";
import CardTabs from "@/components/CardTabs";
import GoldenCard from "@/components/GoldenCard";
import LegendCard from "@/components/LegendCard";
import { FinalBattleCard, WarlordArmy } from "@/components/FinalCards";
import { FINAL_KINDS, FINAL_NAME, MAX_UNITS, WARLORD_FIGHTS } from "@/game/finals";
import { AUGMENTATIONS } from "@/cards/augmentations";
import { CARDS } from "@/cards/catalogue";
import { GOLDEN } from "@/game/golden";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";

export const metadata: Metadata = {
  title: "Cards — GRAIL",
  description:
    "Every card in GRAIL: the adventure deck, the Coop golden cards and final battles, and the meta-rule augmentations, with their costs and rewards.",
};

/** The golden cards, one row per reward: Pay, Attack, Defense and Power. */
const GOLDEN_KINDS = GOLDEN.filter((g) => g.cost === "pay");

/** What each final battle is, under its card. */
const FINAL_CAPTION = {
  horde: "A stack of neutral units from the hardest difficulty chosen, two fight levels by the game's length. Pay 1, 2 or 3 valuables to fight 5, 4 or 3 units off the top; empty the stack to win.",
  alliance:
    "One free fight per player against the armies of factions nobody plays, 3 standing at a time. Each army is as big as the hardest difficulty and the length make it.",
  gauntlet: "One free level VII fight per player, at the hardest difficulty chosen.",
  warlords: `One free fight per player against armies from a pool of ${WARLORD_FIGHTS.length}, 3 standing at a time. Each is about as hard as a level VII Hard fight, in at most ${MAX_UNITS} units.`,
} as const;

/** Every card, a tab per kind: the adventure deck (filterable by what a card
 * gives and what it costs), the golden cards, the final battles and the
 * rules. */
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
            id: "final",
            label: "Final battles",
            note: `${FINAL_KINDS.length} · Coop`,
            content: (
              <section className="ruleGallery">
                <p className="boardCaption">
                  Coop only. One final battle is chosen at setup, or drawn at random, and lies beside the Table.
                  It unlocks at the party&apos;s goal; fighting it is a player&apos;s pick for the turn, and beating
                  it before the last round ends wins the game. Shown for 4 players in a Long game, with Hard the
                  hardest difficulty.
                </p>
                <div className="galleryGrid">
                  {FINAL_KINDS.map((k) => (
                    <figure key={k} className="finalShow">
                      <FinalBattleCard kind={k} />
                      <figcaption>
                        <b>{FINAL_NAME[k]}.</b> {FINAL_CAPTION[k]}
                      </figcaption>
                    </figure>
                  ))}
                </div>
                <div className="goldenGroup">
                  <h2 className="sectionTitle">
                    <span>The Warlords&apos; armies</span>
                  </h2>
                  <p className="boardCaption">
                    The pool the Warlords&apos; Muster draws from. An army that needs a faction which is not
                    available (owned and not played) is left out of the game. Faction units are given by tier, 1
                    the weakest and 7 the strongest, one unit per tier; &ldquo;an unused faction&rdquo; is one
                    nobody plays, which the players choose. &ldquo;Neutral&rdquo; marks the neutral units of an
                    army with faction units too.
                  </p>
                  <ol className="warlordList">
                    {WARLORD_FIGHTS.map((f) => (
                      <li key={f.id}>
                        <WarlordArmy fight={f} />
                      </li>
                    ))}
                  </ol>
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
