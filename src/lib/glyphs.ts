import { asset } from "./assets";

/**
 * The game icons that card and rules text can use, in the Card Creator's
 * syntax: "Gain 5 :gold: and 1 :valuable:."
 *
 * Each icon has two files from the rulebook's glyph set: the plain one, drawn
 * in black for parchment, and a gold ("-yellow") one for dark surfaces such as
 * GRAIL's leather cards. The resources keep their own colours on both.
 */

export type Surface = "light" | "dark";

interface GlyphDef {
  light: string;
  dark: string;
  label: string;
}

export const GLYPHS: Record<string, GlyphDef> = {
  gold: { light: "gold", dark: "gold", label: "Gold" },
  building: { light: "building_materials", dark: "building_materials", label: "Building materials" },
  valuable: { light: "valuables", dark: "valuables", label: "Valuables" },
  experience: { light: "experience", dark: "experience-yellow", label: "Experience" },
  artifact: { light: "artifact", dark: "artifact-yellow", label: "Artifact" },
  attack: { light: "attack", dark: "attack-yellow", label: "Attack" },
  pay: { light: "pay", dark: "pay-yellow", label: "Pay" },
  treasure: { light: "treasure", dark: "treasure-yellow", label: "Treasure die" },
  resource: { light: "resource_die", dark: "resource-yellow", label: "Resource die" },
  might: { light: "might", dark: "might-yellow", label: "Might" },
  magic: { light: "magic", dark: "magic-yellow", label: "Magic" },
  morale: { light: "morale_positive", dark: "morale_positive-yellow", label: "Positive Morale" },
  morale_negative: {
    light: "morale_negative",
    dark: "morale_negative-yellow",
    label: "Negative Morale",
  },
};

/** The /public path of an icon, without the Pages base path. */
export function glyphPath(token: string, surface: Surface): string | null {
  const def = GLYPHS[token];
  return def ? `/glyphs/${def[surface]}.svg` : null;
}

export function glyphSrc(token: string, surface: Surface): string | null {
  const path = glyphPath(token, surface);
  return path ? asset(path) : null;
}

export function glyphLabel(token: string): string {
  return GLYPHS[token]?.label ?? token;
}

/** Matches a :token: in text. Only known tokens are turned into icons, so a
 * typo stays visible as text instead of vanishing. */
export const GLYPH_TOKEN = /:([a-z_]+):/g;
