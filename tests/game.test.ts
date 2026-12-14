import { describe, expect, it } from "vitest";
import { AUGMENTATIONS } from "@/cards/augmentations";
import { CARDS } from "@/cards/catalogue";
import type { Difficulty } from "@/cards/types";
import {
  COMBAT_CARDS,
  DEFAULT_SLOTS,
  MAX_SLOTS,
  RAMP_START,
  coopSlots,
  DIFFICULTIES,
  LENGTHS,
  MAX_RULES,
  asPlayed,
  canTake,
  cardMods,
  closedTiers,
  pickReward,
  picksLeft,
  extraSlot,
  standing,
  buildDeck,
  cardOf,
  choose,
  combatCount,
  difficultyOf,
  doubledTiers,
  endTurn,
  freePicks,
  newGame,
  parseSave,
  resolve,
  slotCount,
  sweep,
  treasureOn,
  type GameState,
  type Settings,
} from "@/game/engine";
import { treasureKind } from "@/cards/text";
import { rewardTally } from "@/game/tally";

const settings = (over: Partial<Settings> = {}): Settings => ({
  players: ["Ann", "Bo", "Cy"],
  slots: DEFAULT_SLOTS,
  length: "short",
  rules: 2,
  difficulties: [...DIFFICULTIES],
  seed: "TESTSEED",
  ...over,
});

const perTurn = CARDS.filter((c) => c.treasure.per === "turn").map((c) => c.id);
const perRound = CARDS.filter((c) => c.treasure.per === "round").map((c) => c.id);

/** A game with a chosen Table and deck top, so a test reads like a scenario. */
function rigged(table: string[], deck: string[], over: Partial<GameState> = {}): GameState {
  const g = newGame(settings({ rules: 0 }));
  const used = new Set([...table, ...deck]);
  return {
    ...g,
    table: table.map((id) => ({ id, pile: 0 })),
    deck: [...deck, ...g.deck.filter((id) => !used.has(id))],
    discard: [],
    rules: [],
    ...over,
  };
}

describe("setting up", () => {
  it("builds the deck from every card that is not a fight and the fights; the rules have their own", () => {
    const others = CARDS.filter((c) => difficultyOf(c) === null && c.family !== "steal").length;
    expect(buildDeck(settings())).toHaveLength(others + COMBAT_CARDS);
    const g = newGame(settings());
    expect(g.rules).toHaveLength(2);
    expect([...g.rules, ...g.ruleDeck, ...g.ruleDiscard].sort()).toEqual(AUGMENTATIONS.map((a) => a.id).sort());
    expect(newGame(settings({ rules: 0 })).rules).toEqual([]);
  });

  it("deals the same number of fight cards, evenly, from the chosen difficulties", () => {
    const fights = (difficulties: Difficulty[]) =>
      buildDeck(settings({ difficulties, rules: 0 }))
        .map((id) => difficultyOf(cardOf(id)))
        .filter((d) => d !== null);
    for (const d of DIFFICULTIES) {
      // Every difficulty alone has enough fights for a full game.
      expect(CARDS.filter((c) => difficultyOf(c) === d).length, d).toBeGreaterThanOrEqual(15);
      expect(new Set(fights([d])), d).toEqual(new Set([d]));
    }
    const two = fights(["easy", "hard"]);
    expect(two).toHaveLength(COMBAT_CARDS);
    expect(two.filter((d) => d === "easy")).toHaveLength(COMBAT_CARDS / 2);
    const all = fights([...DIFFICULTIES]);
    expect(all).toHaveLength(COMBAT_CARDS);
    for (const d of DIFFICULTIES) {
      expect(all.filter((x) => x === d).length, d).toBeGreaterThanOrEqual(Math.floor(COMBAT_CARDS / 4));
    }
    expect(fights([])).toHaveLength(0);
    expect(combatCount(["impossible"])).toBe(fights(["impossible"]).length);
  });

  it("deals the baseline Table (in Coop), the same for the same seed", () => {
    const a = newGame(settings({ rules: 0, mode: "coop" }));
    expect(a.table).toHaveLength(DEFAULT_SLOTS);
    expect(a.table.every((t) => t?.pile === 0)).toBe(true);
    expect(newGame(settings({ rules: 0, mode: "coop" })).table).toEqual(a.table);
    expect(newGame(settings({ rules: 0, mode: "coop", seed: "OTHER" })).table).not.toEqual(a.table);
  });

  it("lets you choose the Table size", () => {
    expect(newGame(settings({ slots: 6, rules: 0, mode: "coop" })).table).toHaveLength(6);
  });

  it("suggests the players plus 2 cards for Coop, at most MAX_SLOTS", () => {
    expect(coopSlots(3)).toBe(5);
    expect(coopSlots(8)).toBe(MAX_SLOTS);
  });

  it("Clash: ramps the Table up over the first round, from RAMP_START cards", () => {
    let g = newGame(settings({ slots: 6, rules: 0 }));
    const sizes = [g.table.length];
    for (let i = 0; i < 3; i++) {
      g = resolve(g, 0, null);
      sizes.push(g.table.length);
    }
    // Ann sees 3, Bo 4, Cy 5; the second round starts at the full 6.
    expect(sizes).toEqual([RAMP_START, 4, 5, 6]);
    expect(g.round).toBe(2);
    // A Table no bigger than RAMP_START is full from the start.
    expect(newGame(settings({ slots: 2, rules: 0 })).table).toHaveLength(2);
  });
});

