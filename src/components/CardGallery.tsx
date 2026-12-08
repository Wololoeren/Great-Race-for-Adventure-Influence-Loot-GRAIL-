"use client";

import { useMemo, useState } from "react";
import AdventureCard from "./AdventureCard";
import { Glyph } from "./RichText";
import { CARDS, FAMILY_ORDER } from "@/cards/catalogue";
import { FAMILY, cardText } from "@/cards/text";
import type { Cost, Family } from "@/cards/types";

type CostKind = Cost["kind"];

const COSTS: { kind: CostKind; label: string }[] = [
  { kind: "combat", label: "Combat" },
  { kind: "attack", label: "Attack" },
  { kind: "defense", label: "Defense" },
  { kind: "power", label: "Power" },
  { kind: "pay", label: "Pay" },
  { kind: "discard", label: "Discard" },
  { kind: "remove", label: "Remove cards" },
  { kind: "removeAbility", label: "Remove an Ability" },
  { kind: "sacrifice", label: "Sacrifice" },
  { kind: "bank", label: "Creature bank" },
];

const SEARCHABLE = new Map(CARDS.map((c) => [c.id, cardText(c).replace(/:[a-z_]+:/g, " ").toLowerCase()]));

/**
 * The deck, as a wall of cards: pick a family (what the card gives), a cost
 * (what it asks) or type to search the card text.
 */
export default function CardGallery() {
  const [family, setFamily] = useState<Family | null>(null);
  const [cost, setCost] = useState<CostKind | null>(null);
  const [query, setQuery] = useState("");

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return CARDS.filter(
      (c) =>
        (!family || c.family === family) &&
        (!cost || c.tiers[0].cost.kind === cost) &&
        (!q || SEARCHABLE.get(c.id)!.includes(q)),
    );
  }, [family, cost, query]);

  const count = (f: Family) => CARDS.filter((c) => c.family === f).length;
  const copies = shown.reduce((n, c) => n + c.copies, 0);

  return (
    <div className="gallery">
      <div className="galleryFilters panel">
        <div className="filterRow" role="group" aria-label="Reward">
          <span className="label">Reward</span>
          <button className="chip" aria-pressed={family === null} onClick={() => setFamily(null)}>
            All
          </button>
          {FAMILY_ORDER.map((f) => (
            <button
              key={f}
              className="chip"
              aria-pressed={family === f}
              onClick={() => setFamily(family === f ? null : f)}
            >
              <Glyph name={FAMILY[f].glyph} />
              {FAMILY[f].name}
              <small>{count(f)}</small>
            </button>
          ))}
        </div>
        <div className="filterRow" role="group" aria-label="Cost">
          <span className="label">Cost</span>
          <button className="chip" aria-pressed={cost === null} onClick={() => setCost(null)}>
            All
          </button>
          {COSTS.map((c) => (
            <button
              key={c.kind}
              className="chip"
              aria-pressed={cost === c.kind}
              onClick={() => setCost(cost === c.kind ? null : c.kind)}
            >
              {c.label}
            </button>
          ))}
          <input
            className="gallerySearch"
            type="search"
            placeholder="Search cards…"
            aria-label="Search cards"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </div>

      <p className="galleryCount">
        {shown.length} {shown.length === 1 ? "card" : "cards"}
        {copies !== shown.length && ` · ${copies} with copies`}
      </p>

      <div className="galleryGrid">
        {shown.map((c) => (
          <AdventureCard key={c.id} card={c} />
        ))}
      </div>
      {shown.length === 0 && <p className="galleryEmpty">No card matches.</p>}
    </div>
  );
}
