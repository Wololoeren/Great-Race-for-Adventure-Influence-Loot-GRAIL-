import { CARDS } from "@/cards/catalogue";
import { AUGMENTATIONS } from "@/cards/augmentations";
import { GOLDEN } from "@/game/golden";
import { FINAL_KINDS, FINAL_NAME } from "@/game/finals";

/**
 * The cards the rules name, for the "?" after a paragraph, list item or
 * table cell that names them: a click shows those cards.
 *
 * A reference is a kind and an id: `c:` a Table card, `r:` a rule card
 * (meta-rule augmentation), `g:` a golden card (its paid version) and `m:`
 * a visit (the Trading Post or the War Machine Factory: what is for sale),
 * `l:` the Trial of Legends, `f:` a Coop final battle.
 */
export type CardRef = `${"c" | "r" | "g" | "m" | "l" | "f"}:${string}`;

/** Names the rules use for something else than the card of that name. */
const NOT_A_CARD = new Set(["Battlefield"]);

/** Names that stand for a visit rather than a card. */
const VISITS: Record<string, CardRef> = {
  "Trading Post": "m:trade",
  "War Machine Factory": "m:warMachine",
};

/** Every name the rules may use, with what it stands for. */
export const CARD_NAMES: ReadonlyMap<string, CardRef> = (() => {
  const names = new Map<string, CardRef>();
  for (const c of CARDS) names.set(c.name, `c:${c.id}`);
  for (const a of AUGMENTATIONS) names.set(a.name, `r:${a.id}`);
  for (const g of GOLDEN) if (g.cost === "pay") names.set(g.name, `g:${g.id}`);
  for (const [name, ref] of Object.entries(VISITS)) names.set(name, ref);
  names.set("Trial of Legends", "l:trial-of-legends");
  for (const k of FINAL_KINDS) names.set(FINAL_NAME[k], `f:${k}`);
  for (const name of NOT_A_CARD) names.delete(name);
  return names;
})();

/** The references a "?" carries in its data-cards. */
export function readCardRefs(data: string): CardRef[] {
  return data.split(",").filter(Boolean).map(decodeURIComponent) as CardRef[];
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The names, longest first so "Grand Bazaar" wins over "Bazaar"; an
 * apostrophe may be written as itself, curly, or as the HTML entity. */
const NAME_PATTERN = new RegExp(
  `(?<![\\w'’])(${[...CARD_NAMES.keys()]
    .sort((a, b) => b.length - a.length)
    .map((n) => escape(n).replace(/'/g, "(?:'|’|&#39;|&apos;)").replace(/ /g, "\\s+"))
    .join("|")})(?![\\w’]|&#39;)`,
  "g",
);

const unescape = (s: string) => s.replace(/&#39;|&apos;|’/g, "'").replace(/\s+/g, " ");

/** The cards a piece of text names, in order, each once. */
export function namedCards(text: string): CardRef[] {
  const refs: CardRef[] = [];
  for (const m of text.matchAll(NAME_PATTERN)) {
    const ref = CARD_NAMES.get(unescape(m[1]));
    if (ref && !refs.includes(ref)) refs.push(ref);
  }
  return refs;
}

/** The blocks that get a "?": a paragraph, a list item, a table cell. */
const BLOCKS = new Set(["p", "li", "td"]);
/** Text inside these is not read for names. */
const SKIP = new Set(["a", "th", "h1", "h2", "h3", "h4", "h5", "h6", "code", "pre", "button"]);

function helpButton(refs: CardRef[]): string {
  const names = refs.map((r) => [...CARD_NAMES].find(([, v]) => v === r)?.[0] ?? r).join(", ");
  return (
    // Encoded, so a rule's id ("rule:slots+1") never reads as an icon token.
    ` <button type="button" class="cardsHelp" data-cards="${refs.map(encodeURIComponent).join(",")}"` +
    ` aria-label="Show the cards: ${names.replace(/"/g, "&quot;")}" title="Show these cards">?</button>`
  );
}

/**
 * Puts a "?" at the end of every paragraph, list item and table cell of the
 * rules' HTML that names cards. A list item holding a list gets its "?"
 * before that list, for its own text.
 */
export function addCardHelp(html: string): string {
  let out = "";
  // Open elements, innermost last; each block collects the names in its
  // text, and a table row remembers what its cells have shown.
  const stack: { tag: string; refs: CardRef[] | null; shown?: Set<CardRef> }[] = [];
  const block = () => {
    for (let i = stack.length - 1; i >= 0; i--) if (stack[i].refs) return stack[i];
    return null;
  };
  const skipping = () => stack.some((e) => SKIP.has(e.tag));
  const flush = (b: { tag: string; refs: CardRef[] | null } | null) => {
    if (!b?.refs) return;
    // A row shows each card once: "Trading Post | Visit a Trading Post".
    const row = b.tag === "td" ? stack.findLast((e) => e.tag === "tr") : undefined;
    const refs = row?.shown ? b.refs.filter((r) => !row.shown!.has(r)) : b.refs;
    if (refs.length) out += helpButton(refs);
    for (const r of refs) row?.shown?.add(r);
    b.refs = [];
  };

  for (const m of html.matchAll(/<(\/?)([a-zA-Z][a-zA-Z0-9]*)[^>]*>|[^<]+/g)) {
    const [token, closing, rawTag] = m;
    if (!rawTag) {
      const b = block();
      if (b?.refs && !skipping()) for (const r of namedCards(token)) if (!b.refs.includes(r)) b.refs.push(r);
      out += token;
      continue;
    }
    const tag = rawTag.toLowerCase();
    if (closing) {
      const at = stack.map((e) => e.tag).lastIndexOf(tag);
      if (at >= 0) {
        if (BLOCKS.has(tag)) flush(stack[at]);
        stack.length = at;
      }
      out += token;
      continue;
    }
    // A list or paragraph inside a list item: the item's own text ends here.
    if ((tag === "ul" || tag === "ol" || tag === "p") && stack.at(-1)?.tag === "li") flush(stack.at(-1)!);
    out += token;
    if (/\/>$/.test(token) || ["img", "br", "hr", "input"].includes(tag)) continue;
    stack.push({ tag, refs: BLOCKS.has(tag) ? [] : null, ...(tag === "tr" && { shown: new Set<CardRef>() }) });
  }
  return out;
}
