import type { Metadata } from "next";
import Game from "@/components/game/Game";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";

export const metadata: Metadata = {
  title: "Play — GRAIL",
  description: "Run a GRAIL adventure: the Table, the treasure and every player's picks.",
};

export default function PlayPage() {
  return (
    <main className="app">
      <SiteHeader current="play" />
      <Game />
      <SiteFooter />
    </main>
  );
}
