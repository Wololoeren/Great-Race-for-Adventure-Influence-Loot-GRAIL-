import { describe, expect, it } from "vitest";
import { addCardHelp, namedCards, readCardRefs } from "@/lib/cardRefs";
import { loadRules } from "@/lib/rules";
import { card } from "@/cards/catalogue";
import { TRADE_TABLE, WAR_MACHINES, tradeOf, visitOf } from "@/game/market";

describe("cards named in the rules", () => {
  it("finds every kind of card, longest name first", () => {
    expect(namedCards("Grand Bazaar, Fortified Garrisons and the Crypt")).toEqual([
      "g:bazaar",
      "r:rule:attack+1",
      "c:crypt",
    ]);
  });

  it("reads names across line breaks and HTML apostrophes", () => {
    expect(namedCards("Derelict Ship, Griffin\nConservatory and Titan&#39;s Workshop")).toEqual([
      "c:derelict-ship",
      "c:griffin-conservatory",
      "c:titans-workshop",
    ]);
  });

  it("takes the Trading Post and the Factory for visits, and leaves out the Battlefield expansion", () => {
    expect(namedCards("Visit a Trading Post or a War Machine Factory")).toEqual(["m:trade", "m:warMachine"]);
    expect(namedCards("the Battlefield expansion")).toEqual([]);
  });

  it("puts a ? at the end of each block that names cards, not in headings or links", () => {
    const html = addCardHelp(
      '<h2>Crypt</h2><p>Fight the <a href="#x">Crypt</a> or the Pyramid.</p><ul><li>Imp Cache<ul><li>none</li></ul></li></ul>',
    );
    expect(html).toContain('<h2>Crypt</h2>');
    expect(html).toContain('the Pyramid. <button type="button" class="cardsHelp" data-cards="c%3Apyramid"');
    expect(html).toMatch(/Imp Cache <button[^>]*data-cards="c%3Aimp-cache"[^>]*>\?<\/button><ul>/);
    expect(html.match(/cardsHelp/g)).toHaveLength(2);
  });

  it("shows a card once per table row", () => {
    const html = addCardHelp("<table><tr><td>Trading Post</td><td>Visit a Trading Post</td></tr></table>");
    expect(html.match(/cardsHelp/g)).toHaveLength(1);
  });

  it("marks the rulebook's card names", () => {
    const { html } = loadRules();
    expect(html).toContain('data-cards="c%3Aimp-cache,c%3Adragon-fly-hive');
    expect(html).toContain("c%3Agriffin-conservatory,c%3Apyramid");
    expect(html).toContain('data-cards="m%3AwarMachine,c%3Agremlin-workshop,c%3Abarracks,c%3Acommanders-tent"');
    const rules = html.match(/data-cards="(r%3Arule%3Aslots%2B1[^"]*)"/)?.[1];
    expect(readCardRefs(rules!)).toEqual(["r:rule:slots+1", "r:rule:slots+2", "r:rule:slots+3"]);
  });
});

describe("the Trading Post and the War Machine Factory", () => {
  it("finds the visit a tier's reward gives", () => {
    expect(visitOf([{ kind: "draw", n: 1 }])).toBeNull();
    expect(visitOf([{ kind: "warMachine" }, { kind: "draw", n: 1 }])).toBe("warMachine");
    expect(visitOf([{ kind: "warMachine" }, { kind: "trade" }])).toBe("trade");
    expect(visitOf([null])).toBeNull();
  });

  it("has the rulebook's Trade Table", () => {
    expect(TRADE_TABLE).toHaveLength(6);
    expect(tradeOf("gold", "valuable")).toMatchObject({ give: 6, get: 1 });
    expect(tradeOf("valuable", "gold")).toMatchObject({ give: 1, get: 3 });
    expect(tradeOf("gold", "gold")).toBeUndefined();
  });

  it("prices every War Machine higher at a Trading Post", () => {
    expect(WAR_MACHINES).toHaveLength(5);
    for (const m of WAR_MACHINES) expect(m.post, m.name).toBeGreaterThan(m.factory);
  });
});

describe("Griffin Hunt", () => {
  it("puts its tier III Stack token on a bronze or silver unit", () => {
    expect(card("griffin-hunt")!.tiers[2].reward).toContainEqual({ kind: "stack", tier: "bronze", n: 1, orSilver: true });
  });
});
