import { readFileSync } from "node:fs";
import path from "node:path";
import { Marked, type Tokens } from "marked";
import { GLYPHS, GLYPH_TOKEN, glyphLabel, glyphSrc } from "./glyphs";

/**
 * The rules, from docs/RULES.md to the /rules page.
 *
 * docs/RULES.md is the one source: it reads fine on GitHub, and this turns it
 * into the app's page at build time, so the page is static and works offline.
 * On the way it gives every heading an id for the table of contents, turns
 * :gold:-style tokens into the rulebook's icons, styles the "Proposed" notes,
 * and wraps tables so a phone can scroll them sideways.
 */

export interface TocEntry {
  id: string;
  text: string;
  depth: 2 | 3;
}

export interface Rules {
  title: string;
  html: string;
  toc: TocEntry[];
}

export const RULES_FILE = path.join(process.cwd(), "docs", "RULES.md");

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/<[^>]+>/g, "")
    .replace(/&[a-z#0-9]+;/g, "")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-");
}

function plain(text: string): string {
  return text.replace(GLYPH_TOKEN, "").replace(/[*_`]/g, "").trim();
}

/** Icons on parchment: the plain black glyphs, drawn for exactly that. */
function iconise(html: string): string {
  return html.replace(GLYPH_TOKEN, (match, token: string) => {
    if (!(token in GLYPHS)) return match;
    const label = glyphLabel(token);
    return `<img class="glyph" src="${glyphSrc(token, "light")}" alt="${label}" title="${label}">`;
  });
}

export function renderRules(markdown: string): Rules {
  let title = "";
  const toc: TocEntry[] = [];
  const used = new Map<string, number>();

  const marked = new Marked({
    gfm: true,
    renderer: {
      heading({ tokens, depth, text }: Tokens.Heading) {
        const inner = this.parser.parseInline(tokens);
        // The title is drawn by the page itself, above the parchment.
        if (depth === 1) {
          title = plain(text);
          return "";
        }
        const base = slugify(plain(text)) || "section";
        const n = used.get(base) ?? 0;
        used.set(base, n + 1);
        const id = n === 0 ? base : `${base}-${n + 1}`;
        if (depth === 2 || depth === 3) toc.push({ id, text: plain(text), depth });
        return `<h${depth} id="${id}">${inner}</h${depth}>\n`;
      },
      blockquote({ tokens }: Tokens.Blockquote) {
        const body = this.parser.parse(tokens);
        const proposed = /^<p><strong>Proposed:<\/strong>/.test(body.trim());
        return `<blockquote${proposed ? ' class="proposed"' : ""}>${body}</blockquote>\n`;
      },
      link({ href, title: linkTitle, tokens }: Tokens.Link) {
        const inner = this.parser.parseInline(tokens);
        const external = /^https?:\/\//.test(href);
        const titleAttr = linkTitle ? ` title="${linkTitle}"` : "";
        const target = external ? ' target="_blank" rel="noreferrer"' : "";
        return `<a href="${href}"${titleAttr}${target}>${inner}</a>`;
      },
    },
  });

  const raw = marked.parse(markdown, { async: false }) as string;
  const html = iconise(raw)
    .replace(/<table>/g, '<div class="tableWrap"><table>')
    .replace(/<\/table>/g, "</table></div>");

  return { title, html, toc };
}

export function loadRules(): Rules {
  return renderRules(readFileSync(RULES_FILE, "utf8"));
}