describe("a turn", () => {
  it("gives the treasure to the player, discards the card and fills the gap", () => {
    const [a, b, c, d, next] = perTurn;
    let g = rigged([a, b, c, d], [next]);
    g.table[1]!.pile = 3;
    g = resolve(g, 1, 0);
    const kind = cardOf(b).treasure.reward;
    expect(kind.kind).toBe("resource");
    if (kind.kind === "resource") expect(g.players[0].treasure[kind.res]).toBe(3);
    expect(g.players[0].picks).toEqual([
      { round: 1, cardId: b, tier: 0, treasure: 3, kind: kind.kind === "resource" ? kind.res : "", doubled: false },
    ]);
    expect(g.discard).toEqual([b]);
    expect(g.table.map((t) => t?.id ?? null)).toEqual([a, next, c, d]);
    expect(g.turn).toBe(1);
  });

  it("piles per-turn treasure on the cards left behind, not on the new one", () => {
    const [a, b, c, next] = perTurn;
    const r = perRound[0];
    const g = resolve(rigged([a, b, c, r], [next]), 0, null);
    expect(g.table.map((t) => [t?.id, t?.pile])).toEqual([
      [next, 0],
      [b, 1],
      [c, 1],
      [r, 0],
    ]);
  });

  it("piles per-round treasure at the end of each round, then starts the next", () => {
    const r = perRound[0];
    let g = rigged([r, ...perTurn.slice(0, 3)], perTurn.slice(3, 10));
    for (let i = 0; i < 3; i++) g = resolve(g, 1, 0);
    expect(g.round).toBe(2);
    // The second player starts round 2.
    expect(g.turn).toBe(1);
    expect(g.first).toBe(1);
    expect(g.table[0]).toEqual({ id: r, pile: 1 });
  });

  it("ends the game after the last round", () => {
    let g = newGame(settings({ rules: 0 }));
    // Failing a card ends the turn (no reward, so no extra pick).
    for (let i = 0; i < LENGTHS.short * 3; i++) g = resolve(g, 0, null);
    expect(g.over).toBe(true);
    expect(g.round).toBe(LENGTHS.short);
    expect(g.players.every((p) => p.picks.length === LENGTHS.short)).toBe(true);
    expect(resolve(g, 0, 0)).toBe(g);
  });

  it("shuffles the discard pile back in when the deck runs out", () => {
    let g = rigged(perTurn.slice(0, 4), []);
    g = { ...g, deck: [perTurn[4]], discard: perTurn.slice(5, 9) };
    g = resolve(g, 0, 0);
    g = resolve(g, 0, 0);
    expect(g.shuffles).toBe(1);
    expect(g.table).toHaveLength(4);
  });
});

