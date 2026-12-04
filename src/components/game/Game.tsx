"use client";

import { useEffect, useState } from "react";
import PlayTable from "./PlayTable";
import Setup from "./Setup";
import { SAVE_KEY, newGame, parseSave, type GameState, type Settings } from "@/game/engine";

/** How many steps back Undo can go. */
const UNDO_DEPTH = 30;

/**
 * The game screen: setup until a game starts, then the Table. The game is
 * saved in this browser after every move, so a reload or a closed tab picks
 * up where it left off.
 */
export default function Game() {
  const [game, setGame] = useState<GameState | null>(null);
  const [history, setHistory] = useState<GameState[]>([]);
  // A saved game to continue, read once the page is in the browser.
  const [saved, setSaved] = useState<GameState | null>(null);

  useEffect(() => {
    // localStorage only exists in the browser, so the save is read after the first render.
    setSaved(parseSave(window.localStorage.getItem(SAVE_KEY)));
  }, []);

  useEffect(() => {
    if (game) window.localStorage.setItem(SAVE_KEY, JSON.stringify(game));
  }, [game]);

  const play = (next: GameState) => {
    if (game) setHistory((h) => [...h.slice(-(UNDO_DEPTH - 1)), game]);
    setGame(next);
  };

  if (!game) {
    return (
      <Setup
        saved={saved}
        onContinue={() => {
          setHistory([]);
          setGame(saved);
        }}
        onStart={(settings: Settings) => {
          setHistory([]);
          setGame(newGame(settings));
        }}
      />
    );
  }

  return (
    <PlayTable
      game={game}
      onPlay={(next) => play(next)}
      onEdit={(next) => setGame(next)}
      canUndo={history.length > 0}
      onUndo={() => {
        setGame(history[history.length - 1]);
        setHistory((h) => h.slice(0, -1));
      }}
      onLeave={() => {
        setSaved(game);
        setGame(null);
      }}
    />
  );
}
