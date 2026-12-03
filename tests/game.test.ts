import { describe, expect, it } from "vitest";
import { AUGMENTATIONS } from "@/cards/augmentations";
import { CARDS } from "@/cards/catalogue";
import {
  DEFAULT_SLOTS,
  LENGTHS,
  asPlayed,
  buildDeck,
  cardOf,
  doubledTier,
  newGame,
  parseSave,
  resolve,
  slotCount,
  type GameState,
  type Settings,
} from "@/game/engine";

const settings = (over: Partial<Settings> = {}): Settings => ({
  players: ["Ann", "Bo", "Cy"],
  slots: DEFAULT_SLOTS,
  length: "short",
  augmentations: true,
  seed: "TESTSEED",
  ...over,
});

const perTurn = CARDS.filter((c) => c.treasure.per === "turn").map((c) => c.id);
const perRound = CARDS.filter((c) => c.treasure.per === "round").map((c) => c.id);

/** A game with a chosen Table and deck top, so a test reads like a scenario. */
function rigged(table: string[], deck: string[], over: Partial<GameState> = {}): GameState {
  const g = newGame(settings({ augmentations: false }));
  const used = new Set([...table, ...deck]);
  return {
    ...g,
    table: table.map((id) => ({ id, pile: 0 })),
    deck: [...deck, ...g.deck.filter((id) => !used.has(id))],
    discard: [],
    rule: null,
    ...over,
  };
}

describe("setting up", () => {
  it("builds the deck from every card plus the rules", () => {
    expect(buildDeck(settings())).toHaveLength(CARDS.length + AUGMENTATIONS.length);
    expect(buildDeck(settings({ augmentations: false }))).toHaveLength(CARDS.length);
  });

  it("deals the baseline Table, the same for the same seed", () => {
    const a = newGame(settings({ augmentations: false }));
    expect(a.table).toHaveLength(DEFAULT_SLOTS);
    expect(a.table.every((t) => t.pile === 0)).toBe(true);
    expect(newGame(settings({ augmentations: false })).table).toEqual(a.table);
    expect(newGame(settings({ augmentations: false, seed: "OTHER" })).table).not.toEqual(a.table);
  });

  it("lets you choose the Table size", () => {
    expect(newGame(settings({ slots: 6, augmentations: false })).table).toHaveLength(6);
  });
});

describe("a turn", () => {
  it("gives the treasure to the player, discards the card and fills the gap", () => {
    const [a, b, c, d, next] = perTurn;
    let g = rigged([a, b, c, d], [next]);
    g.table[1].pile = 3;
    g = resolve(g, 1, 0);
    const kind = cardOf(b).treasure.reward;
    expect(kind.kind).toBe("resource");
    if (kind.kind === "resource") expect(g.players[0].treasure[kind.res]).toBe(3);
    expect(g.players[0].picks).toEqual([
      { round: 1, cardId: b, tier: 0, treasure: 3, kind: kind.kind === "resource" ? kind.res : "", doubled: false },
    ]);
    expect(g.discard).toEqual([b]);
    expect(g.table.map((t) => t.id)).toEqual([a, next, c, d]);
    expect(g.turn).toBe(1);
  });

  it("piles per-turn treasure on the cards left behind, not on the new one", () => {
    const [a, b, c, next] = perTurn;
    const r = perRound[0];
    const g = resolve(rigged([a, b, c, r], [next]), 0, null);
    expect(g.table.map((t) => [t.id, t.pile])).toEqual([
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
    expect(g.turn).toBe(0);
    expect(g.table[0]).toEqual({ id: r, pile: 1 });
  });

  it("ends the game after the last round", () => {
    let g = newGame(settings({ augmentations: false }));
    for (let i = 0; i < LENGTHS.short * 3; i++) g = resolve(g, 0, 0);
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

  it("take no slot when flipped: they become the rule in play, replacing the last", () => {
    const [a, b, c, d, e, f] = perTurn;
    let g = rigged([a, b, c, d], ["rule:attack+1", e, "rule:power-1", f]);
    g = resolve(g, 0, 0);
    expect(g.rule).toBe("rule:attack+1");
    expect(g.table.map((t) => t.id)).toEqual([e, b, c, d]);
    g = resolve(g, 0, 0);
    expect(g.rule).toBe("rule:power-1");
    expect(g.discard).toContain("rule:attack+1");
  });

  it("grow the Table at once, and shrink it as cards are taken", () => {
    let g = rigged(perTurn.slice(0, 4), perTurn.slice(4, 20), { rule: "rule:slots+3" });
    g = resolve(g, 0, 0);
    expect(slotCount(g)).toBe(7);
    expect(g.table).toHaveLength(7);
    g = { ...g, rule: "rule:slots-2" };
    g = resolve(g, 0, 0);
    expect(g.table).toHaveLength(6);
    for (let i = 0; i < 6; i++) g = resolve(g, 0, 0);
    expect(g.table).toHaveLength(2);
  });

  it("double the treasure of one rate", () => {
    const [a, b, c, d, next] = perTurn;
    const g = resolve(rigged([a, b, c, d], [next], { rule: "rule:rich-resources" }), 0, 0);
    expect(g.table.slice(1).map((t) => t.pile)).toEqual([2, 2, 2]);
  });

  it("double the easiest or middle tier, of three-tier cards only", () => {
    const three = CARDS.find((c) => c.tiers.length === 3)!;
    const one = CARDS.find((c) => c.tiers.length === 1)!;
    const g = rigged(perTurn.slice(0, 4), [], { rule: "rule:medium-double" });
    expect(doubledTier(g, three)).toBe(1);
    expect(doubledTier(g, one)).toBeUndefined();
  });

  it("move every Attack or Power strength cost by 1", () => {
    const attack = CARDS.find((c) => c.tiers[0].cost.kind === "attack")!;
    const g = rigged(perTurn.slice(0, 4), [], { rule: "rule:attack+1" });
    const before = attack.tiers.map((t) => (t.cost.kind === "attack" ? t.cost.power : 0));
    const after = asPlayed(g, attack).tiers.map((t) => (t.cost.kind === "attack" ? t.cost.power : 0));
    expect(after).toEqual(before.map((p) => p + 1));
    const power = CARDS.find((c) => c.tiers[0].cost.kind === "power")!;
    expect(asPlayed(g, power)).toBe(power);
  });
});

describe("saves", () => {
  it("read back what they wrote, and refuse anything else", () => {
    const g = resolve(newGame(settings()), 0, 1);
    expect(parseSave(JSON.stringify(g))).toEqual(g);
    expect(parseSave("{")).toBeNull();
    expect(parseSave(JSON.stringify({ ...g, v: 2 }))).toBeNull();
    expect(parseSave(JSON.stringify({ ...g, deck: ["no-such-card"] }))).toBeNull();
  });
});