describe("meta-rule augmentations", () => {
  it("keep the standard Table between 2 and 7 cards", () => {
    const sizes = AUGMENTATIONS.flatMap((a) => (a.effect.kind === "slots" ? [DEFAULT_SLOTS + a.effect.n] : []));
    expect(Math.min(...sizes)).toBe(2);
    expect(Math.max(...sizes)).toBe(7);
    expect(new Set(AUGMENTATIONS.map((a) => a.id)).size).toBe(AUGMENTATIONS.length);
  });

  it("are drawn anew at the start of every round, as many as chosen, never two that clash", () => {
    for (let n = 1; n <= MAX_RULES; n++) {
      let g = newGame(settings({ rules: n, players: ["Ann", "Bo"], seed: `RULES${n}` }));
      const seen: string[][] = [];
      let guard = 500;
      while (!g.over && guard-- > 0) {
        seen[g.round - 1] = g.rules;
        expect(g.rules).toHaveLength(n);
        const effects = g.rules.map((id) => AUGMENTATIONS.find((a) => a.id === id)!.effect);
        expect(effects.filter((e) => e.kind === "slots").length).toBeLessThanOrEqual(1);
        for (const cost of ["attack", "power"]) {
          expect(effects.filter((e) => e.kind === "strength" && e.cost === cost).length).toBeLessThanOrEqual(1);
        }
        // The hardest tier: a rule may close the easiest. A card the player
        // took this round (Shared Spoils) can't be taken again.
        const i = g.table.findIndex((t) => canTake(g, t));
        g = g.offer
          ? choose(g, g.offer[0])
          : i >= 0 && picksLeft(g)
            ? resolve(g, i, cardOf(g.table[i]!.id).tiers.length - 1)
            : endTurn(g);
        if ((g.resolved ?? 0) > 0) g = endTurn(g);
      }
      expect(g.over).toBe(true);
      expect(seen).toHaveLength(LENGTHS.short);
      // A new set every round: the rules of one round are discarded the next.
      for (let r = 1; r < seen.length; r++) expect(seen[r].some((id) => seen[r - 1].includes(id))).toBe(false);
    }
  });

  it("grow the Table at once, and shrink it as cards are taken", () => {
    // Round 2: past the Clash ramp of the first round.
    let g = rigged(perTurn.slice(0, 4), perTurn.slice(4, 20), { rules: ["rule:slots+3"], round: 2 });
    g = resolve(g, 0, 0);
    expect(slotCount(g)).toBe(7);
    expect(g.table).toHaveLength(7);
    g = { ...g, rules: ["rule:slots-2"] };
    g = resolve(g, 0, 0);
    expect(g.table).toHaveLength(6);
    // The round ends: no rule now (none chosen), so the Table settles to 4.
    g = resolve(g, 0, 0);
    expect(g.rules).toEqual([]);
    expect(g.table).toHaveLength(5);
    g = resolve(resolve(g, 0, 0), 0, 0);
    expect(g.table).toHaveLength(4);
  });

  it("double the treasure of one kind", () => {
    const res = (id: string) => {
      const r = cardOf(id).treasure.reward;
      return r.kind === "resource" ? r.res : null;
    };
    const gold = perTurn.filter((id) => res(id) === "gold");
    const building = perTurn.filter((id) => res(id) === "building");
    const table = [gold[0], gold[1], building[0], building[1]];
    const g = resolve(rigged(table, [gold[2]], { rules: ["rule:rich-gold"] }), 0, 0);
    expect(g.table.slice(1).map((t) => t?.pile)).toEqual([2, 1, 1]);
    const v = resolve(rigged(table, [gold[2]], { rules: ["rule:rich-building"] }), 0, 0);
    expect(v.table.slice(1).map((t) => t?.pile)).toEqual([1, 2, 2]);
  });

  it("double the easiest or middle tier, or both", () => {
    const g = rigged(perTurn.slice(0, 4), [], { rules: ["rule:medium-double"] });
    expect(doubledTiers(g, CARDS[0])).toEqual([1]);
    expect(doubledTiers({ ...g, rules: ["rule:easy-double", "rule:medium-double"] }, CARDS[0])).toEqual([0, 1]);
    expect(doubledTiers({ ...g, rules: [] }, CARDS[0])).toEqual([]);
    const both = resolve({ ...g, rules: ["rule:easy-double", "rule:medium-double"] }, 0, 0);
    expect(both.players[0].picks[0].doubled).toBe(true);
  });

  it("double the rewards of one resource, on the card and in the tally", () => {
    const c = CARDS.find(
      (x) =>
        x.tiers.length === 3 &&
        x.modes.includes("clash") &&
        x.tiers.every((t) => t.reward.some((r) => r.kind === "resource" && r.res === "gold")),
    )!;
    const gold = (card: typeof c, tier: number) =>
      card.tiers[tier].reward.reduce((n, r) => n + (r.kind === "resource" && r.res === "gold" ? r.n : 0), 0);
    const g = rigged([c.id, ...perTurn.slice(0, 3)], perTurn.slice(3, 8), { rules: ["rule:double-gold"] });
    const got = (s: typeof g) => rewardTally(s.players[0]).find((t) => t.key === "res-gold")?.n;
    for (const tier of [0, 1, 2]) {
      expect(gold(asPlayed(g, c), tier)).toBe(2 * gold(c, tier));
      expect(got(resolve(g, 0, tier))).toBe(2 * gold(c, tier));
    }
    // With a doubled tier as well: 4 times as much.
    expect(got(resolve({ ...g, rules: ["rule:double-gold", "rule:easy-double"] }, 0, 0))).toBe(4 * gold(c, 0));
    // Another resource and a failed card are left alone; a failed card
    // gives no treasure.
    expect(gold(asPlayed({ ...g, rules: ["rule:double-valuable"] }, c), 0)).toBe(gold(c, 0));
    const piled = { ...g, table: g.table.map((t, i) => (i === 0 ? { ...t!, pile: 3 } : t)) };
    const failed = resolve(piled, 0, null).players[0];
    expect(failed.picks[0].rich).toBeUndefined();
    expect(failed.picks[0].treasure).toBe(0);
    expect(failed.treasure).toEqual({});
  });

  it("Tax Collector: at the end of the round, gold treasure cards gain their treasure 3 more times", () => {
    const of = (res: string) =>
      perTurn.filter((id) => {
        const r = CARDS.find((c) => c.id === id)!.treasure.reward;
        return r.kind === "resource" && r.res === res;
      });
    const [goldCard] = of("gold");
    const [stone] = of("building");
    const fillers = perTurn.filter((id) => id !== goldCard && id !== stone);
    const play = (rules: string[]) => {
      let g = rigged([fillers[0], goldCard, stone], fillers.slice(1, 12), { rules });
      const seats = g.players.length;
      for (let i = 0; i < seats; i++) g = resolve(g, 0, 0);
      expect(g.round).toBe(2);
      const pile = (id: string) => g.table.find((t) => t?.id === id)!.pile;
      return { gold: pile(goldCard), stone: pile(stone), seats, log: g.log };
    };
    const plain = play(["rule:cache-gold"]);
    expect(plain.gold).toBe(plain.seats + 3);
    expect(plain.stone).toBe(plain.seats);
    expect(plain.log.some((l) => l.text === "Tax Collector: 1 card gains its treasure 3 more times.")).toBe(true);
    // With Gold Rush the treasure comes 2 at a time: 3 more times is 6.
    const rich = play(["rule:cache-gold", "rule:rich-gold"]);
    expect(rich.gold).toBe(2 * rich.seats + 6);
  });

  it("Winds of Change: the whole Table is replaced when the round ends, not before", () => {
    const [a, b, c, d, ...deck] = perTurn;
    let g = rigged([a, b, c, d], deck.slice(0, 12), { rules: ["rule:replace-table"], round: 2 });
    const seats = g.players.length;
    for (let i = 0; i < seats - 1; i++) g = resolve(g, 0, 0);
    expect(g.round).toBe(2);
    expect(g.table.map((t) => t?.id)).toContain(d);
    const left = g.table.slice(1).map((t) => t!.id);
    const next = g.deck.slice(0, 4);
    const units = (t: Parameters<typeof treasureOn>[0]) => treasureOn(t).reduce((n, [, k]) => n + k, 0);
    const before = g.table.map((t) => (t ? units(t) : 0));
    g = resolve(g, 0, 0);
    expect(g.round).toBe(3);
    expect(g.table.map((t) => t!.id)).toEqual(next);
    expect(g.discard).toEqual(expect.arrayContaining(left));
    // The treasure stays in its slot for the new card: the card taken left
    // none; the others had gained 1 more at the end of the last turn.
    expect(g.table.map((t) => units(t!))).toEqual([0, ...before.slice(1).map((n) => n + 1)]);
    expect(g.log.some((l) => l.text.includes("their treasure goes to the new cards"))).toBe(true);
    // Nothing is replaced when the game is over.
    let last = rigged([a, b, c, d], deck.slice(0, 12), { rules: ["rule:replace-table"], round: LENGTHS.short });
    for (let i = 0; i < seats; i++) last = resolve(last, 0, 0);
    expect(last.over).toBe(true);
    expect(last.table.some((t) => t?.id === d)).toBe(true);
  });

  it("carries a replaced card's treasure to the card taking its slot, a mix of kinds", () => {
    const of = (kind: string) => perTurn.filter((id) => treasureKind(cardOf(id).treasure) === kind);
    const [gold, spell, building] = [of("gold")[0], of("spell"), of("building")[0]];
    const [a, b, c] = perTurn.filter((id) => ![gold, building, ...spell].includes(id));
    const g = rigged([a, gold, b, c], [building, spell[1]]);
    g.table[1] = { id: gold, pile: 2, carried: { spell: 1 } };
    // A building card takes the gold card's slot: it carries both kinds.
    sweep(g, [1]);
    expect(g.table[1]).toEqual({ id: building, pile: 0, carried: { gold: 2, spell: 1 } });
    expect(treasureOn(g.table[1]!)).toEqual([
      ["gold", 2],
      ["spell", 1],
    ]);
    // A spell card takes that slot: the spells join its own pile.
    g.table[1]!.pile = 1;
    sweep(g, [1]);
    expect(g.table[1]).toEqual({ id: spell[1], pile: 1, carried: { gold: 2, building: 1 } });
    expect(treasureOn(g.table[1]!)).toEqual([
      ["spell", 1],
      ["building", 1],
      ["gold", 2],
    ]);
    // Whoever resolves it takes all three; failing it gives none.
    expect(resolve(g, 1, null).players[0].treasure).toEqual({});
    const next = resolve(g, 1, 0);
    const p = next.players[0];
    expect(p.treasure).toEqual({ spell: 1, gold: 2, building: 1 });
    expect(p.picks[0]).toMatchObject({ treasure: 1, kind: "spell", carried: { gold: 2, building: 1 } });
    const tally = rewardTally(p);
    expect(tally.length).toBeGreaterThanOrEqual(3);
  });

  it("add up: two rules in play both apply", () => {
    const [a, b, c, d, x, y, z] = perTurn;
    const g = rigged([a, b, c, d], [x, y, z], { rules: ["rule:slots+2", "rule:extra-card"], round: 2 });
    expect(slotCount(g)).toBe(6);
    const next = resolve(g, 0, 0);
    expect(next.turn).toBe(0);
    expect(next.resolved).toBe(1);
  });

  it("Seer's Choice: the next player draws 2 cards per empty slot, places one, discards the other", () => {
    const [a, b, c, d, x, y, z, w] = perTurn;
    let g = resolve(rigged([a, b, c, d], [x, y, z, w], { rules: ["rule:choose-card"] }), 1, 0);
    expect(g.turn).toBe(1);
    expect(g.offer).toEqual([x, y]);
    expect(g.table.map((t) => t?.id ?? null)).toEqual([a, null, c, d]);
    // Nothing else happens until the card is chosen.
    expect(resolve(g, 0, 0)).toBe(g);
    expect(endTurn(g)).toBe(g);
    expect(choose(g, a)).toBe(g);
    g = choose(g, y);
    expect(g.offer).toBeUndefined();
    expect(g.table.map((t) => t?.id ?? null)).toEqual([a, y, c, d]);
    expect(g.discard).toEqual([b, x]);
  });

  it("Forced March: resolve a second card; the next player fills both slots", () => {
    const [a, b, c, d, x, y] = perTurn;
    let g = resolve(rigged([a, b, c, d], [x, y], { rules: ["rule:extra-card"] }), 0, 0);
    expect(g.turn).toBe(0);
    expect(g.resolved).toBe(1);
    expect(g.table.map((t) => t?.id ?? null)).toEqual([null, b, c, d]);
    g = resolve(g, 2, null);
    expect(g.turn).toBe(1);
    expect(g.resolved).toBe(0);
    expect(g.table.map((t) => t?.id ?? null)).toEqual([x, b, y, d]);
    // Per-turn treasure comes once per turn, not once per card.
    expect(g.table.map((t) => t?.pile)).toEqual([0, 1, 0, 1]);
    expect(g.players[0].picks.map((p) => p.cardId)).toEqual([a, c]);
  });

  it("Forced March is optional: end the turn after one card", () => {
    const [a, b, c, d, x] = perTurn;
    let g = resolve(rigged([a, b, c, d], [x], { rules: ["rule:extra-card"] }), 3, 0);
    expect(endTurn(rigged([a, b, c, d], [x]))).toEqual(rigged([a, b, c, d], [x]));
    g = endTurn(g);
    expect(g.turn).toBe(1);
    expect(g.table.map((t) => t?.id ?? null)).toEqual([a, b, c, x]);
  });

  it("move every Attack or Power strength cost by 1", () => {
    const attack = CARDS.find((c) => c.tiers[0].cost.kind === "attack")!;
    const g = rigged(perTurn.slice(0, 4), [], { rules: ["rule:attack+1"] });
    const before = attack.tiers.map((t) => (t.cost.kind === "attack" ? t.cost.power : 0));
    const after = asPlayed(g, attack).tiers.map((t) => (t.cost.kind === "attack" ? t.cost.power : 0));
    expect(after).toEqual(before.map((p) => p + 1));
    const power = CARDS.find((c) => c.tiers[0].cost.kind === "power")!;
    expect(asPlayed(g, power)).toBe(power);
  });
});

