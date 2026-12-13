import { bank } from "./banks";
import { ROMAN, fightUnits } from "./difficulty";
import { NEUTRAL_UNITS } from "./units";
import type {
  ArtifactKind,
  Card,
  Cost,
  Family,
  HandCard,
  MagicSchool,
  Resource,
  Reward,
  SearchDeck,
  Treasure,
  UnitTier,
} from "./types";

/**
 * Card text, in the Card Creator's icon syntax (":gold:"), so RichText can
 * draw it and the same strings can be pasted into homm3_card_creator.
 */

const RES: Record<Resource, string> = { gold: ":gold:", building: ":building:", valuable: ":valuable:" };
const UNIT = (t: UnitTier) => `:${t}:`;
const PRICE_TEXT = { free: "for free", half: "at half price", full: "at full price" } as const;
const HAND: Record<HandCard, [string, string]> = {
  statistic: ["Statistic card", "Statistic cards"],
  specialty: ["Specialty card", "Specialty cards"],
  ability: ["Ability card", "Ability cards"],
  artifact: ["Artifact card", "Artifact cards"],
  spell: ["Spell card", "Spell cards"],
  any: ["card", "cards"],
};
const DECK: Record<SearchDeck, string> = {
  artifact: ":artifact: Artifacts",
  spell: "Spells",
  ability: ":skill: Abilities",
};
export const SCHOOL_NAME: Record<MagicSchool, string> = { air: "Air", earth: "Earth", fire: "Fire", water: "Water" };
export const ARTIFACT_KIND_NAME: Record<ArtifactKind, string> = { minor: "Minor", major: "Major", relic: "Relic" };
const ARTIFACT_KINDS: ArtifactKind[] = ["minor", "major", "relic"];
const PILE: Record<SearchDeck, string> = { artifact: ":artifact: Artifact", spell: "Spell", ability: ":skill: Ability" };
/** One card off the top of a deck, as a treasure. */
const ONE: Record<SearchDeck, string> = { artifact: "1 :artifact:", spell: "1 Spell", ability: "1 :skill:" };
/** What one income step pays per Resource round. */
const STEP: Record<Resource, string> = { gold: "5 :gold:", building: "2 :building:", valuable: "1 :valuable:" };
export const DIFFICULTY_NAME = { easy: "Easy", normal: "Normal", hard: "Hard", impossible: "Impossible" } as const;
const an = (t: UnitTier) => (t === "azure" ? "an" : "a");
/* "2× Search (5) Artifacts": the count goes in front, so it is plain that
 * only that reward repeats, not the whole tier. */
const times = (n: number) => (n === 1 ? "" : `${n}× `);

/* ------------------------------------------------------------------ costs */

/** The card-wide name of a cost, for the ribbon under the art. */
export function costKind(c: Cost): string {
  switch (c.kind) {
    case "combat":
      return `Combat · ${DIFFICULTY_NAME[c.difficulty]}`;
    case "bank":
      return `${bank(c.bank).guards} · Stacked`;
    case "attack":
      return c.units === 3 ? "Attack · 3 units" : "Attack · 2 units";
    case "defense":
      return c.units === 3 ? "Defense · 3 units" : "Defense · 2 units";
    case "power":
      return "Power";
    case "pay":
      return "Pay";
    case "discard":
      return "Discard";
    case "remove":
      return "Remove · hand or discard";
    case "removeAbility":
      return `Remove ${c.ability}`;
    case "sacrifice":
      return "Sacrifice";
  }
}

/** The short form in a tier's medallion: "6", "5 :gold:", ":bronze::silver:". */
export function costChip(c: Cost): string {
  switch (c.kind) {
    case "combat":
      return fightUnits(c.level, c.difficulty).map(UNIT).join("");
    case "attack":
    case "defense":
    case "power":
      return String(c.power);
    case "pay":
      return `${c.n} ${RES[c.res]}`;
    case "discard":
    case "remove":
      return `${c.n}`;
    case "removeAbility":
      return ":skill:";
    case "sacrifice":
      return UNIT(c.tier);
    case "bank":
      return String(c.stacked);
  }
}

/** The whole cost as a sentence. */
export function costText(c: Cost): string {
  switch (c.kind) {
    case "combat":
      return `Fight ${ROMAN[c.level]} ${DIFFICULTY_NAME[c.difficulty]}: ${costChip(c)}`;
    case "attack":
      return `:attack: Attack strength ${c.power} with ${c.units} units`;
    case "defense":
      return `Defense strength ${c.power} with ${c.units} units`;
    case "power":
      return `:empower: Power strength ${c.power}`;
    case "pay":
      return `Pay ${c.n} ${RES[c.res]}`;
    case "discard":
      return `Discard ${c.n} ${HAND[c.what][c.n === 1 ? 0 : 1]}`;
    case "remove":
      return `Remove ${c.n} ${c.n === 1 ? "card" : "cards"} from your hand or discard pile`;
    case "removeAbility":
      return `Remove ${/^[AEIOU]/.test(c.ability) ? "an" : "a"} ${c.ability} :skill: card from your hand or discard pile`;
    case "sacrifice":
      return `Remove ${an(c.tier)} ${UNIT(c.tier)} unit from your army`;
    case "bank":
      return `Fight the ${bank(c.bank).guards}, ${c.stacked} of them Stacked`;
  }
}

