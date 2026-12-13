"use client";

import { useEffect } from "react";
import RichText from "../RichText";
import { costText, isChoice, treasureText } from "@/cards/text";
import { GOLDEN_BASE, STRENGTH_STEP, golden, type GoldenId } from "@/game/golden";
import {
  HORDE_FIGHTS,
  allianceArmy,
  allianceFights,
  allianceFront,
  finalFights,
  gauntletWins,
  hardest,
  warlordFront,
  LEGEND_FAILS,
  LEGEND_LEVEL,
  LEGEND_NAME,
  LEGEND_VP,
  goldenPrice,
  hordeStack,
  hordeUnlocked,
  legendDifficulties,
  vpGoal,
} from "@/game/coop";
import { ROMAN } from "@/cards/difficulty";
import { armyText } from "@/game/alliance";
import { DIFFICULTY_NAME } from "@/cards/text";
import { warlordText } from "@/game/finals";
import { gauntletFightText } from "../FinalCards";
import { asPlayed, cardOf, type GameState } from "@/game/engine";
import { goldenRewardSteps, goldenTierHelp, pileHelp, tierHelp, type TierHelp } from "@/game/help";
import type { CostHelp } from "@/lib/rules";
import type { Resource } from "@/cards/types";

const RES: Resource[] = ["gold", "building", "valuable"];

/** What the "?" on a card explains: a Table card, a golden card or the
 * final battle. */
export type HelpTarget =
  | { kind: "table"; index: number }
  | { kind: "golden"; id: GoldenId }
  | { kind: "legend" }
  | { kind: "horde" }
  | { kind: "alliance" }
  | { kind: "gauntlet" }
  | { kind: "warlords" };

/** The "?" in a card's upper right corner. It sits inside the card's slot,
 * so it keeps its clicks and keys from picking the card. */
export function HelpButton({ name, onOpen }: { name: string; onOpen: () => void }) {
  return (
    <button
      type="button"
      className="cardHelpBtn"
      aria-label={`How ${name} works`}
      title="How this card works"
      onClick={(e) => {
        e.stopPropagation();
        onOpen();
      }}
      onKeyDown={(e) => e.stopPropagation()}
    >
      ?
    </button>
  );
}

/** Closes a dialog on Escape. */
function useEscape(onClose: () => void) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
}

function Steps({ steps }: { steps: string[] }) {
  return (
    <ol className="helpSteps">
      {steps.map((s, i) => (
        <li key={i}>
          <RichText text={s} />
        </li>
      ))}
    </ol>
  );
}

function Tiers({ tiers }: { tiers: TierHelp[] }) {
  return (
    <div className="helpTiers">
      {tiers.map((t) => (
        <div key={t.label} className="helpTier">
          <h4>
            {t.label}
            {t.cost && (
              <>
                {" · "}
                <RichText text={t.cost} />
              </>
            )}
            {t.doubled && <b className="acDouble">×2</b>}
          </h4>
          <Steps steps={t.steps} />
          {t.doubled && <p className="helpNote">A rule in play doubles this tier: do its reward twice. A unit to recruit comes once, a step cheaper (shown above).</p>}
        </div>
      ))}
    </div>
  );
}

/** The rules' explanation of a cost, from docs/RULES.md. */
function Rules({ html }: { html?: string }) {
  if (!html) return null;
  return <div className="helpRules" dangerouslySetInnerHTML={{ __html: html }} />;
}

/** How a card works: how to cover its cost, what each tier gives as steps
 * at the table, its treasure now, and what happens to it after. */