describe("cards that stay the round", () => {
  const stay = (over: Partial<GameState> = {}) => {
    const [a, b, c, d, ...deck] = perTurn;
    const g = rigged([a, b, c, d], deck.slice(0, 12), { round: 2, ...over });
    return { g, a, b, c, d, next: deck.slice(0, 4) };
  };

  it("Improved fairness: every player may resolve the same card once, and takes its whole treasure", () => {
    const { g: base, a, b } = stay();
    let g: GameState = { ...base, settings: { ...base.settings, fair: true }, table: base.table.map((t) => ({ ...t!, pile: 2 })) };
    expect(standing(g)).toBe(true);
    g = resolve(g, 0, 0);
    expect(g.table[0]).toEqual({ id: a, pile: 2, took: [0] });
    expect(g.players[0].picks[0].treasure).toBe(2);
    // Treasure waits for the end of the round.
    expect(g.table[1]).toEqual({ id: b, pile: 2 });
    g = resolve(g, 0, 0);
    expect(g.players[1].picks[0]).toMatchObject({ cardId: a, treasure: 2 });
    expect(g.table[0]!.took).toEqual([0, 1]);
    // Nobody resolves a card twice in a round.
    expect(resolve({ ...g, turn: 0 }, 0, 0)).toEqual({ ...g, turn: 0 });
  });

  it("Improved fairness: the cards resolved go when the round ends; the others gain a round's treasure", () => {
    const { g: base, a, b, c, d, next } = stay();
    let g: GameState = { ...base, settings: { ...base.settings, fair: true } };
    g = resolve(g, 0, 0);
    g = resolve(g, 0, 0);
    g = resolve(g, 1, 0);
    expect(g.round).toBe(3);
    expect(g.discard).toEqual(expect.arrayContaining([a, b]));
    expect(g.table.map((t) => t?.id)).toEqual([next[0], next[1], c, d]);
    // A per-turn card that waited the whole round: once per player.
    expect(g.table.slice(2).map((t) => t!.pile)).toEqual([3, 3]);
    expect(g.table.every((t) => !t!.took)).toBe(true);
  });

  it("Improved fairness: no ramp in the first round, and no Shared Spoils in the rule deck", () => {
    const fair = newGame(settings({ fair: true, mode: "clash", slots: 6, rules: 0 }));
    expect(fair.table).toHaveLength(6);
    expect(newGame(settings({ fair: true, rules: 1 })).ruleDeck).not.toContain("rule:shared-spoils");
    expect(newGame(settings({ rules: 1 })).ruleDeck.length).toBe(AUGMENTATIONS.length - 1);
    expect(newGame(settings({ mode: "clash", slots: 6, rules: 0 })).table).toHaveLength(3);
    // Coop ignores the setting.
    expect(standing({ ...fair, settings: { ...fair.settings, mode: "coop" } })).toBe(false);
  });

  it("Shared Spoils: cards stay for the round it is in play", () => {
    const { g: base, a } = stay({ rules: ["rule:shared-spoils"] });
    const g = resolve(base, 0, 0);
    expect(g.table[0]).toMatchObject({ id: a, took: [0] });
    expect(g.turn).toBe(1);
  });

  it("Forced March still gives a second, different card", () => {
    const { g: base } = stay({ rules: ["rule:shared-spoils", "rule:extra-card"] });
    let g = resolve(base, 0, 0);
    expect(g.turn).toBe(0);
    expect(resolve(g, 0, 0)).toBe(g);
    g = resolve(g, 1, 0);
    expect(g.turn).toBe(1);
    expect(g.table.slice(0, 2).map((t) => t!.took)).toEqual([[0], [0]]);
  });
});

