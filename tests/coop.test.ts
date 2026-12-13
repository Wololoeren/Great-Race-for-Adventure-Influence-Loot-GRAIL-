import { describe, expect, it } from "vitest";
import type { Difficulty } from "@/cards/types";
import {
  buyRenown,
  LEGEND_FAILS,
  LEGEND_VP,
  failedVpCards,
  fightLegend,
  legendCard,
  legendDifficulties,
  legendInPlay,
  fightHorde,
  hordeFights,
  hordeResult,
  hordeStack,
  hordeUnlocked,
  partyVp,
  renownPrice,
  goldenReady,
  goalFor,
  goldenInPlay,
  goldenCard,
  goldenPrice,
  goldenTest,
  maelstromCount,
  payGolden,
  testGolden,
  vpGoal,
} from "@/game/coop";
import { GOLDEN_IDS, goldenText, randomGolden, type GoldenId } from "@/game/golden";
import { rngFor, shuffle } from "@/lib/rng";
import {
  COMBAT_CARDS,
  buildDeck,
  DEFAULT_SLOTS,
  DIFFICULTIES,
  LENGTHS,
  cardOf,
  coopGoal,
  difficultyOf,
  endTurn,
  midTurn,
  middleVp,
  newGame,
  resolve,
  treasureOn,
  type GameState,
  type Length,
} from "@/game/engine";
import { treasureKind } from "@/cards/text";
import { rewardTally } from "@/game/tally";

const coop = (players = 3, difficulties: Difficulty[] = [...DIFFICULTIES]): GameState =>
  newGame({
    mode: "coop",
    players: Array.from({ length: players }, (_, i) => `P${i + 1}`),
    slots: DEFAULT_SLOTS,
    length: "short",
    rules: 0,
    difficulties,
    seed: "PARTY",
  });

/** The player whose turn it is fails the first card on the Table (unless
 * they already resolved one) and ends the turn. */
const pass = (g: GameState) => {
  if (midTurn(g)) return endTurn(g);
  const next = resolve(g, g.table.findIndex((t) => t !== null), null);
  return next.turn === g.turn && !next.over ? endTurn(next) : next;
};

/** A Coop game whose party has reached its goal. */
const unlocked = (players = 3, difficulties?: Difficulty[]): GameState => {
  const g = coop(players, difficulties);
  g.players[0].renown = vpGoal(g);
  return g;
};

describe("the deck", () => {
  const game = (mode: "clash" | "coop", length: Length, players: number, seed: string, difficulties = [...DIFFICULTIES]) =>
    newGame({
      mode,
      players: Array.from({ length: players }, (_, i) => `P${i}`),
      slots: DEFAULT_SLOTS,
      length,
      rules: 0,
      difficulties,
      seed,
      golden: [],
    });
  const coopFight = (id: string) => !cardOf(id).modes.includes("clash");
  const all = (g: GameState) => [...g.deck, ...g.table.flatMap((t) => (t ? [t.id] : []))];

  it("adds Coop's Victory point fights on top of the fight cards, at the chosen difficulties", () => {
    const g = game("coop", "short", 2, "D1", ["easy", "hard"]);
    const extra = all(g).filter(coopFight);
    expect(extra).toHaveLength(4);
    expect(extra.every((id) => ["easy", "hard"].includes(difficultyOf(cardOf(id))!))).toBe(true);
    expect(all(g).filter((id) => difficultyOf(cardOf(id)) !== null && !coopFight(id))).toHaveLength(COMBAT_CARDS);
    expect(all(game("clash", "short", 2, "D1")).some(coopFight)).toBe(false);
  });

  it("reshuffles in Coop until the cards sure to be drawn hold the goal on their middle tiers", () => {
    for (const length of Object.keys(LENGTHS) as Length[]) {
      for (let players = 2; players <= 8; players++) {
        for (let k = 0; k < 4; k++) {
          const g = game("coop", length, players, `R-${length}-${players}-${k}`);
          // The Table was filled from the top of the deck.
          const top = [...g.table.flatMap((t) => (t ? [t.id] : [])), ...g.deck];
          const vp = top.slice(0, LENGTHS[length] * players).reduce((n, id) => n + middleVp(id), 0);
          expect(vp, `${length} ${players} ${k}`).toBeGreaterThanOrEqual(coopGoal(length, players));
        }
      }
    }
  });

  it("leaves the Clash deck as shuffled", () => {
    const g = game("clash", "long", 8, "C1");
    const shuffled = shuffle(rngFor("C1", "deck", 0), buildDeck(g.settings));
    expect(all(g).sort()).toEqual([...shuffled].sort());
    expect(g.deck).toEqual(shuffled.slice(shuffled.length - g.deck.length));
  });
});

