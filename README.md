# GRAIL — Great Race for Adventure, Influence & Loot

A fast adventure mode for 2–8 players of **Heroes of Might & Magic III: The
Board Game**. Everybody brings a faction, a hero and a Might & Magic deck as
usual. Instead of a map, a phone or tablet in the middle of the table runs a
digital adventure deck: one face-up card per player, and on your turn you take
one, resolve it, and a new one is flipped into its place.

**App:** <https://wololoeren.github.io/Great-Race-for-Adventure-Influence-Loot-GRAIL-/>
*(in development)*

Fan-made, not affiliated with Ubisoft or Archon Studio.

## The idea

- **The Table.** One face-up card per player. On your turn, take one and
  resolve it.
- **Treasure.** Every card left behind gains treasure (1 gold, or what the
  card says: a building material, a valuable, a spell, an artifact …), so a
  card nobody wants gets better until somebody does.
- **Challenges.** Pay a price, discard cards, pass a strength test with 2 or 3
  of your units plus dice, or fight a real battle. Most cards have three tiers
  of difficulty and reward.
- **Meta-rule augmentations (MRAs).** Rule cards bend the game each round:
  add or remove cards from the Table, double a treasure or a tier, move
  strength costs. Choose 1 to 4 in play at once, drawn anew every round.
- **Modes.** *Clash* (PvP) ends with a tournament of one-on-one battles,
  each won battle worth victory points; the most points wins. Optional steal
  cards let Clash players take resources from each other. *Coop* gathers victory points as a party to unlock a final battle
  against the neutrals. Some cards belong to one mode only.

The full design, rules draft and roadmap are in [docs/PLAN.md](docs/PLAN.md).

## Development

```bash
npm install
npm run dev     # http://localhost:3000
npm test        # vitest; a red test blocks the deploy
npm run build   # static export to out/
```

Pushing to `main` builds and deploys to GitHub Pages
(`.github/workflows/deploy.yml`). In the repository settings, set
**Pages → Source** to **GitHub Actions** once.

`src/data/factions.json` and `heroes.json` are shared with the
[Multiplayer Drafter](https://github.com/Wololoeren/Homm3BG_Multiplayer_Drafter)
and rebuilt by hand with `npm run data`.

## Credits

- Location art and card frames: the
  [Homm3BG rulebook rewrite](https://github.com/Heegu-sama/Homm3BG),
  CC BY-NC-SA 4.0.
- Card pictures (`public/locations/cards`, built by `scripts/make-card-art.py`):
  the rulebook rewrite's art plus the unit, hero, ability, artifact and spell
  art of the [HoMM3 card creator](https://github.com/Wololoeren/homm3_card_creator),
  and one picture from the
  [Fan-Made Mission Book](https://github.com/qwrtln/Homm3BG-mission-book), CC BY-NC-SA 4.0.
- Faction and hero data: the
  [community card database](https://github.com/Mirzipan/Homm3_BG_Database)
  ([en.homm3bg.wiki](https://en.homm3bg.wiki/)).
- Liberation Serif font: SIL Open Font License (`public/fonts`).
- Adventure Mode itself comes from Archon Studio's Battlefield expansion; GRAIL
  is a fan variant of it.

## Other community projects

- [Card Creator](https://wololoeren.github.io/homm3_card_creator/), used to
  design GRAIL's adventure cards
- [Multiplayer Drafter](https://wololoeren.github.io/Homm3BG_Multiplayer_Drafter/)
- [Random Scenario Generator](https://wololoeren.github.io/homm3_Random_Scenario_Generator/)
- [Rulebook Rewrite Project](https://github.com/Heegu-sama/Homm3BG)
- [Fan-Made Mission Book](https://github.com/qwrtln/Homm3BG-mission-book)
