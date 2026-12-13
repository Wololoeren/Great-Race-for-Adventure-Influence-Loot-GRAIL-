import type { Metadata } from "next";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";
import RulesCards from "@/components/RulesCards";
import { loadRules, type TocEntry } from "@/lib/rules";

export const metadata: Metadata = {
  title: "Rules — GRAIL",
  description: "How to play GRAIL, the fast adventure mode for Heroes of Might & Magic III: The Board Game.",
};

function Toc({ toc }: { toc: TocEntry[] }) {
  return (
    <ol>
      {toc.map((entry) => (
        <li key={entry.id} className={entry.depth === 3 ? "sub" : undefined}>
          <a href={`#${entry.id}`}>{entry.text}</a>
        </li>
      ))}
    </ol>
  );
}

/**
 * The rulebook, rendered from docs/RULES.md at build time (see lib/rules).
 *
 * Contents sit in a sticky column beside the page on a wide screen, and fold
 * into a "Contents" drawer above it on a phone.
 */
export default function RulesPage() {
  const rules = loadRules();

  return (
    <main className="app">
      <SiteHeader current="rules" />

      <div className="rulesTitle">
        <p className="eyebrow">How to play</p>
        <h1>{rules.title}</h1>
      </div>

      <details className="rulesTocMobile">
        <summary>Contents</summary>
        <Toc toc={rules.toc} />
      </details>

      <div className="rulesLayout">
        <nav className="rulesToc" aria-label="Contents">
          <p className="label">Contents</p>
          <Toc toc={rules.toc} />
        </nav>
        <article className="rulebook" dangerouslySetInnerHTML={{ __html: rules.html }} />
      </div>
      <RulesCards />

      <SiteFooter />
    </main>
  );
}