describe("the Altar of Renown", () => {
  it("sells 1 victory point; each use raises that price by its base", () => {
    let g = coop();
    expect(["gold", "building", "valuable"].map((r) => renownPrice(g, r as "gold"))).toEqual([5, 3, 1]);
    g = buyRenown(g, "valuable");
    expect(renownPrice(g, "valuable")).toBe(2);
    expect(renownPrice(g, "gold")).toBe(5);
    g = buyRenown(pass(g), "valuable");
    g = buyRenown(pass(g), "gold");
    expect(renownPrice(g, "valuable")).toBe(3);
    expect(renownPrice(g, "gold")).toBe(10);
    expect(partyVp(g)).toBe(3);
    expect(g.players.map((p) => p.renown ?? 0)).toEqual([1, 1, 1]);
    expect(rewardTally(g.players[0])).toEqual([{ key: "vp", n: 1, text: "1 Victory point" }]);
  });

  it("is used once a turn, on top of the card picked from the Table, and takes no slot", () => {
    const g = coop();
    const next = buyRenown(g, "gold");
    // Still the same player's turn, the Table untouched: they go on to pick a card.
    expect(next.turn).toBe(0);
    expect(next.table).toEqual(g.table);
    expect(goldenReady(next)).toBe(false);
    expect(buyRenown(next, "valuable")).toBe(next);
    // The card from the Table ends the turn as usual; the next player may use one again.
    const after = pass(next);
    expect(after.turn).toBe(1);
    expect(goldenReady(after)).toBe(true);
  });

  it("is not in Clash", () => {
    const g = newGame({ ...coop().settings, mode: "clash" });
    expect(buyRenown(g, "gold")).toBe(g);
    expect(hordeUnlocked(g)).toBe(false);
  });
});