export function CardHelp({
  game,
  target,
  costHelp,
  onClose,
}: {
  game: GameState;
  target: HelpTarget;
  costHelp: CostHelp;
  onClose: () => void;
}) {
  useEscape(onClose);
  let title = "";
  let body: React.ReactNode = null;

  if (target.kind === "table") {
    const t = game.table[target.index];
    if (!t) return null;
    const c = asPlayed(game, cardOf(t.id));
    const cost = c.tiers[0].cost;
    const pile = pileHelp(game, target.index);
    title = c.name;
    body = (
      <>
        <section>
          <h3>How to cover the cost</h3>
          <p>
            {isChoice(c) ? (
              <>
                Every row asks the same: <RichText text={costText(cost)} />. They are three choices, not harder tiers.
              </>
            ) : (
              <>
                Every tier asks the same kind of cost, at three sizes: <RichText text={costText(cost)} /> for tier I.
              </>
            )}
          </p>
          <Rules html={costHelp[cost.kind]} />
        </section>
        <section>
          <h3>The rewards</h3>
          <p>{isChoice(c) ? "Choose one:" : "Gain the tier you paid or won, in the order written:"}</p>
          <Tiers tiers={tierHelp(game, target.index)} />
          <p className="helpNote">
            <RichText text="Every card resolved also gives 1 :experience: experience." />
          </p>
        </section>
        <section>
          <h3>The treasure</h3>
          <p>
            <RichText text={`It gains ${treasureText(c.treasure)} while it waits on the Table.`} />{" "}
            {pile ? (
              <>
                On it now: <RichText text={pile} />.
              </>
            ) : (
              "Nothing on it yet."
            )}
          </p>
          <p>Whoever resolves the card takes the whole pile, last, after the reward; even if they fail.</p>
        </section>
        <section>
          <h3>After</h3>
          <p>
            This is a Table card: once you resolve it (or fail it), it goes to the discard pile and its slot
            stays empty until the next player fills the Table.
          </p>
        </section>
      </>
    );
  } else if (target.kind === "golden") {
    const g = golden(target.id);
    title = g.label;
    const reward =
      g.kind === "maelstrom"
        ? [
            "Choose 2 cards on the Table (1, if only 1 is left).",
            "Both go to the discard pile.",
            "2 new cards from the deck take their slots at once, each with the treasure that was on the card it replaced.",
          ]
        : goldenRewardSteps(target.id);
    if (g.cost !== "pay") {
      body = (
        <>
          <section>
            <h3>How to cover the cost</h3>
            <p>
              A strength test, like the Table&apos;s strength cards: pick the tier you take on, then test.{" "}
              {g.tiers
                ? "Each tier gives its own reward."
                : "Every tier gives the same reward; they are three ways to pay for it."}
            </p>
            <Rules html={costHelp[g.cost]} />
          </section>
          <section>
            <h3>The tiers</h3>
            <Tiers tiers={goldenTierHelp(game, target.id)} />
            {g.kind === "maelstrom" && <Steps steps={reward} />}
            <p className="helpNote">A failed test gives nothing, but it is still your golden card for the turn.</p>
          </section>
          <section>
            <h3>After</h3>
            <p>
              This is a golden card: it is not removed, but every win raises the tier you won by {STRENGTH_STEP},
              for this card only. You may use one golden card a turn, before or after your card from the Table.
            </p>
          </section>
        </>
      );
    } else {
      body = (
        <>
          <section>
            <h3>How to cover the cost</h3>
            <p>
              <RichText
                text={`Pay one of the three prices to the bank: ${RES.map((r) => `${goldenPrice(game, target.id, r)} :${r}:`).join(", ")}.${g.tiers ? " The resource you pay picks the reward." : ""}`}
              />
            </p>
            <Rules html={costHelp.pay} />
          </section>
          <section>
            <h3>The reward</h3>
            <Steps steps={reward} />
          </section>
          <section>
            <h3>After</h3>
            <p>
              <RichText
                text={`This is a golden card: it is not removed, but the price you paid rises by its base (${RES.map((r) => `${GOLDEN_BASE[r]} :${r}:`).join(", ")}), for this card only. You may use one golden card a turn, before or after your card from the Table.`}
              />
            </p>
          </section>
        </>
      );
    }
  } else if (target.kind === "legend") {
    title = LEGEND_NAME;
    const fights = legendDifficulties(game);
    body = (
      <>
        <section>
          <h3>How to cover the cost</h3>
          <p>
            A fight, like the Table&apos;s Combat cards: pick a tier and fight its level {ROMAN[LEGEND_LEVEL]} units on
            the Combat board, at the difficulty shown. Now: {fights.map((d, i) => `tier ${["I", "II", "III"][i]} ${d}`).join(", ")}.
          </p>
          <Rules html={costHelp.combat} />
        </section>
        <section>
          <h3>The reward</h3>
          <p>Every tier gives the party {LEGEND_VP} victory points; the app counts them. A lost fight gives nothing, but it is still your golden card for the turn.</p>
        </section>
        <section>
          <h3>After</h3>
          <p>
            The card stays. Every win makes the fight of the tier you won one difficulty harder, up to Impossible. It
            came into play because the party failed {LEGEND_FAILS} Victory point cards. You may use one golden card a
            turn, before or after your card from the Table.
          </p>
        </section>
      </>
    );
  } else if (target.kind === "alliance") {
    title = "Faction Alliance";
    const army = armyText(allianceArmy(game));
    body = (
      <>
        <section>
          <h3>How to cover the cost</h3>
          <p>
            {hordeUnlocked(game)
              ? "Nothing: each fight is free."
              : `It unlocks when the party reaches ${vpGoal(game)} victory points. Then each fight is free.`}
          </p>
          <Steps
            steps={[
              `Choose one of the armies standing: ${allianceFront(game).join(", ")}.`,
              `Build its army from that faction's unit cards: ${army}.`,
              "Fight it on the Battlefield with the normal combat rules.",
            ]}
          />
        </section>
        <section>
          <h3>The reward</h3>
          <p>
            Won: one fight is won. While 3 or more are left to win, a new faction drawn at random takes the beaten
            one&apos;s place; after that the beaten armies are not replaced. Lost: nothing changes; try again on a
            later turn. Win {allianceFights(game)} fights, one per player, and the party wins.
          </p>
        </section>
        <section>
          <h3>After</h3>
          <p>
            The final battle is not removed. Fighting one army is your pick for the turn, instead of a card from
            the Table; you may still use a golden card before or after.
          </p>
        </section>
      </>
    );
  } else if (target.kind === "gauntlet" || target.kind === "warlords") {
    const gauntlet = target.kind === "gauntlet";
    title = gauntlet ? "Titans' Gauntlet" : "Warlords' Muster";
    body = (
      <>
        <section>
          <h3>How to cover the cost</h3>
          <p>
            {hordeUnlocked(game)
              ? "Nothing: each fight is free."
              : `It unlocks when the party reaches ${vpGoal(game)} victory points. Then each fight is free.`}
          </p>
          <Steps
            steps={
              gauntlet
                ? [
                    `${gauntletFightText(game)}: a level VII fight at ${DIFFICULTY_NAME[hardest(game)]}, the hardest difficulty chosen. Draw the units from the neutral deck, as for any fight.`,
                    "Fight it on the Battlefield with the normal combat rules.",
                  ]
                : [
                    `Choose one of the armies standing: ${warlordFront(game)
                      .map((f) => `${f.name} (${warlordText(f)})`)
                      .join("; ")}.`,
                    "Build it: neutral units of a tier are drawn from the neutral deck; a named unit is searched for in it (shuffle after); faction units come from that faction's unit cards, one per tier (1 the weakest, 7 the strongest), on the side named (Pack or Few). An unused faction: one nobody plays, which you choose.",
                    "Fight it on the Battlefield with the normal combat rules.",
                  ]
            }
          />
        </section>
        <section>
          <h3>The reward</h3>
          <p>
            {gauntlet
              ? `Won: one fight is won (${gauntletWins(game)} of ${finalFights(game)} so far). Lost: nothing changes; try again on a later turn.`
              : "Won: one fight is won. While 3 or more are left to win, the next army drawn takes the beaten one's place; after that the beaten armies are not replaced. Lost: nothing changes; try again on a later turn."}{" "}
            Win {finalFights(game)} fights, one per player, and the party wins.
          </p>
        </section>
        <section>
          <h3>After</h3>
          <p>
            The final battle is not removed. Fighting is your pick for the turn, instead of a card from the Table;
            you may still use a golden card before or after.
          </p>
        </section>
      </>
    );
  } else {
    title = "Neutral Horde";
    body = (
      <>
        <section>
          <h3>How to cover the cost</h3>
          <p>
            {hordeUnlocked(game)
              ? `Pay valuables to fight units off the top of its stack (${hordeStack(game).length} left):`
              : `It unlocks when the party reaches ${vpGoal(game)} victory points. Then pay valuables to fight units off the top of its stack:`}
          </p>
          <Steps
            steps={HORDE_FIGHTS.map(
              (f) => `${f.valuables} :valuable: to fight ${f.units} units on the Battlefield, with the normal combat rules.`,
            )}
          />
        </section>
        <section>
          <h3>The reward</h3>
          <p>Won: the units leave the stack. Lost: they go back and the stack is shuffled. Empty the stack and the party wins.</p>
        </section>
        <section>
          <h3>After</h3>
          <p>
            The final battle is not removed. Fighting it is your pick for the turn, instead of a card from the
            Table; you may still use a golden card before or after.
          </p>
        </section>
      </>
    );
  }

  return (
    <div className="focusBackdrop" onClick={onClose}>
      <div
        className="focus helpDialog"
        role="dialog"
        aria-modal="true"
        aria-label={`How ${title} works`}
        onClick={(e) => e.stopPropagation()}
      >
        <p className="eyebrow">How it works</p>
        <h2 className="offerTitle">{title}</h2>
        {body}
        <button className="btnResolve" onClick={onClose} autoFocus>
          Got it
        </button>
      </div>
    </div>
  );
}

/** Extra help: what to do at the table after a move, step by step. */
export function StepsDialog({
  title,
  steps,
  next,
  onClose,
}: {
  title: string;
  steps: string[];
  next: string[];
  onClose: () => void;
}) {
  useEscape(onClose);
  return (
    <div className="focusBackdrop" onClick={onClose}>
      <div
        className="focus helpDialog"
        role="dialog"
        aria-modal="true"
        aria-label={`What to do: ${title}`}
        onClick={(e) => e.stopPropagation()}
      >
        <p className="eyebrow">Extra help · do this now</p>
        <h2 className="offerTitle">{title}</h2>
        {steps.length > 0 ? <Steps steps={steps} /> : <p>Nothing to take.</p>}
        {next.length > 0 && (
          <section>
            <h3>Then</h3>
            {next.map((n, i) => (
              <p key={i}>
                <RichText text={n} />
              </p>
            ))}
          </section>
        )}
        <button className="btnResolve" onClick={onClose} autoFocus>
          Done
        </button>
      </div>
    </div>
  );
}
