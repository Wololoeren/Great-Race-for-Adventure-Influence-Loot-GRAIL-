import { NEUTRAL_UNITS } from "@/cards/units";
import {
  ARTIFACT_KIND_NAME,
  SCHOOL_NAME,
  costText,
  incomeStep,
  pileText,
  rowName,
  type TreasureKind,
} from "@/cards/text";
import type { Cost, Resource, Reward, SearchDeck, UnitTier } from "@/cards/types";
import { goldenCard, goldenPrice, isCoop } from "./coop";
import {
  TIER,
  allowance,
  asPlayed,
  cardOf,
  closedTiers,
  doubledTiers,
  hasGolden,
  isPriced,
  picksLeft,
  takeable,
  treasureOn,
  type GameState,
} from "./engine";
import { RESOURCES, golden, type GoldenId } from "./golden";
import { RESOLVED_EXP } from "./tally";

/**
 * Help at the table, in plain steps: what a reward means you do with the
 * physical game ("Take 5 :gold: from the bank"), in the order the card
 * writes it, and the treasure last. Used by the Extra help steps after
 * every card and by the "?" on every card. Text in the Card Creator's icon
 * syntax, for RichText.
 */

const RES: Record<Resource, string> = { gold: ":gold:", building: ":building:", valuable: ":valuable:" };
const RES_NAME: Record<Resource, string> = { gold: "gold", building: "building materials", valuable: "valuables" };
const DECK_NAME: Record<SearchDeck, string> = { artifact: "Artifact", spell: "Spell", ability: "Ability" };
const UNIT = (t: UnitTier) => `:${t}: ${t}`;
const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);
const PRICE = { free: "for free", half: "at half price", full: "at full price" } as const;

function search(deck: SearchDeck, reveal: number): string {
  return reveal === 1
    ? `Draw the top card of the ${DECK_NAME[deck]} deck into your hand.`
    : `Search the ${DECK_NAME[deck]} deck: draw its top ${reveal} cards, take 1 into your hand and put the others on its discard pile, in any order you like.`;
}

/** One reward as steps at the table. Rewards that repeat (Search twice)
 * get one step each. */