describe("the final battle: the Neutral Horde", () => {
  it("unlocks at the rounds less 3, times the players, halved", () => {
    // Short: 10 rounds. 2 players: 7 points; 4 players: 14.
    expect(goalFor("short", 2)).toBe(7);
    expect(goalFor("medium", 3)).toBe(15);
    // Rounded up: (16 - 3) x 3 / 2 = 19.5.
    expect(goalFor("long", 3)).toBe(20);
    const g = coop(4);
    expect(vpGoal(g)).toBe(14);
    expect(hordeUnlocked(g)).toBe(false);
    g.players[1].renown = 13;
    expect(hordeUnlocked(g)).toBe(false);
    g.players[2].renown = 1;
    expect(hordeUnlocked(g)).toBe(true);
  });

  it("stacks the length's higher fight level, then the lower, then the higher... of the hardest difficulty", () => {
    // Short: levels V and IV.
    const g = unlocked(3, ["easy", "hard"]);
    expect(hordeFights(g)).toEqual([
      { level: 5, difficulty: "hard" },
      { level: 4, difficulty: "hard" },
      { level: 5, difficulty: "hard" },
    ]);
    // Hard V: 2 silver, 2 golden; Hard IV: 3 silver.
    const stack = hordeStack(g);
    expect(stack).toHaveLength(4 + 3 + 4);
    expect(stack.filter((t) => t === "golden")).toHaveLength(4);
    // Medium: VI and V; Long: VII and VI.
    for (const [length, levels] of [
      ["medium", [6, 5, 6]],
      ["long", [7, 6, 7]],
    ] as const) {
      const h: GameState = { ...g, settings: { ...g.settings, length } };
      expect(hordeFights(h).map((f) => f.level)).toEqual(levels);
    }
  });

  it("draws 5, 4 or 3 units for 1, 2 or 3 valuables; a win removes them, a loss shuffles them back", () => {
    let g = unlocked(3);
    const size = hordeStack(g).length;
    g = fightHorde(g, 0);
    expect(g.coop!.drawn).toBe(5);
    // Nothing else happens while the battle is fought.
    expect(resolve(g, 0, 0)).toBe(g);
    expect(buyRenown(g, "gold")).toBe(g);
    g = hordeResult(g, false);
    expect(hordeStack(g)).toHaveLength(size);
    // The fight was the player's pick for the turn: no second fight, but
    // the turn waits for a golden card (or End turn).
    expect(g.turn).toBe(0);
    expect(fightHorde(g, 0)).toBe(g);
    g = buyRenown(g, "gold");
    expect(g.turn).toBe(1);
    // A golden card first, then the fight, in one turn.
    g = buyRenown(g, "gold");
    g = hordeResult(fightHorde(g, 2), true);
    expect(hordeStack(g)).toHaveLength(size - 3);
    expect(g.turn).toBe(2);
  });

  it("is beaten when its stack is empty: the party wins at once", () => {
    let g = unlocked(2, ["easy"]);
    // Easy V (4 units) and Easy IV (3 units): 7 units.
    expect(hordeStack(g)).toHaveLength(7);
    g = hordeResult(fightHorde(g, 0), true);
    expect(g.over).toBe(false);
    g = hordeResult(fightHorde(pass(g), 0), true);
    expect(g.coop!.won).toBe(true);
    expect(g.over).toBe(true);
  });
});