/** What a discard ladder asks for, shown once on the card. */
export function discardWhat(c: Cost): string | null {
  return c.kind === "discard" ? HAND[c.what][1] : null;
}

/** The card's three rows are choices at one cost, not tiers that climb. */
export function isChoice(c: Card): boolean {
  return c.tiers[0].cost.kind === "removeAbility";
}

/** What a row of the card is called: "Tier II" or "Choice II"; "tier II"
 * inside a sentence. */
export function rowName(c: Card, i: number, inline = false): string {
  const word = isChoice(c) ? "Choice" : "Tier";
  return `${inline ? word.toLowerCase() : word} ${["I", "II", "III"][i]}`;
}

/* ---------------------------------------------------------------- rewards */

export function rewardText(r: Reward): string {
  switch (r.kind) {
    case "resource":
      return `${r.n} ${RES[r.res]}`;
    case "dice":
      return `Roll ${r.n} :${r.die === "treasure" ? "treasure" : "resource"}:, resolve ${r.keep}`;
    case "exp":
      return `${r.n} :experience:`;
    case "search":
      return r.pile === "discard"
        ? `${times(r.times)}Search (${r.reveal}) the ${PILE[r.deck]} discard pile`
        : r.reveal === 1
          ? ONE[r.deck]
          : `${times(r.times)}Search (${r.reveal}) ${DECK[r.deck]}`;
    case "expertSpell":
      return `The first Expert ${SCHOOL_NAME[r.school]} Spell`;
    case "sellArtifact":
      return `Sell 1 :artifact: Artifact from your hand for ${r.gold} :gold:`;
    case "artifactShop":
      return `Reveal ${r.reveal} :artifact:, buy any: ${ARTIFACT_KINDS.map((k) => `${ARTIFACT_KIND_NAME[k]} ${r.prices[k]}`).join(", ")} :gold:`;
    case "draw":
      return `Draw ${r.n} ${r.n === 1 ? "card" : "cards"}`;
    case "morale":
      return `${r.n} ${r.positive ? ":morale:" : ":morale_negative:"}`;
    case "recall":
      return `${times(r.n)}Search (3) your discard pile`;
    case "recruit": {
      const verb = r.reinforce ? ":reinforce: Reinforce" : ":recruit: Recruit";
      const price = PRICE_TEXT[r.price];
      return `${verb} ${an(r.tier)} ${UNIT(r.tier)} unit ${price}`;
    }
    case "neutral": {
      const price = PRICE_TEXT[r.price];
      return `Reveal ${r.choices} neutral ${UNIT(r.tier)} units, recruit 1 ${price}`;
    }
    case "unit": {
      const u = NEUTRAL_UNITS[r.unit];
      const price = PRICE_TEXT[r.price];
      return `Find ${r.stacked ? "Stacked " : ""}${u.name} ${UNIT(u.tier)}, recruit ${price}`;
    }
    case "stack":
      return r.tier === "any"
        ? `Put ${r.n === 1 ? "a Stack token" : `${r.n} Stack tokens`} on any unit in your army`
        : `Put ${r.n === 1 ? "a Stack token" : `${r.n} Stack tokens`} on ${an(r.tier)} ${UNIT(r.tier)}${
            r.orAzure ? " or :azure:" : r.orSilver ? " or :silver:" : ""
          } unit in your army`;
    case "empowered":
      return (r.n ?? 1) === 1 ? "Empowered Ability token :skill:" : `${r.n} Empowered Ability tokens :skill:`;
    case "statistic":
      return r.n === 1 ? "Empower 1 Statistic card" : `Empower ${r.n} Statistic cards`;
    case "statCard":
      return r.how === "gain"
        ? "Gain a Statistic card"
        : r.how === "empower"
          ? "Empower a Statistic card from your hand"
          : "Gain an Empowered Statistic card";
    case "trade":
      return "Visit a Trading Post :trade:";
    case "warMachine":
      return "Visit a War Machine Factory";
    case "mine":
      return r.steps === 1 ? `${RES[r.res]} income +1 step` : `${RES[r.res]} income +${r.steps} steps`;
    case "income":
      return `${RES[r.res]} income +1 step`;
    case "handLimit":
      return "+1 :hand: Hand limit";
    case "permanentLimit":
      return `+${r.n} :permanent: Permanent card limit`;
    case "vp":
      return r.n === 1 ? "1 Victory point" : `${r.n} Victory points`;
    case "steal":
      return r.from === 1 ? `Steal ${r.n} ${RES[r.res]} from a player` : `Steal ${r.n} ${RES[r.res]} from each of 2 players`;
    case "stealIncome":
      return `Steal 1 ${RES[r.res]} income step from a player`;
    case "again":
      return "Pick another card from the Table";
  }
}

