/* eslint-disable @next/next/no-img-element -- static export, no image optimiser */
import RichText, { Glyph } from "./RichText";
import { locationImage } from "@/lib/locations";
import { augmentationKind, type Augmentation } from "@/cards/augmentations";

/**
 * A meta-rule augmentation card: the same frame as an adventure card, in
 * blue and violet, with the rule's mark over its picture and the rule as its
 * text. It never takes a slot on the Table.
 */
export default function AugmentationCard({ rule }: { rule: Augmentation }) {
  return (
    <article className="gameCard adventureCard ruleCard" aria-label={`Rule: ${rule.name}`}>
      <div className="gameCardInner">
        <header className="gcHeader">
          <h4>{rule.name}</h4>
          <span className="acFamily">Meta-rule · {augmentationKind(rule)}</span>
        </header>
        <div className="gcArt">
          <img src={locationImage(rule.art)} alt="" loading="lazy" />
          <span className="ruleBadge">
            {rule.badge}
            {rule.glyph && <Glyph name={rule.glyph} />}
          </span>
          <span className="gcType">Rule in play</span>
        </div>
        <div className="gcBody">
          <p className="ruleText">
            <RichText text={rule.text} />
          </p>
          <p className="acTreasure">Until the next rule is flipped</p>
        </div>
      </div>
      <span className="gcGem" aria-hidden="true" />
    </article>
  );
}