describe("the golden cards chosen at setup", () => {
  const all = (): GameState => {
    const g = coop();
    g.settings.golden = [...GOLDEN_IDS];
    return g;
  };

  it("are the ones chosen, the Altar alone in older saves", () => {
    expect(goldenInPlay(coop())).toEqual(["renown"]);
    // 9 rewards, each paid for or won with an Attack, Defense or Power test.
    expect(goldenInPlay(all())).toHaveLength(40);
    expect(goldenInPlay(all()).slice(0, 5)).toEqual([
      "renown",
      "renown-attack",
      "renown-defense",
      "renown-power",
      "maelstrom",
    ]);
    const g = coop();
    g.settings.golden = ["spells"];
    expect(payGolden(g, "renown", "gold")).toBe(g);
    expect(payGolden(g, "spells", "gold")).not.toBe(g);
  });

  it("each keep their own prices, rising like the Altar's", () => {
    let g = payGolden(all(), "bazaar", "gold");
    expect(goldenPrice(g, "bazaar", "gold")).toBe(10);
    expect(goldenPrice(g, "artifacts", "gold")).toBe(5);
    expect(goldenPrice(g, "renown", "gold")).toBe(5);
    g = payGolden(pass(g), "artifacts", "building");
    expect(goldenPrice(g, "artifacts", "building")).toBe(6);
    expect(g.log[0].text).toBe(
      "P2 paid 3 :building: at the Artifact Merchant: Reveal 4 :artifact:, buy any: Minor 3, Major 5, Relic 7 :gold:.",
    );
  });

  it("give one reward per tier at the Artifact Merchant, Mage Guild, War Academy and Alchemical Shop", () => {
    const tiers = (id: GoldenId) => [0, 1, 2].map((t) => goldenText(id, t));
    expect(tiers("artifacts")).toEqual([
      "Sell 1 :artifact: Artifact from your hand for 5 :gold:",
      "Reveal 4 :artifact:, buy any: Minor 3, Major 5, Relic 7 :gold:",
      "Search (5) the :artifact: Artifact discard pile",
    ]);
    expect(tiers("spells-power")).toEqual([
      "The first Expert Water Spell",
      "The first Expert Earth Spell",
      "The first Expert Air Spell",
    ]);
    expect(tiers("abilities-attack")).toEqual([
      "Reveal 2 neutral :bronze: units, recruit 1 at half price",
      "Reveal 2 neutral :silver: units, recruit 1 at half price",
      "Reveal 2 neutral :golden: units, recruit 1 at half price",
    ]);
    expect(tiers("alchemy-defense")).toEqual([
      "Search (3) Spells",
      "Search (2) :artifact: Artifacts",
      "Search (2) :skill: Abilities",
    ]);
    // The resource paid picks the tier, and the tally counts what it gave.
    let g = payGolden(all(), "abilities", "valuable");
    expect(g.log[0].text).toBe("P1 paid 1 :valuable: at the War Academy: Reveal 2 neutral :golden: units, recruit 1 at half price.");
    do g = pass(g);
    while (g.turn !== 0);
    g = payGolden(g, "artifacts", "gold");
    const tally = rewardTally(g.players[0]);
    expect(tally.find((l) => l.key === "units")?.n).toBe(1);
    expect(tally.find((l) => l.key === "res-gold")?.n).toBe(5);
  });

  it("share the once-a-turn rule with the Altar and the Horde", () => {
    const g = payGolden(all(), "spells", "valuable");
    expect(goldenReady(g)).toBe(false);
    expect(payGolden(g, "renown", "gold")).toBe(g);
    expect(g.turn).toBe(0);
  });

  it("count their rewards in the player's tally", () => {
    let g = payGolden(all(), "bazaar", "gold");
    do g = pass(g);
    while (g.turn !== 0);
    g = payGolden(g, "spells", "gold");
    do g = pass(g);
    while (g.turn !== 0);
    g = payGolden(g, "experience", "valuable");
    expect(rewardTally(g.players[0]).map((l) => l.text)).toEqual(
      expect.arrayContaining(["1 :magic: Spell card", "1 :trade: Trading Post visit"]),
    );
    // 1 from the Library of Lore (the failed cards give none).
    expect(rewardTally(g.players[0]).find((l) => l.key === "exp")?.n).toBe(1);
  });

  it("may come before or after the card from the Table; the turn waits for it, or for End turn", () => {
    const g = all();
    // The card first: the turn waits, with no second pick.
    const picked = resolve(g, 0, null);
    expect(picked.turn).toBe(0);
    expect(midTurn(picked)).toBe(true);
    expect(picked.table[0]).toBe(null);
    expect(resolve(picked, 1, null)).toBe(picked);
    // Then a golden card: nothing is left, so the turn ends.
    const after = payGolden(picked, "bazaar", "gold");
    expect(after.turn).toBe(1);
    expect(goldenReady(after)).toBe(true);
    // Or End turn without one.
    expect(endTurn(picked).turn).toBe(1);
    // Without golden cards the card ends the turn at once.
    const none = coop();
    none.settings.golden = [];
    expect(resolve(none, 0, null).turn).toBe(1);
  });

  it("come in strength versions: three tiers of a test, the same reward, each tier rising by 2 when won", () => {
    let g = all();
    expect(goldenTest(g, "renown-attack")).toEqual([6, 9, 12]);
    expect(goldenTest(g, "spells-defense")).toEqual([3, 4, 5]);
    expect(goldenTest(g, "bazaar-power")).toEqual([3, 4, 5]);
    expect(goldenTest(g, "renown")).toEqual([]);
    // Not paid for with resources; the paid ones are not tests.
    expect(payGolden(g, "renown-attack", "gold")).toBe(g);
    expect(testGolden(g, "bazaar", 0)).toBe(g);
    g = testGolden(g, "renown-attack", 1);
    expect(partyVp(g)).toBe(1);
    expect(goldenTest(g, "renown-attack")).toEqual([6, 11, 12]);
    expect(goldenTest(g, "renown-defense")).toEqual([3, 4, 5]);
    expect(goldenReady(g)).toBe(false);
    expect(g.log[0].text).toBe("P1 won tier II at the Altar of Renown (Attack) for 1 victory point (1 of 11).");
    // A failure gives nothing and raises nothing, but uses the turn's golden card.
    g = testGolden(pass(g), "experience-power", null);
    expect(goldenReady(g)).toBe(false);
    expect(goldenTest(g, "experience-power")).toEqual([3, 4, 5]);
    expect(rewardTally(g.players[1])).toEqual([]);
    // A win gives the card's reward, counted in the tally.
    g = testGolden(pass(g), "experience-power", 0);
    expect(rewardTally(g.players[2]).find((l) => l.key === "exp")?.n).toBe(1);
    // A strength Maelstrom needs its targets to be won.
    g = pass(g);
    expect(testGolden(g, "maelstrom-defense", 0)).toBe(g);
    expect(testGolden(g, "maelstrom-defense", 0, [0, 1]).table[0]!.id).toBe(g.deck[0]);
  });

  it("the Imperial Treasury and the Pillar of Prowess give a reward per tier: the price paid or the tier won picks it", () => {
    let g = payGolden(all(), "income", "building");
    expect(g.log[0].text).toBe("P1 paid 3 :building: at the Imperial Treasury: :building: income +1 step.");
    expect(rewardTally(g.players[0]).map((l) => l.text)).toEqual(
      expect.arrayContaining(["+1 :building: income step"]),
    );
    g = testGolden(pass(g), "statistics-power", 1);
    expect(g.log[0].text).toBe(
      "P2 won tier II at the Pillar of Prowess (Power): Empower a Statistic card from your hand.",
    );
    expect(rewardTally(g.players[1]).find((l) => l.key === "statistic")?.n).toBe(1);
    g = testGolden(pass(g), "statistics-attack", 2);
    expect(rewardTally(g.players[2]).find((l) => l.key === "statEmpowered")?.n).toBe(1);
    // The card shows each tier's own reward.
    expect(goldenCard(g, "income").tiers.map((t) => t.reward[0])).toEqual([
      { kind: "income", res: "gold" },
      { kind: "income", res: "building" },
      { kind: "income", res: "valuable" },
    ]);
  });

  it("the Maelstrom replaces 2 Table cards: both are discarded, then refilled from the deck with their treasure", () => {
    const g = all();
    g.table[1]!.pile = 3;
    const gone = [g.table[1]!.id, g.table[3]!.id];
    // It needs 2 different cards on the Table.
    expect(payGolden(g, "maelstrom", "gold")).toBe(g);
    expect(payGolden(g, "maelstrom", "gold", [1])).toBe(g);
    expect(payGolden(g, "maelstrom", "gold", [1, 1])).toBe(g);
    const next = payGolden(g, "maelstrom", "gold", [1, 3]);
    expect(next.discard).toEqual(expect.arrayContaining(gone));
    // The treasure goes to the new card in that slot.
    expect(treasureOn(next.table[1]!)).toEqual([[treasureKind(cardOf(gone[0]).treasure), 3]]);
    expect(next.table[1]!.id).toBe(g.deck[0]);
    expect(next.table[3]).toEqual({ id: g.deck[1], pile: 0 });
    expect(next.log[0].text).toContain("the treasure goes to the new cards");
    expect(next.table.filter((t) => t !== null)).toHaveLength(g.table.length);
    expect(next.turn).toBe(0);
    expect(next.log[0].cards).toEqual([...gone, g.deck[0], g.deck[1]]);
    expect(rewardTally(next.players[0])).toEqual([]);
    // A Table of 1 card: the Maelstrom replaces that one.
    const small = all();
    small.table = [small.table[0]];
    expect(maelstromCount(small)).toBe(1);
    expect(payGolden(small, "maelstrom", "gold", [0]).table[0]!.id).toBe(small.deck[0]);
  });

  it("can be drawn at random for a game, the same for the same seed", () => {
    expect(randomGolden("SEED", 3)).toHaveLength(3);
    expect(new Set(randomGolden("SEED", GOLDEN_IDS.length))).toEqual(new Set(GOLDEN_IDS));
    expect(randomGolden("SEED", 3)).toEqual(randomGolden("SEED", 3));
    expect(randomGolden("SEED", 0)).toEqual([]);
  });
});