describe("rules on rewards by cost, Stack tokens and closed tiers", () => {
  const three = (kind: string) =>
    CARDS.find((c) => c.tiers.length === 3 && c.modes.includes("clash") && c.tiers.every((t) => t.cost.kind === kind))!;
  const on = (c: (typeof CARDS)[number], rules: string[]) =>
    rigged([c.id, ...perTurn.filter((id) => id !== c.id).slice(0, 3)], perTurn.slice(10, 16), { rules });

  it("double every tier of the cards with that cost, the hardest too, and never the treasure", () => {
    const c = three("attack");
    const g = on(c, ["rule:attack-double"]);
    expect(doubledTiers(g, c)).toEqual([0, 1, 2]);
    expect(doubledTiers(g, three("power"))).toEqual([]);
    const piled = { ...g, table: g.table.map((t, i) => (i === 0 ? { ...t!, pile: 3 } : t)) };
    const p = resolve(piled, 0, 2).players[0];
    expect(p.picks[0]).toMatchObject({ doubled: true, treasure: 3 });
    // With Hero's Blessing too, a tier is still done twice, not 4 times.
    expect(doubledTiers({ ...g, rules: ["rule:attack-double", "rule:medium-double"] }, c)).toEqual([0, 1, 2]);
  });

  it("halve every amount, rounded down but at least 1, on the card and in the tally", () => {
    const c = CARDS.find(
      (x) =>
        x.tiers[0].cost.kind === "pay" &&
        x.modes.includes("clash") &&
        x.tiers.some((t) => t.reward.some((r) => r.kind === "resource" && r.n >= 3)),
    )!;
    const g = on(c, ["rule:pay-half"]);
    const played = asPlayed(g, c);
    c.tiers.forEach((t, i) =>
      t.reward.forEach((r, k) => {
        const h = played.tiers[i].reward[k];
        if (r.kind === "resource" && h.kind === "resource") expect(h.n).toBe(Math.max(1, Math.floor(r.n / 2)));
      }),
    );
    const tier = c.tiers.findIndex((t) => t.reward.some((r) => r.kind === "resource" && r.n >= 3));
    const p = resolve(g, 0, tier).players[0];
    expect(p.picks[0].half).toBe(true);
    expect(pickReward(p.picks[0])).toEqual(played.tiers[tier].reward);
    expect(cardMods(g, c).half.every(Boolean)).toBe(true);
  });

  it("never halve a 1, and never put halving and doubling of the same cards in play together", () => {
    const g = rigged(perTurn.slice(0, 4), [], { rules: ["rule:combat-half"] });
    const fight = CARDS.find((c) => c.tiers[0].cost.kind === "combat" && c.tiers[0].reward.some((r) => r.kind === "exp" && r.n === 1));
    if (fight) {
      const exp = asPlayed(g, fight).tiers[0].reward.find((r) => r.kind === "exp");
      expect(exp).toMatchObject({ n: 1 });
    }
    for (let n = 1; n <= MAX_RULES; n++) {
      let s = newGame(settings({ rules: 4, seed: `CLASH${n}` }));
      for (let r = 0; r < 12 && !s.over; r++) {
        const fx = s.rules.map((id) => AUGMENTATIONS.find((a) => a.id === id)!.effect);
        const costs = fx.flatMap((e) => (e.kind === "costReward" ? [e.cost] : []));
        expect(new Set(costs).size).toBe(costs.length);
        expect(fx.filter((e) => e.kind === "combatStack").length).toBeLessThanOrEqual(1);
        expect(fx.some((e) => e.kind === "closeTier") && fx.some((e) => e.kind === "tier" && e.tier === 0)).toBe(false);
        s = { ...s, turn: (s.first + s.players.length - 1) % s.players.length };
        s = endTurn({ ...s, resolved: 1 });
      }
    }
  });

  it("move a recruit's price a step instead of doubling or halving the unit", () => {
    const priced = (c: (typeof CARDS)[number], i: number) =>
      c.tiers[i].reward.find((r) => r.kind === "recruit" || r.kind === "neutral" || r.kind === "unit") as
        | { price: string }
        | undefined;
    const half = CARDS.find(
      (c) =>
        c.modes.includes("clash") &&
        ["attack", "pay"].includes(c.tiers[0].cost.kind) &&
        c.tiers.every((t, i) => t.cost.kind === c.tiers[0].cost.kind && priced(c, i)?.price === "half"),
    )!;
    const kind = half.tiers[0].cost.kind;
    const up = on(half, [`rule:${kind}-double`]);
    expect(half.tiers.map((_, i) => priced(asPlayed(up, half), i)?.price)).toEqual(half.tiers.map(() => "free"));
    const down = on(half, [`rule:${kind}-half`]);
    expect(half.tiers.map((_, i) => priced(asPlayed(down, half), i)?.price)).toEqual(half.tiers.map(() => "full"));
    // Doubled: one unit, for free, in the tally too.
    const p = resolve(up, 0, 0).players[0];
    expect(pickReward(p.picks[0]).find((r) => r.kind === "recruit" || r.kind === "neutral" || r.kind === "unit")).toMatchObject({
      price: "free",
    });
    const units = (pl: typeof p) =>
      rewardTally(pl).filter((l) => l.key === "units" || l.key === "reinforce").reduce((n, l) => n + l.n, 0);
    expect(units(p)).toBe(1);
  });

  it("give every tier of a Combat card Stack tokens, on any unit", () => {
    const fight = CARDS.find((c) => c.tiers.length === 3 && c.tiers[0].cost.kind === "combat")!;
    const g = on(fight, ["rule:combat-stack-2"]);
    for (const t of asPlayed(g, fight).tiers) expect(t.reward.at(-1)).toEqual({ kind: "stack", tier: "any", n: 2 });
    expect(asPlayed(g, three("attack"))).toBe(three("attack"));
    const p = resolve(g, 0, 1).players[0];
    expect(p.picks[0].stack).toBe(2);
    expect(rewardTally(p).find((l) => l.key === "stack")?.n).toBeGreaterThanOrEqual(2);
  });

  it("Trial by Fire closes the easiest tier: it can't be resolved, a harder one can", () => {
    const c = three("attack");
    const g = on(c, ["rule:close-tier"]);
    expect(closedTiers(g, c)).toEqual([0]);
    expect(cardMods(g, c).closed).toEqual([true, false, false]);
    expect(resolve(g, 0, 0)).toBe(g);
    expect(resolve(g, 0, 1).players[0].picks[0].tier).toBe(1);
    expect(resolve(g, 0, null).players[0].picks[0].tier).toBe(null);
  });
});

