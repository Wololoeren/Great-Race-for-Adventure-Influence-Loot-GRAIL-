import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { GLYPHS } from "@/lib/glyphs";
import { RULES_FILE, loadRules, renderRules, slugify } from "@/lib/rules";

const markdown = readFileSync(RULES_FILE, "utf8");
const rules = loadRules();

describe("rules page", () => {
  it("takes its title from the first heading", () => {
    expect(rules.title).toBe("GRAIL Rules");
    expect(rules.html).not.toContain("<h1");
  });

  it("lists the main sections in the contents", () => {
    const sections = rules.toc.filter((e) => e.depth === 2).map((e) => e.text);
    for (const name of ["Setup", "A round", "Your turn", "Treasure", "Costs", "Rewards", "Ending the game", "Glossary"]) {
      expect(sections).toContain(name);
    }
  });

  it("gives every heading a unique id", () => {
    const ids = rules.toc.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("only uses icons it knows", () => {
    // A leftover :token: is a typo or an icon nobody added to lib/glyphs.
    expect(rules.html.match(/:[a-z_]+:/g) ?? []).toEqual([]);
  });

  it("points every internal link at a heading", () => {
    const ids = new Set(rules.toc.map((e) => e.id));
    const links = [...rules.html.matchAll(/href="#([^"]+)"/g)].map((m) => m[1]);
    expect(links.length).toBeGreaterThan(0);
    for (const id of links) expect(ids, `#${id}`).toContain(id);
  });

  it("explains every icon in the glossary", () => {
    for (const token of Object.keys(GLYPHS)) {
      expect(markdown, token).toContain(`| :${token}: |`);
    }
  });

  it("marks proposed rules", () => {
    expect(rules.html).toContain('<blockquote class="proposed">');
  });
});

describe("renderRules", () => {
  it("numbers repeated headings", () => {
    const { toc } = renderRules("# T\n\n## Notes\n\n## Notes\n");
    expect(toc.map((e) => e.id)).toEqual(["notes", "notes-2"]);
  });

  it("opens external links in a new tab and keeps anchors in place", () => {
    const { html } = renderRules("[a](https://example.com) [b](#here)");
    expect(html).toContain('href="https://example.com" target="_blank"');
    expect(html).toContain('<a href="#here">b</a>');
  });

  it("leaves unknown tokens visible", () => {
    expect(renderRules(":gold: :nonsense:").html).toContain(":nonsense:");
  });

  it("slugifies headings", () => {
    expect(slugify("Clash: bracket of final battles")).toBe("clash-bracket-of-final-battles");
  });
});
