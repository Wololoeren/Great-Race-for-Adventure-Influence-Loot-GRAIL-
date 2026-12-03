/* eslint-disable @next/next/no-img-element -- static export, no image optimiser */
import { Fragment } from "react";
import { asset } from "@/lib/assets";

/**
 * Card text with inline game icons, in the Card Creator's syntax:
 * "Gain 5 :gold: and 1 :valuable:." Using the same tokens means a card
 * written in the Card Creator reads the same here.
 *
 * Only tokens with a glyph in public/glyphs are listed; an unknown token is
 * left as text so a typo shows up on the card instead of vanishing.
 *
 * The rulebook's plain glyphs are black, drawn for parchment. GRAIL's cards
 * are dark leather, so the one-colour icons use the rulebook's gold
 * ("-yellow") versions; the resources keep their own colours.
 */
export const GLYPHS: Record<string, string> = {
  gold: "gold",
  building: "building_materials",
  valuable: "valuables",
  experience: "experience-yellow",
  artifact: "artifact-yellow",
  attack: "attack-yellow",
  pay: "pay-yellow",
  treasure: "treasure-yellow",
  resource: "resource-yellow",
  might: "might-yellow",
  magic: "magic-yellow",
  morale: "morale_positive-yellow",
  morale_negative: "morale_negative-yellow",
};

export function Glyph({ name, title }: { name: string; title?: string }) {
  const file = GLYPHS[name];
  if (!file) return <>{`:${name}:`}</>;
  return (
    <img
      className="glyph"
      src={asset(`/glyphs/${file}.svg`)}
      alt={title ?? name.replace("_", " ")}
      title={title ?? name.replace("_", " ")}
    />
  );
}

export default function RichText({ text }: { text: string }) {
  const parts = text.split(/:([a-z_]+):/g);
  return (
    <>
      {parts.map((part, i) =>
        i % 2 === 1 ? <Glyph key={i} name={part} /> : <Fragment key={i}>{part}</Fragment>,
      )}
    </>
  );
}
