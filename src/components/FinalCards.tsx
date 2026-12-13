/* eslint-disable @next/next/no-img-element -- static export, no image optimiser */
import type { KeyboardEvent as KeyEvent, ReactNode } from "react";
import RichText from "./RichText";
import { ROMAN, fightUnits } from "@/cards/difficulty";
import { DIFFICULTY_NAME } from "@/cards/text";
import { armyText, type Faction } from "@/game/alliance";
import {
  GAUNTLET_LEVEL,
  HORDE_FIGHTS,
  allianceArmy,
  allianceFights,
  allianceFront,
  allianceWins,
  finalBattle,
  finalFights,
  gauntletWins,
  hardest,
  hordeFights,
  hordeStack,
  hordeUnlocked,
  stackCounts,
  vpGoal,
  warlordFront,
  warlordWins,
} from "@/game/coop";
import type { GameState } from "@/game/engine";
import { FINAL_NAME, drawWarlords, warlordFight, warlordText, type FinalKind, type WarlordFight } from "@/game/finals";
import { locationImage } from "@/lib/locations";

/**
 * Coop's final battles as cards: the one beside the Table, the Cards page's
 * Final battles tab and the rules' "?" panels. Each reads the game it is
 * drawn for; `previewGame` makes one for a card shown outside a game.
 */

const ART: Record<FinalKind, string> = {
  horde: "cards/azure-dragons-peak",
  alliance: "cards/citadel-of-kings",
  gauntlet: "cards/colossus",
  warlords: "cards/siege-camp",
};

const PREVIEW_FACTIONS: Faction[] = ["Castle", "Rampart", "Tower", "Inferno", "Necropolis", "Dungeon", "Stronghold"];

/** A 4-player Long game at Hard, before the goal: a final battle's card as
 * it starts. */
export function previewGame(kind: FinalKind): GameState {
  return {
    v: 1,
    settings: {
      mode: "coop",
      players: ["Player 1", "Player 2", "Player 3", "Player 4"],
      slots: 4,
      length: "long",
      rules: 1,
      difficulties: ["easy", "normal", "hard"],
      seed: "preview",
      final: kind,
      ...(kind === "alliance" && { alliance: PREVIEW_FACTIONS }),
      ...(kind === "warlords" && { warlords: drawWarlords("preview", PREVIEW_FACTIONS) }),
    },
    deck: [],
    discard: [],
    shuffles: 0,
    table: [],
    rules: [],
    ruleDeck: [],
    ruleDiscard: [],
    round: 1,
    turn: 0,
    first: 0,
    players: ["Player 1", "Player 2", "Player 3", "Player 4"].map((name) => ({ name, treasure: {}, picks: [] })),
    log: [],
    over: false,
    coop: { bought: { gold: 0, building: 0, valuable: 0 }, fights: 0 },
  };
}

/** The frame every final battle shares: header, art, ribbon, rows, footer. */
function FinalFrame({
  kind,
  open,
  type,
  footer,
  children,
}: {
  kind: FinalKind;
  open: boolean;
  type: string;
  footer: ReactNode;
  children: ReactNode;
}) {
  return (
    <article className={`gameCard adventureCard finalBattle${open ? "" : " locked"}`} aria-label={FINAL_NAME[kind]}>
      <div className="gameCardInner">
        <header className="gcHeader">
          <h4>{FINAL_NAME[kind]}</h4>
          <span className="acFamily">Final battle · Coop</span>
        </header>
        <div className="gcArt">
          <img src={locationImage(ART[kind])} alt="" loading="lazy" />
          <span className="gcType">{type}</span>
        </div>
        <div className="gcBody">
          <ol className="acTiers">{children}</ol>
          <p className="acTreasure">{footer}</p>
        </div>
      </div>
      <span className="gcGem" aria-hidden="true" />
    </article>
  );
}

/** A free fight's row. */
function FreeRow({ children, beaten }: { children: ReactNode; beaten?: boolean }) {
  return (
    <li className={beaten ? "allianceBeaten" : undefined}>
      <span className="acCost" aria-label={beaten ? "Beaten" : "Free"}>
        {beaten ? "✓" : "0"}
      </span>
      <span>{children}</span>
    </li>
  );
}

const locked = (game: GameState, rest: string) => `Unlocks at ${vpGoal(game)} victory points · ${rest}`;

/** The Neutral Horde, a stack of neutral units. `onFight`: pay one of its
 * prices and fight. */
