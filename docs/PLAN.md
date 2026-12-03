# GRAIL — Great Race for Adventure, Influence & Loot

*Name chosen: **GRAIL**. A fast adventure mode for 2–6 players
in Heroes of Might & Magic III: The Board Game. A phone or tablet in the
middle of the table runs the adventure deck. Fan-made, not affiliated with
Ubisoft or Archon Studio.*

Status: **draft for review**. Decisions marked **[ASSUMED]** are my
defaults where you haven't answered yet. Change any of them.

---

## 1. Name

| Acronym | Expansion | Why it fits |
|---|---|---|
| HASTE | **H**eroes' **A**dventure **S**print **T**hrough **E**rathia | Haste is a HoMM3 spell, and the rulebook repo has its icon (`assets/spells/haste.png`), so the logo is ready-made. It says "fast", and Erathia is the HoMM3 setting. |
| RAID | **R**apid **A**dventures **I**n Antagarich (the HoMM3 continent) | Short and punchy, and it suits the Clash mode. |
| FLAG | **F**ast **L**oot & **A**dventure **G**ame | Flagging mines and dwellings is iconic HoMM3. |
| **GRAIL** ✅ | **G**reat **R**ace for **A**dventure, **I**nfluence & **L**oot | The Grail is the HoMM3 goal, and a "race" suits the victory-point variant. Logo art is ready: `Homm3BG/assets/map-locations/grail.jpg`. |
| DASH | **D**eck-driven **A**dventures for **S**peedy **H**eroes | Plain and clear. |

Suggested repo name: `Homm3BG_Grail` (GitHub Pages: `wololoeren.github.io/Homm3BG_Grail`).

---

## 2. Research findings

### 2.1 Official Adventure Mode (Battlefield expansion)
Source: `Homm3BG/sections/battlefield.tex` (the rulebook rewrite) and the
community wiki at <https://en.homm3bg.wiki/adventure/>.

- **2 players only.** No map. A 50-card Adventure deck (22 different cards,
  some with several copies) replaces exploration. The game ends with **one
  final 1v1 combat** on the Battlefield board.
- **Length:** 9, 13 or 16 rounds (short, medium, large). Round types follow
  the round tracker: *Resource* rounds give income. In *Astrologers* rounds
  each player raises one income track instead of drawing an Astrologer card.
- **Each round:** the starting player draws 3 cards and keeps 1. The other
  player keeps 1 of the remaining 2. Each player resolves **one** card per
  round and keeps at most 1 card between rounds.
- **Setup:** Town board with 10 gold income and nothing built. Starting
  resources are 15 gold, 3 building materials and 1 valuable. Hero level I,
  no units. You recruit through the town as usual.
- **Two card types:**
  - **Event:** follow the printed effect, for example Tree of Knowledge:
    pay 10 gold or 3 valuables to gain 2 experience.
  - **Combat:** declare one of **3 Combat Power levels**. Pick **2 units**,
    roll 1 Attack die each, and add up the Attack values plus the dice. If
    you reach the level, you get the Battle Reward plus the Basic Reward.
    If not, you get only the Basic Reward and one of the units that fought
    is **stunned** (paralysis token: its Attack counts as 0 next time). The
    tiers you described match this structure exactly.
- **Your deck during the adventure:** set aside. Cards you gain that are
  only useful in combat go into the deck for the final battle. Resource,
  movement and discount cards are set aside and used once. The movement
  (boots) symbol lets you redraw Adventure cards.
- **Resolved cards** go into *your own* pile, which matters for scaling
  cards: Obelisk gets stronger with each Obelisk you resolved before.

### 2.2 The 22 official cards (paraphrased from the wiki)
**Events (17):** Campfire, Corpse, Learning Stone, Magic Spring, Obelisk
(4 stages), Pandora's Box, Scholar, Shrine of Magic Gesture, Spell Scroll,
Temple, Trading Post, Treasure Chest, Tree of Knowledge, Warrior's Tomb,
Water Wheel, Windmill, Witch Hut.
**Combat (5):** Crypt (4/5/7), Cyclops Stockpile (6/8/10), Dragon Utopia
(6/10/12), Dwarven Treasury (6/8/11), Imp Cache (5/7/9).

Copy counts are not on the wiki. They need to be counted from the physical
deck (see the todo list).

### 2.3 What your GRAIL idea changes

