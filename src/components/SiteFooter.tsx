/** The rest of the family, for somebody who found this one first. */
const PROJECTS = [
  { label: "Card Creator", href: "https://wololoeren.github.io/homm3_card_creator/" },
  { label: "Multiplayer Drafter", href: "https://wololoeren.github.io/Homm3BG_Multiplayer_Drafter/" },
  { label: "Random Scenario Generator", href: "https://wololoeren.github.io/homm3_Random_Scenario_Generator/" },
  // The trailing dot is part of the repository name, not a typo.
  { label: "Scenario Editor", href: "https://wololoeren.github.io/homm3BG_scenario_editor./" },
] as const;

export default function SiteFooter() {
  return (
    <footer className="siteFooter">
      <span>More tools:</span>
      {PROJECTS.map(({ label, href }) => (
        <a key={href} href={href} target="_blank" rel="noreferrer">
          {label}
        </a>
      ))}
      <a
        href="https://github.com/Wololoeren/Great-Race-for-Adventure-Influence-Loot-GRAIL-/blob/main/docs/PLAN.md"
        target="_blank"
        rel="noreferrer"
      >
        Design notes
      </a>
      <span className="credit">
        Fan-made, not affiliated with Ubisoft or Archon Studio. Location art from the{" "}
        <a href="https://github.com/Heegu-sama/Homm3BG" target="_blank" rel="noreferrer">
          Homm3BG rulebook project
        </a>{" "}
        (CC BY-NC-SA 4.0).
      </span>
    </footer>
  );
}