describe("the Trial of Legends", () => {
  /** The player whose turn it is fails a Victory point card, then ends the turn. */
  const failVp = (g: GameState) => {
    const before = structuredClone(g);
    before.table[0] = { id: "griffin-hunt", pile: 0 };
    const next = resolve(before, 0, null);
    return next.turn === before.turn ? endTurn(next) : next;
  };
  const opened = () => {
    let g = coop();
    for (let i = 0; i < LEGEND_FAILS; i++) g = failVp(g);
    return g;
  };

  it("comes into play once the party has failed 3 Victory point cards", () => {
    let g = coop();
    expect(legendInPlay(g)).toBe(false);
    g = failVp(failVp(g));
    expect(failedVpCards(g)).toBe(2);
    expect(legendInPlay(g)).toBe(false);
    expect(fightLegend(g, 0)).toBe(g);
    // Other failed cards do not count.
    g.table[0] = { id: "crypt", pile: 0 };
    expect(failedVpCards(resolve(g, 0, null))).toBe(2);
    expect(legendInPlay(opened())).toBe(true);
  });

  it("is three level VII fights, Normal, Hard and Impossible, for 2 victory points each", () => {
    const card = legendCard(opened());
    expect(card.tiers.map((t) => t.cost)).toEqual([
      { kind: "combat", level: 7, difficulty: "normal" },
      { kind: "combat", level: 7, difficulty: "hard" },
      { kind: "combat", level: 7, difficulty: "impossible" },
    ]);
    for (const t of card.tiers) expect(t.reward).toEqual([{ kind: "vp", n: 2 }]);
  });

  it("gives the party 2 victory points a win, and makes that fight a difficulty harder", () => {
    let g = opened();
    const vp = partyVp(g);
    g = fightLegend(g, 0);
    expect(partyVp(g)).toBe(vp + LEGEND_VP);
    expect(g.coop!.usedThisTurn).toBe(true);
    expect(legendDifficulties(g)).toEqual(["hard", "hard", "impossible"]);
    expect(g.log[0].text).toContain("won the VII Normal fight at the Trial of Legends for 2 victory points");
    // Once a turn, like any golden card.
    expect(fightLegend(g, 1)).toBe(g);
    g = fightLegend(pass(g), 0);
    g = fightLegend(pass(g), 1);
    g = fightLegend(pass(g), 2);
    expect(legendDifficulties(g)).toEqual(["impossible", "impossible", "impossible"]);
    expect(partyVp(g)).toBe(vp + 4 * LEGEND_VP);
  });

  it("gives nothing for a lost fight, but it is the turn's golden card", () => {
    const g = opened();
    const next = fightLegend(g, null);
    expect(partyVp(next)).toBe(partyVp(g));
    expect(legendDifficulties(next)).toEqual(["normal", "hard", "impossible"]);
    expect(next.coop!.usedThisTurn).toBe(true);
    expect(next.log[0].text).toContain("lost the fight at the Trial of Legends");
  });
});