export function rewardsText(rs: Reward[]): string {
  // An income step and a resource stolen from the same player read as one
  // steal: "Steal 1 :gold: income step and 6 :gold: from a player".
  const income = rs.find((r) => r.kind === "stealIncome");
  const single = rs.find((r) => r.kind === "steal" && r.from === 1);
  if (income?.kind === "stealIncome" && single?.kind === "steal") {
    const both = `Steal 1 ${RES[income.res]} income step and ${single.n} ${RES[single.res]} from a player`;
    return [both, ...rs.filter((r) => r !== income && r !== single).map(rewardText)].join(", ");
  }
  // "3 Victory points, put a Stack token on any unit in your army".
  return rs.map((r, i) => rewardText(r).replace(/^Put /, i > 0 ? "put " : "Put ")).join(", ");
}

/** The card's treasure: "+1 :gold: / turn", "Search (+1) Spells / turn",
 * "+1 card / round". A deck's treasure grows one Search: the pile is how
 * many cards you look at, and you take one. */
export function treasureText(t: Treasure): string {
  const r = t.reward;
  if (r.kind === "search") return `Search (+1) ${DECK[r.deck]} / ${t.per}`;
  return `+${treasureUnit(t)} / ${t.per}`;
}

/** What a treasure pile gives whoever takes it: "3 :gold:", "Search (3)
 * Spells", "Draw 2 cards". */
export function pileText(kind: TreasureKind, n: number): string {
  if (kind === "gold" || kind === "building" || kind === "valuable") return `${n} ${RES[kind]}`;
  if (kind === "card") return `Draw ${n} ${n === 1 ? "card" : "cards"}`;
  return `Search (${n}) ${DECK[kind]}`;
}

/** The treasure without its rate: "1 :gold:", "1 card". */
export function treasureUnit(t: Treasure): string {
  return t.reward.kind === "draw" ? "1 card" : rewardText(t.reward);
}

/** What a treasure pile is made of: a resource, a Search of a deck, or
 * cards from your own deck. */
export type TreasureKind = Resource | SearchDeck | "card";

export function treasureKind(t: Treasure): TreasureKind {
  const r = t.reward;
  if (r.kind === "resource") return r.res;
  if (r.kind === "search") return r.deck;
  return "card";
}

/** The icon for one unit of each kind of treasure. */
export const TREASURE_GLYPH: Record<TreasureKind, string> = {
  gold: "gold",
  building: "building",
  valuable: "valuable",
  artifact: "artifact",
  spell: "magic",
  ability: "skill",
  card: "hand",
};

/** What one income step of a track pays per Resource round. */
export function incomeStep(res: Resource): string {
  return STEP[res];
}

/* ----------------------------------------------------------------- family */

export const FAMILY: Record<Family, { name: string; glyph: string }> = {
  mine: { name: "Mines", glyph: "gold" },
  handLimit: { name: "Hand limit", glyph: "hand" },
  permanentLimit: { name: "Permanent limit", glyph: "permanent" },
  remove: { name: "Remove cards", glyph: "hand" },
  ability: { name: "Ability trades", glyph: "skill" },
  empowered: { name: "Empowered", glyph: "skill" },
  statistic: { name: "Statistics", glyph: "spellpower" },
  search: { name: "Search", glyph: "artifact" },
  resources: { name: "Resources", glyph: "resource" },
  experience: { name: "Experience", glyph: "experience" },
  draw: { name: "Card draw", glyph: "hand" },
  morale: { name: "Morale", glyph: "morale" },
  recall: { name: "Discard pile", glyph: "hand" },
  recruit: { name: "Recruit", glyph: "recruit" },
  neutral: { name: "Neutrals", glyph: "azure" },
  unit: { name: "Named units", glyph: "recruit" },
  pandora: { name: "Pandora's Box", glyph: "magic" },
  stack: { name: "Stack tokens", glyph: "attack" },
  trade: { name: "Trade", glyph: "trade" },
  hoard: { name: "Hoards", glyph: "treasure" },
  bank: { name: "Creature banks", glyph: "might" },
  victory: { name: "Victory points", glyph: "golden" },
  steal: { name: "Steal (Clash)", glyph: "resource" },
};

/** The card as plain text, for search and for screen readers. */
export function cardText(card: Card): string {
  const tiers = card.tiers.map((t) => `${costText(t.cost)} → ${rewardsText(t.reward)}`);
  return [card.name, ...tiers, `Treasure ${treasureText(card.treasure)}`].join("\n");
}