export function rewardSteps(r: Reward): string[] {
  const again = (n: number, step: string) =>
    Array.from({ length: n }, (_, i) => (i === 0 ? step : `Again: ${step[0].toLowerCase()}${step.slice(1)}`));
  switch (r.kind) {
    case "resource":
      return [`Take ${r.n} ${RES[r.res]} ${RES_NAME[r.res]} from the bank.`];
    case "dice": {
      const die = r.die === "treasure" ? ":treasure: Treasure" : ":resource: Resource";
      return [`Roll ${r.n} ${die} dice. Choose ${r.keep} of them and gain what those ${r.keep} show.`];
    }
    case "exp":
      return [
        `Gain ${r.n} :experience: experience: move ${plural(r.n, "1 step", `${r.n} steps`)} up your experience track, and level up if you reach a new level.`,
      ];
    case "search":
      return again(
        r.times,
        r.pile === "discard"
          ? `Search the ${DECK_NAME[r.deck]} discard pile: look at ${r.reveal} cards of it (all of it, if it has fewer), take 1 into your hand and put the others back.`
          : search(r.deck, r.reveal),
      );
    case "expertSpell":
      return [
        `Reveal Spell cards from the top of the Spell deck, one at a time, until you reveal an Expert Spell of the School of ${SCHOOL_NAME[r.school]} (four ${SCHOOL_NAME[r.school]} symbols). Take it into your hand and put the other revealed cards on the Spell discard pile.`,
      ];
    case "sellArtifact":
      return [
        `Sell an :artifact: Artifact card: put one from your hand on the Artifact discard pile and take ${r.gold} :gold: gold from the bank.`,
      ];
    case "artifactShop":
      return [
        `Draw the top ${r.reveal} cards of the Artifact deck. Buy any of them into your hand, paying the bank: ${(["minor", "major", "relic"] as const)
          .map((k) => `${r.prices[k]} :gold: for a ${ARTIFACT_KIND_NAME[k]} Artifact`)
          .join(", ")}. Put the rest on the Artifact discard pile.`,
      ];
    case "draw":
      return [`Draw ${r.n} ${plural(r.n, "card", "cards")} from your Might & Magic deck.`];
    case "morale":
      // GRAIL plays Morale with the tokens; the Morale cards are an opt-in.
      return [
        r.positive
          ? "Gain Morale: take a Positive :morale: Morale token. If you have a Negative :morale_negative: Morale token, discard it instead. You may only have one Positive token: if you already have one, you may spend it first. (Playing with the Morale cards? Draw a Positive Morale card instead.)"
          : "Lose Morale: discard your Positive :morale: Morale token if you have one; otherwise take a Negative :morale_negative: Morale token. If you already have one, discard your hand of cards the next time you end your turn instead. (Playing with the Morale cards? Draw a Negative Morale card instead.)",
      ];
    case "recall":
      return again(r.n, "Look at 3 cards of your discard pile: take 1 into your hand and put the others back.");
    case "recruit":
      return [
        `${r.reinforce ? ":reinforce: Reinforce" : ":recruit: Recruit"} one of your faction's ${UNIT(r.tier)} units ${PRICE[r.price]}. You don't need its dwelling.`,
      ];
    case "neutral":
      return [
        `Reveal ${r.choices} neutral ${UNIT(r.tier)} units from the neutral deck. Recruit 1 of them ${PRICE[r.price]} (no dwelling needed) and put the others back.`,
      ];
    case "unit": {
      const u = NEUTRAL_UNITS[r.unit];
      return [
        `Search the neutral deck for ${u.name} (${UNIT(u.tier)}) and recruit it ${PRICE[r.price]}${
          r.stacked ? ", with a Stack token on it" : ""
        }. Then shuffle the neutral deck.`,
      ];
    }
    case "stack":
      return [
        `Put ${r.n === 1 ? "a Stack token" : `${r.n} Stack tokens`} on ${
          r.tier === "any" ? "any of your units" : `one of your ${UNIT(r.tier)}${r.orAzure ? " or :azure: azure" : r.orSilver ? " or :silver: silver" : ""} units`
        }: +1 Attack, +1 Defense, +1 Health or +2 Initiative, your choice.`,
      ];
    case "empowered": {
      const n = r.n ?? 1;
      return [`Swap ${plural(n, "one of your Ability cards", `${n} of your Ability cards`)} for the Empowered version.`];
    }
    case "statistic":
      return [`Swap ${plural(r.n, "one of your Statistic cards", `${r.n} of your Statistic cards`)} for the Empowered version.`];
    case "trade":
      return [
        "Visit a Trading Post :trade:: for the rest of your turn, trade with the bank at the Trade Table, send resources to other players, sell cards from your hand for 1 :gold: each, or buy a war machine at its higher price.",
      ];
    case "statCard":
      return [
        r.how === "gain"
          ? "Gain a Statistic card, as when you level up, and put it into your hand."
          : r.how === "empower"
            ? "Remove a Statistic card in your hand from the game, then gain the same Statistic card as its Empowered version, into your hand."
            : "Gain an Empowered Statistic card, as when you level up but Empowered, and put it into your hand.",
      ];
    case "warMachine":
      return ["Visit a War Machine Factory: you may buy 1 war machine at its lower price. Nothing else is for sale there."];
    case "income":
      return [`Raise your ${RES[r.res]} income track 1 step on your Town board. Nothing is paid at once.`];
    case "mine":
      return [
        `Raise your ${RES[r.res]} income track ${plural(r.steps, "1 step", `${r.steps} steps`)} on your Town board, and take one step's worth from the bank at once: ${incomeStep(r.res)}.`,
      ];
    case "permanentLimit":
      return [`Raise your :permanent: Permanent card limit by ${r.n} for the rest of the game: you may have ${r.n} more Permanent ${plural(r.n, "card", "cards")} in play at once.`];
    case "handLimit":
      return ["Raise your :hand: Hand limit by 1 for the rest of the game."];
    case "vp":
      return [`Gain ${r.n} victory ${plural(r.n, "point", "points")}. The app counts ${plural(r.n, "it", "them")}.`];
    case "steal":
      return [
        r.from === 1
          ? `The player you chose gives you ${r.n} ${RES[r.res]} (all they have, if less).`
          : `Each of the 2 players you chose gives you ${r.n} ${RES[r.res]} (all they have, if less).`,
      ];
    case "stealIncome":
      return [`The player you chose lowers their ${RES[r.res]} income track 1 step; raise yours 1 step.`];
    case "again":
      return ["You may pick another card from the Table this turn."];
  }
}