describe("what the rules change, shown on the cards", () => {
  it("marks lowered and raised costs, doubled rewards and faster treasure", () => {
    const attack = CARDS.find((c) => c.tiers.every((t) => t.cost.kind === "attack" && t.cost.power > 1))!;
    const g = rigged(perTurn.slice(0, 4), [], { rules: ["rule:attack-1"] });
    expect(cardMods(g, attack).cost).toEqual([-1, -1, -1]);
    expect(cardMods({ ...g, rules: ["rule:attack+1"] }, attack).cost).toEqual([1, 1, 1]);
    expect(cardMods({ ...g, rules: [] }, attack)).toEqual({
      cost: [0, 0, 0],
      rich: [false, false, false],
      half: [false, false, false],
      bonus: [false, false, false],
      closed: [false, false, false],
      treasure: false,
    });
    const gold = CARDS.find((c) => c.tiers[0].reward.some((r) => r.kind === "resource" && r.res === "gold"))!;
    expect(cardMods({ ...g, rules: ["rule:double-gold"] }, gold).rich[0]).toBe(true);
    const golden = CARDS.find((c) => c.treasure.reward.kind === "resource" && c.treasure.reward.res === "gold")!;
    expect(cardMods({ ...g, rules: ["rule:rich-gold"] }, golden).treasure).toBe(true);
  });

  it("marks the slots a rule added", () => {
    const g = rigged(perTurn.slice(0, 6), [], { rules: ["rule:slots+2"], round: 2 });
    expect(g.table.map((_, i) => extraSlot(g, i))).toEqual([false, false, false, false, true, true]);
    expect(extraSlot({ ...g, rules: ["rule:slots-1"] }, 4)).toBe(false);
  });
});

