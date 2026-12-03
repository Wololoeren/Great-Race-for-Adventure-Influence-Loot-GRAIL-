# GRAIL Rules

*Great Race for Adventure, Influence & Loot. Version 1, draft.*

GRAIL is a fast adventure mode for 2–6 players of Heroes of Might & Magic III:
The Board Game. There is no map. A phone or tablet in the middle of the table
runs the adventure deck and lays out the **Table**: one face-up card per
player. On your turn you take one card, resolve it, and the app flips a new
card into its place.

GRAIL is a fan variant of the official Adventure Mode from the Battlefield
expansion, rebuilt for more players and a faster pace. Where these rules are
silent, use the official rules.

> **Proposed:** Rules marked like this are still being decided. Play them as
> written, and tell us what worked.

## What you need

- The core game, plus any expansion whose factions you want to play.
- For each player: a faction, a Hero of that faction with its Hero board,
  Specialty cards and Ability card, the faction's unit cards and miniatures,
  a Town board and Faction Cubes.
- The Artifact, Spell and Ability decks, the Morale cards, the Resource
  tokens, and the Attack, Resource and Treasure dice.
- The Combat board and the neutral unit cards, for Fight cards.
- The Battlefield board, if you play a mode that ends in final battles.
- One phone or tablet with the GRAIL app.

You do **not** need the map tiles or the physical Adventure deck.

## Setup