| | Official Adventure | GRAIL |
|---|---|---|
| Players | 2 | 2–6 |
| Card flow | draw 3, keep 1, hand of 1 | **open table row** of N face-up cards (N = player count) |
| Choice | from a private draw | everyone sees everything, so you can deny cards to others |
| Neglected cards | discarded | **gain treasure** (+1 gold, or the card's own accumulator) until someone takes them |
| Deck | physical, 50 cards | **digital**, with copies scaled to the player count |
| Rules that change the game | none | **MRA** (meta-rule augmentation) cards |
| Challenges | Event, or Combat (2 units + dice) | Pay, Discard, Strength test (2–3 units + dice), **real Fight**, Event |
| Ending | 1v1 final combat | **mode-dependent**, see §3.6 |

The accumulating treasure is a known, well-tested mechanism (Puerto Rico's
role bonus, Small World's race coins). It fixes the biggest problem of an
open market: a bad card that nobody takes. Every turn it sits there it gets
better, until someone takes it.

### 2.4 Assets and tools you already have
- **`Homm3_card_creator`** (`Homm3_hero_creator` folder) already has an
  **Adventure card editor** (Event/Combat frames, `:icon:` text syntax,
  JSON save as `{ herocreator: "0.1", adventure: {...} }`, PNG and PDF
  export). Its model holds **only free text** (`name, type, typeLabel,
  portrait, effect`): no structured tiers, costs or MRAs. Today there are
  2 portraits (Tree of Knowledge, Cyclops Stockpile).
- **`Homm3BG` rulebook repo** has location art for most official adventure
  locations in `assets/map-locations/` (obelisk, magic_spring, learning_stone,
  dragon_utopia, cyclops_stockpile, pandoras_box, scholar,
  shrine_of_magic_gesture, spell_scroll, …), the card frames
  `adventure_event.png` / `adventure_combat.png`, the icon glyphs, and
  `ai_rules.tex`, the solo/coop AI rules we need for the Coop final battle.
  The licence is **CC BY-NC-SA 4.0**: fine for a free fan app, as long as
  it carries attribution and the same licence for derived assets.
- **`Homm3BG_Multiplayer_Drafter`** is the template for the app: Next.js
  static export, vitest, a GitHub Pages workflow (tests gate the deploy),
  seeded RNG (`rng.ts`), session save/resume, share codes, i18n, the same
  parchment look, faction crests and `heroes.json` / `factions.json`.
  Setup (players → faction → hero) can **reuse the drafter's data and maybe
  its draft flow**.

---

## 3. Rules draft (v0)

### 3.1 Setup
1. Choose a **mode**: Clash (PvP) or Coop, and a **length**: Short,
   Medium or Long (number of rounds).
2. 2–6 players each choose a faction and hero. Optionally the drafter
   picks them, or a random pick. Each player builds the normal Might &
   Magic starting deck and sets it aside for the end.
3. Town board, income and starting resources as in official Adventure Mode
   (tunable).
4. The app builds the deck: it filters by mode and player count, adds
   copies, and shuffles with a seed.
5. The app deals **N face-up cards** (N = number of players) as the
   **Table**.

### 3.2 A turn
1. The **active player picks one card** from the Table.
2. They take any **treasure accumulated on it** (the app says "take 3 gold
   + 1 valuable from the bank").
3. They **resolve** it. The app guides them through the card type (§3.3)
   and asks for the outcome (tier reached, success or fail, option chosen).
4. **[ASSUMED]** Every **other card on the Table gains its accumulator**:
   +1 gold by default, or the card's own (1 building material, 1 valuable,
   a spell card, an artifact card, 1 experience …).
5. The app **flips a replacement card** into the empty slot. If the new card
   has an on-reveal MRA, it triggers now.
6. Play passes in the current **direction** (MRAs can reverse it).

**Round** = every player has had one turn. After a round: town actions and
level-ups, and every *k* rounds a **Resource round** (income) or an
**Astrologer week** (a "Week of the X" card that stays in effect for a
week, as in HoMM3). The app shows a round/week tracker.

### 3.3 Card types (the `challenge`)
| Type | How it resolves | Example |
|---|---|---|
| **Event** | Immediate effect, sometimes a choice | Water Wheel: gain 3 gold |
| **Pay** | Pay a cost (one of several options) and gain a reward. Can be tiered. | Tree of Knowledge: 10 gold → 2 exp, or 3 valuables → 2 exp |
| **Discard** | Remove or discard a card of a given type from your deck and gain a reward | Witch Hut-style: remove a Negative Morale card → gain an Ability |
| **Strength test** | Choose a tier, pick **2 or 3** units (the card says), add Attack + Attack dice, then succeed or fail. Fail = basic reward + stun. | "Bandit camp: 4 / 6 / 8 → 1 / 2 / 3 exp" |
| **Fight** | A real combat on the Combat board against a neutral stack (bronze, silver, gold or azure tier). The app shows the enemy and you report win or lose. | Creature-bank-style guard |
| **MRA** | Changes the table or the rules (§3.4). Can be its own card or ride on any card. | "Market Day" |

Every card can have **1–3 tiers**: a higher threshold or price gives a
bigger reward.

### 3.4 MRA catalogue (v0)
The app executes each MRA, so each one has to be an **enumerated operation**
the engine understands, not free text:

| Op | Effect |
|---|---|
| `table.add(n)` | Flip n extra cards onto the Table this round (the row grows). |
| `table.remove(sel)` | Discard a chosen or random card from the Table (its treasure goes back to the bank). |
| `table.refresh` | Discard all cards without treasure and refill. |
| `table.lock(slot, rounds)` | A card can't be taken (a guarded location). |
| `turn.reverse` | Reverse the play direction. |
| `turn.skip` / `turn.extra` | The next player loses a turn / the active player takes another card. |
| `accumulate.boost(filter, x, duration)` | For example, all combat cards gain double treasure this week. |
| `reward.boost(filter, +n, duration)` | For example, +1 experience on all strength tests this week. |
| `deck.inject(cardId)` / `deck.search(n)` | Shuffle a special card into the deck (Grail, Dragon), or look at the top n. |
| `week.set(effectId)` | Week of the X: a lasting effect until the next week. |
| `coop.threat(+n)` | Coop only: the neutral final army grows. |
| `clash.target` | Clash only: the card affects another player (ambush, steal …). |

Durations: `instant | untilEndOfRound | untilEndOfWeek | permanent`.

### 3.5 Mode-exclusive cards
Every card has `modes: ["clash", "coop"]`, and the app filters by it.
- **Clash-only:** ambush or steal cards, a "rival hero" fight, contested
  locations (two players bid), VP race cards (Grail fragments, Obelisks).
- **Coop-only:** threat-clock cards (the neutral army grows), shared rewards
  ("the whole party gains …"), "hold the line" cards that must be handled
  within X turns or the threat goes up.

### 3.6 Endgames (your four variants)
| Mode | Endgame | What the app does |
|---|---|---|
| Clash | **Bracket of final battles** | Seeds the bracket (by VP or random), handles byes for 3, 5 or 6 players, records winners, shows the champion. Battles on the Battlefield or Combat board. |
| Clash | **Victory points** | Live VP tally: levels, artifacts, buildings, fights won, Obelisks. Highest wins and no battle is needed: the fastest game. |
| Coop | **Victory points** | A shared score against a target that scales with player count and length. |
| Coop | **Final battle vs AI/neutral** | Builds the boss army from the threat track and runs `ai_rules.tex`. Option: an AI hero. |

---

## 4. Card data model (draft)

One structured definition per card. The app runs it, and the card face is
rendered from the same data (or a PNG of it).

```ts
type Mode = "clash" | "coop";
type Resource = "gold" | "building" | "valuable";
type Gain =
  | { kind: "resource"; res: Resource; n: number }
  | { kind: "exp"; n: number }
  | { kind: "draw"; deck: "spell" | "artifact" | "ability" | "morale+" | "morale-"; search?: number }
  | { kind: "roll"; dice: "resource" | "treasure"; n: number; keep: number }
  | { kind: "vp"; n: number }
  | { kind: "text"; text: string };          // escape hatch, done by hand

interface Tier { threshold?: number; cost?: Gain[]; reward: Gain[] }

interface GrailCard {
  id: string;                     // "tree_of_knowledge"
  name: string;
  art: string;                    // "map-locations/obelisk.jpg"
  source: "official" | "grail";
  modes: Mode[];
  copies: Partial<Record<2|3|4|5|6, number>>;  // copies by player count
  challenge:
    | { type: "event"; options: Gain[][] }
    | { type: "pay"; options: Tier[] }
    | { type: "discard"; what: string; tiers: Tier[] }
    | { type: "strength"; units: 2 | 3; dice: number; tiers: Tier[]; basic: Gain[]; failStun: boolean }
    | { type: "fight"; neutral: "bronze" | "silver" | "golden" | "azure"; tiers: Tier[]; basic: Gain[] };
  accumulate: Gain;               // default { kind: "resource", res: "gold", n: 1 }
  mra?: { on: "reveal" | "resolve"; op: string; args?: object; duration?: string }[];
  effectText: string;             // ":pay: 10 :gold: …" (the card creator's syntax)
  vp?: number;                    // for VP modes
}
```

**Link to the card creator [ASSUMED]:** the card creator stays the
**design tool**. We give its `AdventureCard` model an optional `grail`
block holding the structured fields above, so one `.adventure.json` file
describes both the face and the rules. GRAIL imports those files (a build
script reads a `cards/` folder) and shows the PNG exported from the card
creator, or renders the card itself with the same `:icon:` text component.
Recreating an official card means a portrait plus the text in the card
creator, then filling in the `grail` block.

---

## 5. App architecture
- **Stack:** Next.js 15 static export + React 19 + TypeScript + vitest,
  copied from `Homm3BG_Multiplayer_Drafter` (chrome, parchment theme,
  crests, deploy workflow with a test gate, `.nojekyll`, `NEXT_BASE_PATH`).
- **Devices [ASSUMED]:** **one shared device** first (tablet in landscape,
  phone in portrait). Players' own phones can join later through the
  drafter's live transport.
- **Engine** (`src/engine/`): a pure, serializable state machine,
  `reduce(state, action) → state`, with a seeded RNG.
  - State: deck, table slots (card and accumulated treasure), discard,
    players (faction, hero, resolved pile, VP, stunned units if tracked),
    turn index, direction, round/week, active effects, threat, log, seed.
  - Actions: `pick`, `resolveOutcome`, `endTurn`, `applyMra`,
    `advanceRound`, `undo`.
  - Every action is logged, which gives **undo** and **resume** for free
    (localStorage, plus a share code like the drafter's).
- **What the app tracks vs the table:** the app owns the deck, the Table,
  treasure, turn order, MRAs, rounds, VP and the bracket. Players keep their
  own resources, cards, units and town on their physical boards (the app
  only tells them what to take). This keeps the app fast and the board
  game in charge.
- **Screens:** Setup (mode, length, players, factions/heroes) → Table
  (card row, treasure on each card, whose turn, direction arrow, active
  effects, round/week tracker) → Resolve sheet (tier picker, dice roller,
  success/fail, choice) → Round/week interstitial (income, Astrologer week)
  → Endgame (bracket, VP tally, or boss army) → Log/Undo drawer.
- **Visual style:** HoMM3 colours (gold trim, castle crimson, night blue,
  plus the marble and leather of the printed Adventure cards) laid out like a
  digital card game on a tavern table: chunky gold rims, type gems, glowing
  treasure coins, and cards that lift on hover. The kit lives in
  `src/app/globals.css` (panels, ribbons, medals, coins, the board) and
  `src/components/GameCard.tsx`; game screens reuse it. Titles use Cinzel
  from Google Fonts, with Liberation Serif as the offline fallback.
- **Extras:** Attack, resource and treasure dice rollers (optional, for
  people without dice), wake lock so the screen stays on, works offline
  (PWA), large touch targets, i18n later.

---

## 6. Todo list

### Phase 0: Design (now)
- [x] **You:** pick a name (GRAIL); create the GitHub repo.
- [ ] **You:** answer the open questions in §7.
- [ ] **You:** count the copies of each of the 22 official cards in the
      physical deck (or photograph the deck), and choose which to keep.
- [ ] Finalize rules v1 (`docs/RULES.md`) from §3.
- [ ] Freeze the card schema (§4) and the MRA op list.

### Phase 1: Scaffold ✅
- [x] Bootstrap the repo from the Drafter: Next/TS/vitest/eslint, Pages
      workflow, footer and attribution (CC BY-NC-SA).
- [x] Bring in `factions.json` / `heroes.json` and the crests (shared with
      the Drafter).
- [x] Bring in the location art, adventure frames and icons from `Homm3BG`
      assets (copied into `public/`).
- [x] HoMM3-themed landing page and the reusable card kit.

### Phase 1b: Rules in the app ✅
- [x] `docs/RULES.md` is the one source: readable on GitHub, and built into
      the app at `/rules` (static, works offline), in the same look.
- [x] Rules page: table of contents, sections for setup, a turn, each card
      type, MRAs, round/week, and each endgame (Clash/Coop), with the
      card icons inline (`:gold:` etc.). Undecided rules are marked
      "Proposed".
- [x] Glossary: every icon and every MRA effect, one line each.
- [x] A "Rules" link in the header and on the landing page.
- [ ] Update the "Proposed" notes as the §7 questions are answered.
- [ ] Later, in game (Phase 4): a "?" on the Table and in the resolve sheet
      that opens the matching rules section in a drawer, without leaving
      the game.

### Phase 2: Card data
- [ ] `src/data/cards/*.json` + a schema validator + a test that every
      card is valid, every MRA op is known, and the art exists.
- [ ] Transcribe the official cards you keep (structured).
- [ ] Deck builder: filter by mode and player count, add copies, seeded
      shuffle (tests: deck size is enough for players × rounds).

### Phase 3: Engine
- [ ] State and reducer: setup, deal the Table, pick, take treasure,
      resolve, accumulate, refill, next player (tests per step).
- [ ] Rounds and weeks: income prompts, Astrologer weeks.
- [ ] MRA executor for every op in §3.4, with durations (tests per op).
- [ ] Undo, save and resume (localStorage + share code).
- [ ] Endgames: bracket generator (byes for odd counts), VP scoring, Coop
      threat → boss army.

### Phase 4: UI
- [ ] Setup screen (mode, length, players 2–6, faction and hero pick, or
      the drafter's code).
- [ ] Table view (responsive: phone portrait, tablet landscape), card
      zoom, treasure badges, direction and turn indicator.
- [ ] Resolve sheet for each challenge type, plus dice rollers.
- [ ] Round/week interstitials, log drawer, undo.
- [ ] Endgame screens (bracket, VP, boss).
- [ ] PWA offline + wake lock.

### Phase 5: Card creator integration (in `Homm3_card_creator`)
- [ ] Add the optional `grail` block to `AdventureCard` + a form section
      for it (tiers, costs, accumulator, MRA, modes, copies).
- [ ] Add portraits for every location we use (from `map-locations/`).
- [ ] Recreate the official cards we keep; batch-export PNG + JSON.
- [ ] GRAIL import script: card-creator JSON → `src/data/cards`.

### Phase 6: New content and balance
- [ ] Design ~30–40 new cards: Pay, Discard, Strength (2- and 3-unit),
      Fight, MRA, Week effects.
- [ ] Clash-only and Coop-only cards (§3.5).
- [ ] A simulation script (engine without UI) to check deck size, average
      rewards per tier and game length per player count.
- [ ] Playtest 2p, 4p and 6p; tune thresholds, accumulators and length.

### Phase 7: Release
- [ ] README (rules summary, how to play, attribution), screenshots.
- [ ] Link it from the card creator, Drafter and Scenario Generator footers.

---

## 7. Open questions
1. **Treasure:** do *all* cards left on the Table grow every turn **[ASSUMED]**,
   only once per round, or only the cards next to the taken one?
2. **Card faces:** should the app render faces from structured data, or
   show PNGs exported from the card creator? (I assumed: the card creator
   holds both, and the app shows the PNG.)
3. **Devices:** one shared device only **[ASSUMED]**, or also players'
   own phones?
4. **Table size:** always N cards (N = players), or N + 1 so the last
   player still has a choice?
5. **Pace:** do town actions and level-ups happen during your own turn
   (official) or all at once at the end of the round (faster)?
6. **Fights:** are they full Combat-board battles against neutral units
   (slow), or a quicker "auto-resolve" variant?
7. **Starting army:** start with no units (official), or with the faction's
   bronze units so Strength tests work from turn 1?
8. **Length:** a fixed number of rounds per length setting, or until the
   deck runs out?
9. **Player interaction in Clash:** how mean may it get (stealing,
   ambush fights between players)?
10. **Expansions:** core game only at first, or the expansion factions and
    neutrals from the start?