describe("turn order", () => {
  it("starts each round with the next player along, and gives everybody one turn a round", () => {
    let g = newGame(settings({ rules: 0 }));
    const order: number[][] = [];
    while (!g.over) {
      (order[g.round - 1] ??= []).push(g.turn);
      g = resolve(g, g.table.findIndex((t) => t), 0);
    }
    expect(order.slice(0, 4)).toEqual([
      [0, 1, 2],
      [1, 2, 0],
      [2, 0, 1],
      [0, 1, 2],
    ]);
    expect(order).toHaveLength(LENGTHS.short);
  });
});

describe("saves", () => {
  it("move an old save's rules out of the adventure deck into their own, one a round", () => {
    const g = newGame(settings());
    const { rules, ruleDeck, ruleDiscard, ...rest } = g;
    void ruleDeck;
    void ruleDiscard;
    const old = {
      ...rest,
      settings: { ...g.settings, rules: undefined, augmentations: true },
      rule: rules[0],
      deck: [...g.deck.slice(0, 5), "rule:slots+1", ...g.deck.slice(5)],
      discard: ["rule:extra-card"],
    };
    const s = parseSave(JSON.stringify(old))!;
    expect(s.settings.rules).toBe(1);
    expect(s.rules).toEqual([rules[0]]);
    expect(s.ruleDeck.sort()).toEqual(["rule:extra-card", "rule:slots+1"]);
    expect(s.deck).toEqual(g.deck);
    expect(s.discard).toEqual([]);
    expect("rule" in s).toBe(false);
  });

  it("read back what they wrote, and refuse anything else", () => {
    const g = resolve(newGame(settings()), 0, 1);
    expect(parseSave(JSON.stringify(g))).toEqual(g);
    expect(parseSave("{")).toBeNull();
    expect(parseSave(JSON.stringify({ ...g, v: 2 }))).toBeNull();
    expect(parseSave(JSON.stringify({ ...g, deck: ["no-such-card"] }))).toBeNull();
  });
});