export function HordeCard({ game, onFight }: { game: GameState; onFight?: (fight: number) => void }) {
  const open = hordeUnlocked(game);
  const fights = hordeFights(game);
  const stack = stackCounts(hordeStack(game))
    .map(([t, n]) => `${n} :${t}:`)
    .join(" ");
  return (
    <FinalFrame
      kind="horde"
      open={open}
      type={open ? `${hordeStack(game).length} units left` : "Locked"}
      footer={
        open ? (
          <RichText text={`Stack: ${stack}`} />
        ) : (
          locked(game, `${fights.length} fights of ${DIFFICULTY_NAME[hardest(game)]} ${fights.map((f) => ROMAN[f.level]).join(", ")}`)
        )
      }
    >
      {HORDE_FIGHTS.map((f, i) => (
        <li
          key={f.valuables}
          {...(onFight && {
            className: "acPick",
            role: "button",
            tabIndex: 0,
            "aria-label": `Pay ${f.valuables} ${f.valuables === 1 ? "valuable" : "valuables"} and fight ${f.units} units`,
            onClick: () => onFight(i),
            onKeyDown: (e: KeyEvent<HTMLLIElement>) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onFight(i);
              }
            },
          })}
        >
          <span className="acCost">
            <RichText text={`${f.valuables} :valuable:`} />
          </span>
          <span>Fight {f.units} units from the stack</span>
        </li>
      ))}
    </FinalFrame>
  );
}

/** The Faction Alliance: one free fight per player against the armies of
 * factions nobody plays, three standing at a time. */
export function AllianceCard({ game }: { game: GameState }) {
  const open = hordeUnlocked(game);
  const wins = allianceWins(game);
  const total = allianceFights(game);
  const army = armyText(allianceArmy(game));
  return (
    <FinalFrame
      kind="alliance"
      open={open}
      type={open ? `${wins.length} of ${total} won` : `${total} fights to win`}
      footer={open ? army : locked(game, army)}
    >
      {allianceFront(game).map((f) => (
        <FreeRow key={f}>Fight the {f} army</FreeRow>
      ))}
      {wins.length > 0 && <FreeRow beaten>Beaten: {wins.join(", ")}</FreeRow>}
    </FinalFrame>
  );
}

/** The level VII fight of the Titans' Gauntlet, in card text. */
export function gauntletFightText(game: GameState): string {
  const units = fightUnits(GAUNTLET_LEVEL, hardest(game))
    .map((t) => `:${t}:`)
    .join(" ");
  return `Fight ${ROMAN[GAUNTLET_LEVEL]} ${DIFFICULTY_NAME[hardest(game)]}: ${units}`;
}

/** The Titans' Gauntlet: one free level VII fight per player, at the
 * hardest difficulty chosen. */
export function GauntletCard({ game }: { game: GameState }) {
  const open = hordeUnlocked(game);
  const wins = gauntletWins(game);
  const total = finalFights(game);
  const rest = `${total} level ${ROMAN[GAUNTLET_LEVEL]} fights, free`;
  return (
    <FinalFrame
      kind="gauntlet"
      open={open}
      type={open ? `${wins} of ${total} won` : `${total} fights to win`}
      footer={open ? rest : locked(game, rest)}
    >
      <FreeRow>
        <RichText text={gauntletFightText(game)} />
      </FreeRow>
      <FreeRow beaten={wins > 0}>
        {wins > 0 ? `Won ${wins} of ${total}` : `Win ${total}, one per player`}
      </FreeRow>
    </FinalFrame>
  );
}

/** One of the Warlords' armies: its name and its units. */
export function WarlordArmy({ fight }: { fight: WarlordFight }) {
  return (
    <>
      <b className="warlordName">{fight.name}:</b> <RichText text={warlordText(fight)} />
    </>
  );
}

/** The Warlords' Muster: one free fight per player against armies from a
 * pool of 20, three standing at a time. */
export function WarlordsCard({ game }: { game: GameState }) {
  const open = hordeUnlocked(game);
  const wins = warlordWins(game).flatMap((id) => warlordFight(id)?.name ?? []);
  const total = finalFights(game);
  const rest = "Each about a level VII Hard fight, free";
  return (
    <FinalFrame
      kind="warlords"
      open={open}
      type={open ? `${wins.length} of ${total} won` : `${total} fights to win`}
      footer={open ? rest : locked(game, rest)}
    >
      {warlordFront(game).map((f) => (
        <FreeRow key={f.id}>
          <WarlordArmy fight={f} />
        </FreeRow>
      ))}
      {wins.length > 0 && <FreeRow beaten>Beaten: {wins.join(", ")}</FreeRow>}
    </FinalFrame>
  );
}

/** A game's final battle, or `kind`'s as it starts (`previewGame`). */
export function FinalBattleCard({ kind, game }: { kind?: FinalKind; game?: GameState }) {
  const g = game ?? previewGame(kind ?? "horde");
  switch (kind ?? finalBattle(g)) {
    case "horde":
      return <HordeCard game={g} />;
    case "alliance":
      return <AllianceCard game={g} />;
    case "gauntlet":
      return <GauntletCard game={g} />;
    case "warlords":
      return <WarlordsCard game={g} />;
  }
}
