import type { Metadata } from "next";
import AugmentationCard from "@/components/AugmentationCard";
import CardGallery from "@/components/CardGallery";
import { AUGMENTATIONS } from "@/cards/augmentations";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";

export const metadata: Metadata = {
  title: "Cards — GRAIL",
  description: "Every card in the GRAIL adventure deck, with its costs, rewards and treasure.",
};

/** The whole adventure deck, filterable by what a card gives and what it costs. */
export default function CardsPage() {
  return (
    <main className="app">
      <SiteHeader current="cards" />
      <div className="rulesTitle">
        <p className="eyebrow">The adventure deck</p>
        <h1>Cards</h1>
      </div>
      <CardGallery />
      <section className="ruleGallery">
        <h2 className="sectionTitle">
          <span>Meta-rule augmentations</span>
        </h2>
        <p className="boardCaption">
          Shuffled into the deck. A flipped rule takes no slot on the Table and stays in play until the
          next one replaces it.
        </p>
        <div className="galleryGrid">
          {AUGMENTATIONS.map((a) => (
            <AugmentationCard key={a.id} rule={a} />
          ))}
        </div>
      </section>
      <SiteFooter />
    </main>
  );
}