describe("card draw rewards", () => {
  it("let a player whose tier only gives cards pick another card from the Table", () => {
    const retreat = CARDS.find((c) => c.id === "mages-retreat")!;
    expect(retreat.tiers.every((t) => t.reward.some((r) => r.kind === "again"))).toBe(true);
    // A tier with resources besides the cards gives no extra pick.
    const camp = CARDS.find((c) => c.id === "scouts-camp")!;
    expect(camp.tiers.some((t) => t.reward.some((r) => r.kind === "again"))).toBe(false);

    let g = newGame(settings({ rules: 0 }));
    g.table[0] = { id: "mages-retreat", pile: 0 };
    g = resolve(g, 0, 1);
    expect(g.turn).toBe(0);
    expect(freePicks(g)).toBe(1);
    expect(g.log[0].text).toContain("may pick another card");
    // The second card ends the turn; the next player starts with no extra pick.
    g = resolve(g, g.table.findIndex((t) => t !== null), null);
    expect(g.turn).toBe(1);
    expect(g.extra).toBe(0);
    expect(freePicks(g)).toBe(0);
  });

  it("can be declined by ending the turn", () => {
    let g = newGame(settings({ rules: 0 }));
    g.table[0] = { id: "mages-retreat", pile: 0 };
    g = endTurn(resolve(g, 0, 0));
    expect(g.turn).toBe(1);
  });
});