/** Taking a treasure pile, as a step. */
export function treasureStep(kind: TreasureKind, n: number): string {
  if (kind === "gold" || kind === "building" || kind === "valuable") {
    return `Take the treasure: ${n} ${RES[kind]} ${RES_NAME[kind]} from the bank.`;
  }
  if (kind === "card") return `Take the treasure: draw ${n} ${plural(n, "card", "cards")} from your Might & Magic deck.`;
  return `Take the treasure: ${search(kind, n)[0].toLowerCase()}${search(kind, n).slice(1)}`;
}

/** Paying a cost, as a step, for the costs paid at the table; fights and
 * tests are already done when the card is resolved. */
function payStep(cost: Cost): string | null {
  switch (cost.kind) {
    case "pay":
      return `Pay ${cost.n} ${RES[cost.res]} ${RES_NAME[cost.res]} to the bank.`;
    case "discard":
      return `Discard ${cost.n} ${
        cost.what === "any" ? plural(cost.n, "card", "cards") : `${cost.what} ${plural(cost.n, "card", "cards")}`
      } from your hand.`;
    case "remove":
    case "removeAbility":
      return `${costText(cost)}: ${cost.kind === "remove" && cost.n > 1 ? "they leave" : "it leaves"} the game for good.`;
    case "sacrifice":
      return `Remove one of your ${UNIT(cost.tier)} units from your army; its Stack tokens go with it.`;
    default:
      return null;
  }
}

/** What failing a cost costs, as a step. */
function failStep(kind: Cost["kind"]): string | null {
  if (kind === "attack" || kind === "defense") {
    return "Stun one of the units that took part: put a Paralysis token on it.";
  }
  if (kind === "power") return "The cards you discarded for the test stay in your discard pile.";
  return null;
}

/** The steps for resolving the card at `index` of the Table at `tier`, or
 * failing it (`null`): the cost paid, the rewards in the order written,
 * the experience for resolving, and the treasure last. From the state
 * before the card is resolved. */
export function resolveSteps(state: GameState, index: number, tier: number | null): string[] {
  const t = state.table[index];
  if (!t) return [];
  const c = asPlayed(state, cardOf(t.id));
  const steps: string[] = [];
  if (tier === null) {
    const fail = failStep(c.tiers[0].cost.kind);
    if (fail) steps.push(fail);
    steps.push("No reward, no experience and no treasure.");
  } else {
    const { cost, reward } = c.tiers[tier];
    const pay = payStep(cost);
    if (pay) steps.push(pay);
    const doubled = doubledTiers(state, c).includes(tier);
    for (const r of reward) steps.push(...rewardSteps(r));
    // A rule in play doubles the reward ("Pick another card" never is, and
    // a recruit is a step cheaper instead: already in the step above).
    if (doubled) {
      if (reward.some(isPriced)) {
        steps.push("Doubled: you recruit the unit once, a step cheaper (full price to half, half price to free), as written above.");
      }
      for (const r of reward) {
        if (r.kind !== "again" && !isPriced(r))
          steps.push(...rewardSteps(r).map((s) => `Doubled: ${s[0].toLowerCase()}${s.slice(1)}`));
      }
    }
    steps.push(`Gain ${RESOLVED_EXP} :experience: experience for resolving the card.`);
    for (const [kind, n] of treasureOn(t)) steps.push(treasureStep(kind, n));
  }
  return steps;
}

/** How a golden card was used: paid in a resource, or a strength test won
 * at a tier or failed. */
export type GoldenUse = { res: Resource } | { tier: number | null };

/** A golden card's reward, as steps at the table: at `tier` (for a paid
 * card, the tier of the resource paid), or, for a card with a reward per
 * tier, every tier's. */
export function goldenRewardSteps(id: GoldenId, tier?: number): string[] {
  const g = golden(id);
  if (g.tiers) {
    if (tier !== undefined) return rewardSteps(g.tiers[tier]);
    return g.tiers.flatMap((r, i) =>
      rewardSteps(r).map((s) => `${g.cost === "pay" ? `Paid in ${RES[RESOURCES[i]]}` : `Tier ${TIER[i]}`}: ${s}`),
    );
  }
  if (g.kind === "renown") return ["The party gains 1 victory point. The app counts it."];
  if (g.kind === "maelstrom") {
    return ["The app put the cards you chose in the discard pile and dealt new ones in their slots: nothing to take."];
  }
  return g.reward ? rewardSteps(g.reward) : [];
}