1. **Choose the mode and the length** in the app: *Clash* or *Coop*, and
   *Short*, *Medium* or *Long* (see [Game length](#game-length)).
2. **Choose factions and Heroes.** Each player picks a faction and a Hero of
   that faction. The
   [Multiplayer Drafter](https://wololoeren.github.io/Homm3BG_Multiplayer_Drafter/)
   can deal them for you.
3. **Build your starting deck** as in a normal game, then set it aside face
   down. You only use it for battles (see [Your deck during the adventure](#your-deck-during-the-adventure)).
4. **Set up your Town board:** income tracks at 10 :gold:, 0 :building: and
   0 :valuable:. No buildings and no units yet.
5. **Take your starting resources:** 15 :gold:, 3 :building: and 1 :valuable:.
6. **Set your Hero to level I.**
7. **Choose the first player:** everybody rolls 2 Resource dice; the highest
   total goes first.
8. **Start the game in the app.** It shuffles the adventure deck and deals
   the Table.

> **Proposed:** You start with no units, as in the official Adventure Mode,
> and recruit through your Town. An alternative being tested: start with your
> faction's bronze units, so Strength tests work from the first turn.

## Game length

The game lasts a fixed number of **rounds**. In a round, every player takes
one turn.

| Length | Rounds |
|---|---|
| Short | 9 |
| Medium | 13 |
| Long | 16 |

> **Proposed:** The same round counts as the official Adventure Mode. With
> more players a round takes longer, so 5–6 players may prefer Short.

## A round

1. **Start of round.** The app shows the round type:
   - **Resource round:** everybody gains income, as in a normal game.
   - **Astrologers round:** instead of drawing an Astrologers card, each
     player raises one income track: either one of your choice, or roll a
     Resource die for a random one and also gain that track's basic income
     at once (5 :gold:, 2 :building: or 1 :valuable:).
2. **Turns.** Starting with the first player, each player takes one turn, in
   the direction the app shows.
3. **End of round.** The app moves the round tracker. At the end of the last
   round, the adventure is over and the [ending](#ending-the-game) begins.

The first player stays the same for the whole game, unless a card changes it.

## Your turn

1. **Pick a card.** Choose one face-up card on the Table and tap it. Take any
   treasure piled on it from the bank (see [Treasure](#treasure)).
2. **Resolve it.** Follow the card. The app walks you through it and asks
   for the result: which tier you went for, whether you succeeded, which
   option you chose (see [Card types](#card-types)).
3. **Act.** At any time during your turn you may build in your Town, recruit
   units, use Morale actions and resolve level-ups, as in a normal game.
4. **End your turn.** The app adds treasure to every card left on the Table,
   flips a new card into the empty slot, and passes play on.

You must take a card each turn. If you cannot or will not pay for it, you
take the card's treasure and nothing else.

> **Proposed:** You may build, recruit and level up only during your own turn
> (the official rule). A faster alternative being tested: everybody does it
> at once at the end of each round.

## The Table

The Table holds **one face-up card per player**. Each card shows its name,
art, type and rewards. A gold coin on a card shows the treasure that has piled
up on it.

> **Proposed:** One card per player, so the last player in a round still has
> a few to choose from. An alternative being tested: one card more than the
> number of players.

## Treasure

Every time a player ends their turn, **each card still on the Table gains its
treasure**: 1 :gold:, unless the card shows a different treasure (for example
1 :building:, 1 :valuable:, a Spell card or an Artifact card).

Treasure keeps piling up until somebody takes the card. When you take a card,
you take all of its treasure as well, before you resolve it. So a card that
nobody wants keeps getting better until somebody does.

> **Proposed:** Treasure grows on every card left behind, every turn. The
> alternatives being tested: once per round, or only on the cards next to the
> one taken.

## Card types

Most cards come with **up to three tiers**: a harder challenge or a higher
price for a bigger reward. You choose the tier before you resolve the card.

### Event

Do what the card says. Some Events give a choice of options; pick one.

*Example: Windmill. Gain 1 :valuable:.*

### Pay

Pay the price shown to gain the reward. If a card shows several prices, pay
one of them. You may decline to pay; then you gain nothing but the treasure.

*Example: Tree of Knowledge. :pay: 10 :gold: to gain 2 :experience:, or
:pay: 3 :valuable: to gain 2 :experience:.*

### Discard

Remove or discard the cards shown (for example, remove a Negative Morale card
from your deck) to gain the reward.

### Strength test

A quick battle, settled with dice.

1. **Choose a tier.** Each tier shows the Combat Power you must reach.
2. **Choose your units.** Pick 2 of your units (or 3, if the card says so).
   If you have fewer, use the ones you have.
3. **Roll.** Roll 1 Attack die for each chosen unit. Your Combat Power is
   the Attack :attack: of the chosen units plus all the dice.
4. **Take the reward.**
   - If your Combat Power is **equal to or higher** than the tier, gain that
     tier's reward and the card's basic reward.
   - Otherwise, gain only the basic reward, and **stun** one of the units
     that took part: put a Paralysis token on it. The next time you choose a
     stunned unit for a Strength test, its Attack counts as 0; then remove
     the token.

*Example: Cyclops Stockpile. Reach 6 to gain 3 :building:, 8 to gain 5
:building: and 1 :valuable:, or 10 to gain 8 :building:, 2 :valuable: and
1 :experience:.*

### Fight

A real battle against neutral units of the tier shown on the card (bronze,
silver, gold or azure). Fight it on the Combat board with the normal combat
rules, using your Hero and your units, and tell the app whether you won.

- **Win:** gain the reward.
- **Lose:** gain the basic reward only, if the card has one.

> **Proposed:** Full battles on the Combat board. A quicker auto-resolve
> version is being considered for faster games.

## Your deck during the adventure

Your Might & Magic deck stays face down during the adventure; you use it only
in battles. Each time you gain a new card (from a level-up or a reward):

- **Cards only useful in battle** go straight into your deck. Spells always
  go into your deck.
- **Cards that are not useful in battle,** such as cards that give
  resources, movement or discounts, are set aside next to your Hero board.
  You may use each of them once during the adventure; then remove it from the
  game.

Your Expert limit applies to the whole adventure. Recover all spent Expert
effects when a final battle starts.

**Movement.** You may spend a set-aside card's movement effect at the start
of your turn to **discard one card from the Table**; the app flips a new card
into its place before you pick.

> **Proposed:** In the official Adventure Mode, movement lets you redraw
> Adventure cards. This is the GRAIL version of the same idea.

## Meta-rule augmentations

Some cards carry a **meta-rule augmentation (MRA)**: an effect that changes
the game itself, not just one player. The app applies it for you and shows it
on the Table while it lasts. An MRA can trigger when the card is flipped onto
the Table, or when a player resolves it.

| Effect | What happens |
|---|---|
| Reinforcements | Flip extra cards onto the Table this round. |
| Clear the road | Discard a card from the Table; its treasure goes back to the bank. |
| Fresh scouting | Discard every card without treasure and refill the Table. |
| Guarded | A card cannot be taken for a while. |
| About face | Reverse the direction of play. |
| Delay | The next player loses their turn. |
| Forced march | The active player takes another card. |
| Rich pickings | Some cards gain extra treasure for a while. |
| Blessing | Some rewards are bigger for a while. |
| Rumour | A special card is shuffled into the deck. |
| Week of… | A lasting effect until the next week begins. |
| Gathering threat | *Coop only:* the neutral army grows. |
| Rivalry | *Clash only:* the card affects another player. |

Effects last for one of: **now**, **this round**, **this week** or **the
rest of the game**. The app counts them down.

> **Proposed:** The list of effects will grow as the GRAIL cards are designed.

## Modes

### Clash

Every Hero for themselves. Some cards appear only in Clash, such as cards
that let you ambush or out-bid another player.

### Coop

All Heroes together against the neutrals. Some cards appear only in Coop,
such as threat cards that make the final neutral army stronger, and rewards
shared by the whole party.

## Ending the game

Choose one ending when you set up the game.

### Clash: bracket of final battles

After the last round, the Heroes fight one-on-one final battles in a bracket.
The app seeds the bracket by victory points; with 3, 5 or 6 players the
highest seeds get a bye in the first round. Each battle uses the official
final-combat rules on the Battlefield board. The winner of the last battle
wins the game.

**Starting a final battle:** recover all spent Expert effects, shuffle your
deck and draw up to your Hand limit, remove all Paralysis tokens from your
units, and set up on the Battlefield board.

### Clash: victory points

No battles. After the last round, the Hero with the most victory points wins.
The app keeps the score.

### Coop: shared victory points

After the last round, add up the whole party's victory points. You win
together if you reach the target the app shows for your player count and
length.

### Coop: final battle

After the last round, the party faces a neutral army on the Battlefield
board. The army's size depends on the threat built up during the game. The
neutrals follow the AI rules from the rulebook.

> **Proposed:** How the Heroes share the battle (all at once, or one after
> another) is still being decided.

## Victory points

> **Proposed:** One way to count, to be balanced in playtests:
>
> - 1 point per Hero level
> - 1 point per Artifact
> - 1 point per Town building
> - 2 points per Fight won
> - Points printed on some cards, such as Obelisks and Grail cards

## Glossary

### Icons

| Icon | Name | Meaning |
|---|---|---|
| :gold: | Gold | The basic resource. |
| :building: | Building materials | Wood and ore, for buildings. |
| :valuable: | Valuables | Crystals, gems, mercury and sulfur. |
| :experience: | Experience | Raises your Hero's level. |
| :artifact: | Artifact | Draw from the Artifact deck. |
| :attack: | Attack | A unit's Attack value. |
| :pay: | Pay | Pay this cost to gain the reward. |
| :treasure: | Treasure die | Roll a Treasure die and resolve it. |
| :resource: | Resource die | Roll a Resource die and resolve it. |
| :might: | Might | A might Hero, or a might effect. |
| :magic: | Magic | A magic Hero, or a magic effect. |
| :morale: | Positive Morale | Draw from the Positive Morale deck. |
| :morale_negative: | Negative Morale | Draw from the Negative Morale deck. |

### Terms

| Term | Meaning |
|---|---|
| Table | The face-up cards in the middle, one per player. |
| Treasure | What piles up on a card nobody takes. |
| Tier | One of up to three difficulty levels on a card. |
| Combat Power | Your units' Attack plus your Attack dice, in a Strength test. |
| Stunned | A unit with a Paralysis token: its Attack counts as 0 in your next Strength test. |
| MRA | Meta-rule augmentation: a card effect that changes the game itself. |
| Round | Every player takes one turn. |
| Week | A group of rounds; some effects last a week. |

## Credits

GRAIL is fan-made and not affiliated with Ubisoft or Archon Studio. It builds
on the official Adventure Mode from the Battlefield expansion, as described in
the [Homm3BG rulebook rewrite](https://github.com/Heegu-sama/Homm3BG), whose
art and icons are used under CC BY-NC-SA 4.0.
