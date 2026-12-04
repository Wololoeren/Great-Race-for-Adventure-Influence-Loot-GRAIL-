import Link from "next/link";
import Crest from "@/components/Crest";
import AdventureCard from "@/components/AdventureCard";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";
import { card } from "@/cards/catalogue";
import { OFFICIAL_FACTIONS } from "@/lib/catalogue";

/** A sample Table, to show the idea: face-up cards from the real deck, with
 * the treasure each has gathered. */
const SAMPLE_TABLE: { id: string; waited: number; tilt: number }[] = [
  { id: "tree-of-knowledge", waited: 2, tilt: -4 },
  { id: "cyclops-stockpile", waited: 0, tilt: -1.5 },
  { id: "windmill", waited: 1, tilt: 1.5 },
  { id: "derelict-ship", waited: 1, tilt: 4 },
];

const TURN = [
  ["I", "Pick", "Take one face-up card from the Table, and any treasure piled on it."],
  ["II", "Resolve", "Pay the price, pass the strength test or fight for the reward. Most cards have three tiers."],
  ["III", "Grow", "Every card left behind gains its treasure, so nothing stays ignored for long."],
  ["IV", "Refill", "A new card is flipped into the gap. Some carry rules that bend the round."],
] as const;

const MODES = [
  {
    id: "clash",
    title: "Clash",
    tag: "Every hero for themselves",
    endings: ["A tournament of final battles", "The most victory points wins"],
    icon: (
      <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <rect x="10.7" y="2" width="2.6" height="20" rx="0.7" transform="rotate(45 12 12)" />
        <rect x="10.7" y="2" width="2.6" height="20" rx="0.7" transform="rotate(-45 12 12)" />
      </svg>
    ),
  },
  {
    id: "coop",
    title: "Coop",
    tag: "The table against the neutrals",
    endings: ["A shared victory point goal", "A final battle against the neutral army"],
    icon: (
      <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M12 2l8 3v7.2C20 17.4 16.4 20.8 12 22.5 7.6 20.8 4 17.4 4 12.2V5z" />
      </svg>
    ),
  },
];

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="sectionTitle">
      <span>{children}</span>
    </h2>
  );
}

export default function Page() {
  return (
    <main className="app">
      <SiteHeader current="home" />
      <section className="hero">
        <div className="heroArt" aria-hidden="true" />
        <div className="heroContent">
          <p className="eyebrow">Heroes of Might &amp; Magic III · The Board Game</p>
          <h1 className="logo">Grail</h1>
          <p className="ribbon">
            <span>Great Race for Adventure, Influence &amp; Loot</span>
          </p>
          <p className="heroText">
            A fast adventure mode for 2–8 heroes. No map: a phone or tablet in the middle of the
            table deals the adventure, one card at a time.
          </p>
          <div className="heroActions">
            <Link className="btnEpic" href="/play/">
              Start a game
              <small>2–8 heroes</small>
            </Link>
            <Link className="btnGhost" href="/rules/">
              Read the rules
            </Link>
          </div>
        </div>
      </section>

      <section>
        <SectionTitle>The Table</SectionTitle>
        <div className="board">
          <div className="hud">
            <span className="hudChip">
              <span className="hudMedal">III</span> Day 3 · Week 1
            </span>
            <span className="hudChip turn">
              <Crest factionId="rampart" /> Player 2 to pick
              <span className="hudArrow" aria-label="Clockwise">
                ↻
              </span>
            </span>
          </div>
          <div className="tableRow">
            {SAMPLE_TABLE.map(({ id, waited, tilt }) => (
              <AdventureCard key={id} card={card(id)!} pile={waited} tilt={tilt} />
            ))}
          </div>
          <p className="boardCaption">
            Cards nobody takes gather treasure while they wait, shown on the coin.
          </p>
        </div>
      </section>

      <section>
        <SectionTitle>A turn</SectionTitle>
        <ol className="turnSteps">
          {TURN.map(([numeral, title, text]) => (
            <li key={title} className="panel">
              <span className="medal">{numeral}</span>
              <h3>{title}</h3>
              <p>{text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section>
        <SectionTitle>Choose your war</SectionTitle>
        <div className="modes">
          {MODES.map((m) => (
            <article key={m.id} className={`modeTile ${m.id}`}>
              <span className="modeIcon">{m.icon}</span>
              <h3>{m.title}</h3>
              <p className="modeTag">{m.tag}</p>
              <ul>
                {m.endings.map((e) => (
                  <li key={e}>{e}</li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </section>

      <section>
        <SectionTitle>Every town, one Grail</SectionTitle>
        <ul className="crestRow">
          {OFFICIAL_FACTIONS.map((f) => (
            <li key={f.id} style={{ color: f.color }}>
              <span className="crestMedal">
                <Crest factionId={f.id} />
              </span>
              <span className="crestName">{f.name}</span>
            </li>
          ))}
        </ul>
      </section>

      <SiteFooter />
    </main>
  );
}
