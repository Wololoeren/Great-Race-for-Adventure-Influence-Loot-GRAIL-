/* eslint-disable @next/next/no-img-element -- static export, no image optimiser */
import { Fragment } from "react";
import { glyphLabel, glyphSrc, type Surface } from "@/lib/glyphs";

/**
 * Card text with inline game icons, in the Card Creator's syntax:
 * "Gain 5 :gold: and 1 :valuable:." Using the same tokens means a card
 * written in the Card Creator reads the same here. See lib/glyphs.
 */

export function Glyph({ name, surface = "dark" }: { name: string; surface?: Surface }) {
  const src = glyphSrc(name, surface);
  if (!src) return <>{`:${name}:`}</>;
  const label = glyphLabel(name);
  return <img className="glyph" src={src} alt={label} title={label} />;
}

export default function RichText({ text, surface = "dark" }: { text: string; surface?: Surface }) {
  const parts = text.split(/:([a-z_]+):/g);
  return (
    <>
      {parts.map((part, i) =>
        i % 2 === 1 ? (
          <Glyph key={i} name={part} surface={surface} />
        ) : (
          <Fragment key={i}>{part}</Fragment>
        ),
      )}
    </>
  );
}