/** The steps for using a golden card, from the state before it is used. */
export function goldenSteps(state: GameState, id: GoldenId, use: GoldenUse): string[] {
  const g = golden(id);
  if ("res" in use) {
    return [
      `Pay ${goldenPrice(state, id, use.res)} ${RES[use.res]} ${RES_NAME[use.res]} to the bank.`,
      ...goldenRewardSteps(id, RESOURCES.indexOf(use.res)),
    ];
  }
  if (use.tier === null) {
    const fail = g.cost === "pay" ? null : failStep(g.cost);
    return [...(fail ? [fail] : []), "No reward."];
  }
  return goldenRewardSteps(id, use.tier);
}

/** What the player whose turn it was may do next, after a move. */
export function nextSteps(after: GameState, seat: number): string[] {
  if (after.over) return ["The adventure is over."];
  if (after.turn !== seat) {
    const next = after.players[after.turn].name;
    return [
      `Your turn is over. ${next}'s turn: the app has filled the Table; ${next} discards any cards they like and draws up to their Hand limit.`,
    ];
  }
  const steps: string[] = [];
  const resolved = after.resolved ?? 0;
  if (resolved === 0) steps.push("Now pick a card from the Table.");
  else if (picksLeft(after) && takeable(after).length > 0) {
    steps.push(`You may pick ${allowance(after) - resolved === 1 ? "another card" : "more cards"} from the Table.`);
  }
  if (isCoop(after) && !after.coop?.usedThisTurn && hasGolden(after)) {
    steps.push("You may still use a golden card.");
  }
  if (resolved > 0) steps.push("When you are done, tap End turn.");
  return steps;
}

/* ------------------------------------------------------- card help ("?") */

/** One tier of a card in the help: its cost and the reward as steps. */
export interface TierHelp {
  label: string;
  cost: string;
  steps: string[];
  doubled: boolean;
}

/** The tiers of the Table card at `index`, as the rules in play make them. */
export function tierHelp(state: GameState, index: number): TierHelp[] {
  const t = state.table[index];
  if (!t) return [];
  const c = asPlayed(state, cardOf(t.id));
  const doubled = doubledTiers(state, c);
  const closed = closedTiers(state, c);
  return c.tiers.map((tier, i) => ({
    label: c.tiers.length > 1 ? `${rowName(c, i)}${closed.includes(i) ? " (closed this round)" : ""}` : "Reward",
    cost: costLine(tier.cost),
    steps: closed.includes(i)
      ? ["A rule in play closes this tier: resolve a harder tier, or fail."]
      : [...(payStep(tier.cost) ? [payStep(tier.cost)!] : []), ...tier.reward.flatMap(rewardSteps)],
    doubled: doubled.includes(i),
  }));
}

function costLine(cost: Cost): string {
  switch (cost.kind) {
    case "attack":
      return `:attack: Attack strength ${cost.power} or more, with ${cost.units} units`;
    case "defense":
      return `Defense strength ${cost.power} or more, with ${cost.units} units`;
    case "power":
      return `:empower: Power strength ${cost.power} or more`;
    case "combat":
    case "bank":
      return costText(cost);
    default:
      // Paid at the table: the first step says what to pay.
      return "";
  }
}

/** The treasure on the Table card at `index`, as a step, or null. */
export function pileHelp(state: GameState, index: number): string | null {
  const t = state.table[index];
  const on = t ? treasureOn(t) : [];
  if (on.length === 0) return null;
  return on.map(([kind, n]) => pileText(kind, n)).join(", ");
}

/** A strength golden card's tiers now, for the help: each a test, each
 * giving the card's reward (or its own). */
export function goldenTierHelp(state: GameState, id: GoldenId): TierHelp[] {
  const g = golden(id);
  if (g.cost === "pay") return [];
  return goldenCard(state, id).tiers.map((tier, i) => ({
    label: `Tier ${TIER[i]}`,
    cost: costLine(tier.cost),
    steps: goldenRewardSteps(id, i),
    doubled: false,
  }));
}
