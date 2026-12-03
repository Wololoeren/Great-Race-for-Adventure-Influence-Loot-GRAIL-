import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { FACTIONS, HEROES, OFFICIAL_FACTIONS, faction, heroesOf } from "@/lib/catalogue";
import { LOCATIONS, locationPath } from "@/lib/locations";
import { GLYPHS, glyphPath } from "@/lib/glyphs";

const publicFile = (path: string) =>
  fileURLToPath(new URL(`../public${path}`, import.meta.url));

describe("catalogue", () => {
  it("has the ten official factions", () => {
    expect(OFFICIAL_FACTIONS).toHaveLength(10);
  });

  it("gives every faction at least one hero", () => {
    for (const f of FACTIONS) {
      expect(heroesOf(f.id).length, f.id).toBeGreaterThan(0);
    }
  });

  it("puts every hero in a faction that exists", () => {
    for (const h of HEROES) {
      expect(faction(h.factionId), h.id).toBeDefined();
    }
  });

  it("has a stat strip image for every hero's faction and class", () => {
    for (const h of HEROES) {
      const path = `/heroes/hero_stats-${h.factionId}-${h.klass}.webp`;
      expect(existsSync(publicFile(path)), path).toBe(true);
    }
  });
});

describe("locations", () => {
  it("has a picture for every location", () => {
    for (const l of LOCATIONS) {
      expect(existsSync(publicFile(locationPath(l.id))), l.id).toBe(true);
    }
  });

  it("has a light and a dark file for every icon", () => {
    for (const token of Object.keys(GLYPHS)) {
      for (const surface of ["light", "dark"] as const) {
        const path = glyphPath(token, surface)!;
        expect(existsSync(publicFile(path)), path).toBe(true);
      }
    }
  });

  it("has unique ids", () => {
    const ids = LOCATIONS.map((l) => l.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
