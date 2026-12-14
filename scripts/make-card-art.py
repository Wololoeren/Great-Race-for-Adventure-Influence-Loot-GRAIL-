"""Build card art (698x315 jpg) for GRAIL cards that have none.

Usage: python make_art.py <source dir> <locations dir> <out dir>

Sources (downloaded to <source dir>):
  bg-*  github.com/Heegu-sama/Homm3BG assets (CC BY-NC-SA 4.0)
  cc-*  github.com/Wololoeren/homm3_card_creator public/ and src/assets/
  mb-*  github.com/qwrtln/Homm3BG-mission-book assets/images (CC BY-NC-SA 4.0)
"""
import sys, os
from PIL import Image, ImageFilter, ImageEnhance, ImageOps

SRC, LOC, OUT = sys.argv[1:4]
W, H = 698, 315

def load(name):
    for d in (SRC, LOC):
        p = os.path.join(d, name)
        if os.path.exists(p):
            return Image.open(p)
    raise FileNotFoundError(name)

def cover(im, fx=0.5, fy=0.5):
    """Crop to W:H around a focus point, then resize."""
    im = im.convert("RGB")
    w, h = im.size
    if w / h > W / H:
        nw = int(h * W / H); x = int((w - nw) * fx); box = (x, 0, x + nw, h)
    else:
        nh = int(w * H / W); y = int((h - nh) * fy); box = (0, y, w, y + nh)
    return im.crop(box).resize((W, H), Image.LANCZOS)

def window(im, x0, x1):
    w, h = im.size
    return im.crop((int(w * x0), 0, int(w * x1), h))

BACKDROPS = {
    "grass": "tree_of_knowledge.jpg", "dirt": "warriors_tomb.jpg", "dark": "grave.jpg",
    "water": "sea_chest.jpg", "snow": "elemental_conflux.jpg", "library": "library.jpg",
    "temple": "temple.jpg", "sand": "spell_scroll.jpg", "lava": "bg-map-locations-one-way_monolith_entrance.jpg",
    "forest": "faerie_ring.jpg", "gold": "ore_gold_mine.jpg", "magic": "magic_spring.jpg",
}

def backdrop(name):
    bd = cover(load(BACKDROPS[name])).filter(ImageFilter.GaussianBlur(7))
    return ImageEnhance.Brightness(bd).enhance(0.55)

def place(bd, icon, scale=0.86):
    icon = icon.convert("RGBA")
    bbox = icon.split()[3].getbbox()
    if bbox:
        icon = icon.crop(bbox)
    k = min(W * 0.8 / icon.width, H * scale / icon.height)
    icon = icon.resize((max(1, int(icon.width * k)), max(1, int(icon.height * k))), Image.LANCZOS)
    x, y = (W - icon.width) // 2, (H - icon.height) // 2
    shadow = Image.new("RGBA", icon.size, (0, 0, 0, 0))
    shadow.putalpha(icon.split()[3].point(lambda a: int(a * 0.7)))
    shadow = shadow.filter(ImageFilter.GaussianBlur(8))
    out = bd.convert("RGBA")
    out.alpha_composite(shadow, (x + 6, y + 8))
    out.alpha_composite(icon, (x, y))
    return out.convert("RGB")

def tint(im):
    im = im.convert("RGBA")
    a = im.split()[3]
    gray = ImageOps.autocontrast(im.convert("L"))
    col = ImageOps.colorize(gray, black="#24150a", mid="#9a6a3a", white="#f6e2b4").convert("RGBA")
    col.putalpha(a)
    return col

def L(f, x0=0.0, x1=1.0, fy=0.5):
    return lambda: cover(window(load(f), x0, x1), 0.5, fy)

def U(f, fy=0.25, inset=0.0, fx=0.5):
    """Unit or hero art. Wide art fills the frame; tall art is shown whole
    (or its upper part, if very tall) over a blurred, darker copy of itself."""
    def go():
        im = load(f).convert("RGB")
        if inset:
            w, h = im.size; d = int(min(w, h) * inset)
            im = im.crop((d, d, w - d, h - d))
        w, h = im.size
        if w / h >= 1.5:
            return cover(im, fx, fy)
        bd = ImageEnhance.Brightness(cover(im, 0.5, 0.4).filter(ImageFilter.GaussianBlur(14))).enhance(0.5)
        if w / h < 0.8:
            nh = int(w / 0.8); y = int((h - nh) * fy); im = im.crop((0, y, w, y + nh)); w, h = im.size
        fg = im.resize((int(w * H / h), H), Image.LANCZOS)
        out = bd.convert("RGBA")
        sh = Image.new("RGBA", (fg.width + 40, H), (0, 0, 0, 0))
        sh.paste((0, 0, 0, 170), (20, 0, fg.width + 20, H))
        sh = sh.filter(ImageFilter.GaussianBlur(12))
        x = (W - fg.width) // 2
        out.alpha_composite(sh, (x - 20, 0))
        out.paste(fg, (x, 0))
        return out.convert("RGB")
    return go

def I(f, bd, scale=0.86):
    return lambda: place(backdrop(bd), load(f), scale)

def G(f, bd, scale=0.9):
    return lambda: place(backdrop(bd), tint(load(f)), scale)

def D(make):
    """A darker, colder, washed-out copy: the halving rules."""
    def go():
        im = ImageEnhance.Color(make().convert("RGB")).enhance(0.25)
        im = ImageEnhance.Brightness(im).enhance(0.6)
        return Image.blend(im, Image.new("RGB", im.size, (90, 20, 15)), 0.18)
    return go

# Short names for sources.
A = lambda n: f"bg-art-{n}"                       # rulebook art
M = lambda n: f"bg-map-locations-{n}"             # rulebook map locations
SK = lambda n: f"bg-skills-{n}.png"               # rulebook skills (colour)
SP = lambda n: f"bg-spells-{n}.png"               # rulebook spells (colour)
MO = lambda n: f"cc-public-monsters-{n}.webp"     # card creator units
HE = lambda n: f"cc-public-heroes-{n}.png"        # card creator heroes
AB = lambda n: f"cc-public-abilities-{n}.png"     # card creator abilities
CS = lambda n: f"cc-src-assets-spells-{n}.png"    # card creator spells
FRAME = 0.035  # rulebook unit art has a red-cornered frame

ART = {
    # mines
    "abandoned-mine": U(MO("troglodytes"), 0.3),
    "gold-vein": I(SK("estates"), "dirt"),
    "ore-pit": L("ore_gold_mine.jpg"),
    "lumber-camp": L("sawmill.jpg", 0.15, 0.85),
    "great-quarry": L("cc-public-adventure-cyclops_stockpile.png"),
    "timber-yard": L("cc-public-adventure-tree_of_knowledge.png"),
    "gem-pond": L("mystical_garden.jpg", 0.1, 0.9),
    "alchemists-lab": I(SK("sorcery"), "dark"),
    "sulfur-dune": U(MO("magma_elementals"), 0.3),
    # hand limit
    "hall-of-records": I(SK("intelligence"), "library"),
    "cartographer": G(A("astrologers.png"), "library"),
    "seers-hut": U(HE("coronius"), 0.35),
    "scriptorium": I(SK("wisdom"), "library"),
    # empowered
    "arcane-altar": I(SP("bless"), "temple"),
    "sages-tower": U(HE("fafner"), 0.3),
    "ivory-tower": I(SK("air_magic"), "snow"),
    "mentors-hall": U(HE("christian"), 0.3),
    # named units: the top unit
    "halfling-burrow": U(A("halfling.jpg"), 0.2, FRAME),
    "thieves-guild": U(A("rogue.jpg"), 0.2, FRAME),
    "dragon-fly-marsh": U(MO("dragon_flies"), 0.35),
    "sharpshooters-lodge": U(A("sharpshooter.jpg"), 0.4, FRAME),
    "nomad-encampment": U(MO("nomads"), 0.35),
    "desert-tomb": U(A("mummy.jpg"), 0.2, FRAME),
    "hall-of-the-magi": U(A("zealot.jpg"), 0.35, FRAME),
    "genies-lamp": U(MO("genies"), 0.2),
    "troll-bridge": U(MO("trolls"), 0.3),
    "enchanters-spire": U(A("enchanter.jpg"), 0.3, FRAME),
    "golem-factory": U(MO("diamond-golems"), 0.25),
    "seraphs-haven": L("cc-public-artifacts-angel_wings.png"),
    "crystal-dragon-lair": U(A("crystal_dragon.jpg"), 0.3, FRAME),
    # search
    "ghost-ship": U(MO("water_elemental"), 0.3),
    "coral-wreck": U(A("oceanid.jpg"), 0.3, FRAME),
    "ruined-keep": L(A("castle_bottom.png"), 0.0, 1.0, 0.3),
    "relic-vault": L(M("artifact_symbol.jpg")),
    "buried-cache": L(M("treasure_symbol.jpg")),
    "ziggurat": L("pyramid.jpg"),
    "mage-guild-ruins": I(CS("meteor_shower"), "dark"),
    "arcane-well": I(SK("water_magic"), "water"),
    "wizards-ruin": U(MO("liches"), 0.25),
    "arcane-archive": G(A("scholar.png"), "library"),
    "mystic-pyre": I(CS("firewall"), "dark"),
    "training-grounds": I(SK("archery"), "grass"),
    "hermits-cave": L(M("subterranean_gate.jpg")),
    "war-college": U(MO("dread-knights"), 0.3),
    "owl-roost": I(SK("eagle_eye"), "forest"),
    "mentors-grove": U(MO("sprites"), 0.35),
    "veterans-lodge": U(MO("halberdiers"), 0.25),
    "sages-rest": U(HE("adela"), 0.35),
    # resources
    "campfire": I(SK("fire_magic"), "grass"),
    "bandit-hideout": U(MO("seamen"), 0.3),
    "leprechauns-trove": I(SK("luck"), "grass"),
    "abandoned-quarry": U(MO("earth_elemental"), 0.3),
    "wagon": I(A("ammo_cart.png"), "dirt"),
    "wood-elf-glade": U(A("elf.jpg"), 0.2, FRAME),
    "ore-cart": I(A("ammo_cart.png"), "gold"),
    "gem-cache": L("crystal_mine.jpg"),
    "sulfur-vent": U(MO("fire_elemental"), 0.3),
    "jewellers-stall": L("market_of_time.jpg", 0.0, 0.5),
    "mercury-spring": I(SP("cure"), "magic"),
    "goblin-cache": U(MO("gnolls"), 0.25),
    "dwarven-vault": U(HE("hack"), 0.4),
    "ore-stockpile": L("cc-public-adventure-cyclops_stockpile.png", 0.0, 0.7),
    "gorgon-cellars": U(A("basilisk.jpg"), 0.4, FRAME),
    "sunken-vault": L(M("pandoras_box_water.jpg")),
    "abandoned-wagon": I(SK("logistics"), "dirt"),
    "windswept-ruins": L("prison.jpg", 0.0, 0.6),
    "catacombs": I(SK("necromancy"), "dark"),
    "dragon-graveyard": U(MO("ghost-dragons"), 0.25),
    "lost-barrow": I(SP("aging"), "dirt"),
    # experience
    "monolith": L(M("two-way_monolith.jpg")),
    "duelists-ring": U(A("crusader.jpg"), 0.2, FRAME),
    "battlefield": U(A("dread_knight.jpg"), 0.35, FRAME),
    "garrison-drill": U(MO("marksmen"), 0.25),
    "old-mentor": U(MO("enchanters"), 0.2),
    "heros-statue": U(MO("steel_golems"), 0.25),
    "ancient-tome": G(A("tome_of_earth_magic.png"), "library"),
    "proving-grounds": G(A("weakness.png"), "grass"),
    "knights-barrow": L("warriors_tomb.jpg", 0.25, 1.0),
    "orc-warcamp": U(MO("boars"), 0.3),
    "ogre-fort": U(MO("minotaurs"), 0.25),
    "giants-causeway": U(A("titan.jpg"), 0.12, FRAME),
    "haunted-battlefield": U(MO("wraiths"), 0.3),
    "gnoll-den": U(A("gnoll.jpg"), 0.2, FRAME),
    "wyvern-nest": U(MO("wyverns"), 0.4),
    "lizard-swamp": U(MO("nix"), 0.3),
    "hall-of-heroes": U(HE("lorelei"), 0.35),
    "battle-memorial": I(SP("shield"), "dirt"),
    # card draw
    "scouts-camp": I(AB("scouting"), "grass"),
    "messenger-post": U(MO("pegasi"), 0.25),
    "lookout-tower": U(A("arrow_tower.jpg"), 0.1, FRAME),
    "couriers-inn": L("tavern.jpg", 0.2, 0.8),
    "mages-retreat": U(MO("magic_elementals"), 0.3),
    "sanctum": L("sanctuary.jpg", 0.1, 0.7),
    "mirror-lake": G(A("vision.png"), "water"),
    "signal-fire": I(CS("misfortune"), "dark"),
    "strategists-tent": I(SK("pathfinding"), "sand"),
    "explorers-lodge": I(SK("logistics"), "forest"),
    "bards-rest": I(CS("fortune"), "grass"),
    "festival-grounds": L("market_of_time.jpg", 0.45, 1.0),
    # morale
    "oasis": L("fountain_of_youth.jpg", 0.2, 0.8),
    "rally-flag": I(SK("leadership"), "grass"),
    "cursed-ground": I(SP("curse"), "dark"),
    "dark-altar": G(A("sacrifice.png"), "dark"),
    "sirens": U(A("harpy.jpg"), 0.4, FRAME),
    "black-tower": L("prison.jpg", 0.4, 1.0),
    "desecrated-shrine": I(SP("blind"), "dark"),
    "bone-pit": G(A("corpse.png"), "dirt"),
    # expert
    "mana-vortex": L("whirlpool.jpg", 0.2, 0.8),
    "hermits-spring": L("magic_spring.jpg", 0.1, 0.7),
    "mage-tower": U(A("enchanter.jpg"), 0.6, FRAME),
    "eye-of-the-magi": G(A("quiet_eye_of_the_dragon.png"), "magic"),
    "wellspring": L("temple_of_the_sea.jpg"),
    "crystal-lake": I(SK("water_magic"), "water"),
    "arcane-font": I(SK("earth_magic"), "magic"),
    # recruit
    "refugee-camp": L("stables.jpg", 0.1, 0.7),
    "barracks": U(A("halberdier.jpg"), 0.2, FRAME),
    "militia-muster": U(A("archer.jpg"), 0.2, FRAME),
    "recruiting-tent": L("stables.jpg", 0.4, 1.0),
    "garrison": L("hill_fort.jpg"),
    "conscription-hall": L("war_machine_factory.jpg", 0.0, 0.6),
    "guard-post": U(MO("halberdiers"), 0.55),
    "commanders-tent": U(HE("aeris"), 0.35),
    "smithy": G(A("ballista.png"), "lava"),
    "training-camp": G(A("counterstrike.png"), "dirt"),
    # neutrals
    "wandering-band": U(MO("nomads"), 0.6),
    "mercenary-outpost": U(MO("seamen"), 0.6),
    "creature-den": U(MO("manticores"), 0.3),
    "beast-pens": U(MO("cerberi"), 0.4),
    "mercenary-guild": U(MO("sharpshooters"), 0.3),
    "freelancers-guild": U(MO("harpies"), 0.3),
    "summoning-circle": U(MO("energy_elementals"), 0.3),
    # stack tokens
    "arena": I(A("minotaur_with_crusader.png"), "dirt", 0.95),
    "mercenary-camp": U(MO("crusaders"), 0.3),
    "sentinel-tower": U(A("arrow_tower.jpg"), 0.5, FRAME),
    "fencing-hall": I(SK("attack"), "dirt"),
    "shield-wall": I(SP("shield"), "grass"),
    "swiftwind-shrine": I(SP("haste"), "snow"),
    "healers-hut": I(SK("first_aid"), "temple"),
    "gladiator-pit": U(MO("minotaurs"), 0.6),
    "armour-forge": I(SK("armorer"), "lava"),
    "battle-standard": G(A("thunder_helmet.png"), "dirt"),
    "giants-anvil": U(A("golem.jpg"), 0.3, FRAME),
    "dragons-roost": U(A("gold_dragon.jpg"), 0.4, FRAME),
    # trade
    "bazaar": L(M("black_market.jpg"), 0.1, 0.9),
    "harbour-market": L("trading_post.jpg", 0.2, 0.8),
    "caravanserai": L("market_of_time.jpg", 0.2, 0.8),
    "marketplace": G(A("black_market.png"), "sand"),
    # hoards
    "dragon-hoard": U(A("black_dragon.jpg"), 0.3, FRAME),
    "pirate-cove": L("sea_barrel.jpg"),
    "lost-treasury": L("sea_chest.jpg", 0.2, 0.8),
    "sunken-galleon": L("shipwreck.jpg", 0.2, 0.8),
    # victory points
    "sphinx": U(A("gold_golem.jpg"), 0.2, FRAME),
    "victory-arch": L(M("one-way_monolith.jpg")),
    "hall-of-fame": U(HE("aine"), 0.35),
    "ancient-monument": I(SP("town_portal"), "grass"),
    "border-guard": U(A("halberdier.jpg"), 0.55, FRAME),
    "keymasters-tent": L(M("one-way_monolith_exit.jpg")),
    "watchtower": L("redwood_observatory.jpg", 0.1, 0.8),
    "lighthouse": L("buoy.jpg", 0.2, 0.8),
    "town-gate": L(M("core_settlements.jpg")),
    "champions-banner": I(SK("leadership"), "temple"),
    "kings-tournament": U(MO("champions"), 0.3),
    "heroic-deed": I(SP("slayer"), "dirt"),
    "duel-of-champions": U(MO("crusaders"), 0.6),
    "ancient-standard": G(A("lions_shield_of_courage.png"), "temple"),
    "jousting-lists": G(A("cavalryman.png"), "grass"),
    "siege-camp": I(SK("artillery"), "dirt"),
    "seal-of-sunfire": I(SK("interference"), "dark"),
    "pillar-of-fire": U(MO("efreet"), 0.3),
    "sacred-grove": U(MO("unicorns"), 0.35),
    "forgotten-temple": L(M("creature_bank.jpg")),
    "seers-riddle": I(SP("precision"), "magic"),
    "royal-charter": I(SK("intelligence"), "temple"),
    "patrons-gift": G(A("coin.png"), "gold", 0.8),
    "nobles-favour": G(A("diplomats_ring.png"), "temple"),
    "imperial-decree": G(A("orb_of_silt.png"), "temple"),
    "founders-stone": L("learning_stone.jpg", 0.2, 0.8),
    "song-of-glory": G(A("morale_high.png"), "grass"),
    "map-of-the-ancients": I(SK("pathfinding"), "dirt"),
    "puzzle-map": I(AB("scouting"), "sand"),
    "heralds-proclamation": G(A("prayer.png"), "temple"),
    "mausoleum": L("grave.jpg", 0.2, 0.8),
    "throne-of-erathia": L(M("random_town.jpg")),
    "hall-of-legends": U(A("thunderbird.jpg"), 0.4, FRAME),
    "citadel-of-kings": L(A("castle_bottom.png"), 0.0, 1.0, 0.6),
    "colossus": U(MO("gold-golems"), 0.25),
    "eternal-flame": G(A("orb_of_tempestuous_fire.png"), "lava"),
    "sanctum-of-the-ages": L("sanctuary.jpg", 0.4, 1.0),
    "cenotaph": L("warriors_tomb.jpg", 0.0, 0.6),
    # the fight cards added with the difficulty picker
    "gremlin-workshop": G(A("gremlin.png"), "lava"),
    "satyr-glade": G(A("satyr.png"), "forest"),
    "zombie-mire": I(A("zombie.png"), "dark"),
    "dendroid-thicket": U(A("dendroid.jpg"), 0.2, FRAME),
    "pegasus-meadow": G(A("pegasi.png"), "magic"),
    "medusa-grotto": G(A("medusa.png"), "dark", 0.95),
    "wyvern-cliffs": G(A("wyvern.png"), "snow"),
    "cerberus-gate": G(A("cerberi.png"), "lava"),
    "unicorn-glade": U(A("unicorn.jpg"), 0.2, FRAME),
    "bone-fields": I(A("skeleton.png"), "dark"),
    "hydra-swamp": I(A("hydra.png"), "water"),
    "manticore-lair": U(A("manticore.jpg"), 0.2, FRAME),
    "cyclops-camp": G(A("cyclops.png"), "dirt"),
    "efreet-temple": U(A("efreet.jpg"), 0.2, FRAME),
    "vampire-manor": U(MO("vampires"), 0.3),
    "behemoth-crag": G(A("behemoth.png"), "snow"),
    "lich-sepulchre": U(A("lich.jpg"), 0.2, FRAME),
    "devils-gate": U(A("devil.jpg"), 0.2, FRAME),
    "rust-dragon-den": U(A("rust_dragon.jpg"), 0.2, FRAME),
    "azure-dragons-peak": U(A("azure_dragon.jpg"), 0.2, FRAME),
    # permanent card limit
    "grand-armoury": I(A("ammo_cart.png"), "dirt"),
    "school-of-the-elements": G(A("tome_of_earth_magic.png"), "magic"),
    "titans-workshop": U(A("titan.jpg"), 0.0, FRAME),
    # remove cards
    "hall-of-oblivion": I(A("sorrow.png"), "dark"),
    "bonfire-of-vanities": I(SP("firewall"), "lava"),
    "penitents-shrine": I(SP("resurrect"), "temple"),
    "well-of-forgetting": I(SP("forgetfulness"), "water"),
    "rune-smelter": G(A("tome_of_fire_magic.png"), "lava"),
    # ability trades: the Ability's own picture
    "sages-bargain": I(SK("wisdom"), "magic"),
    "eagles-eyrie": I(SK("eagle_eye"), "snow"),
    "foreign-embassy": I(A("diplomats_ring.png"), "library"),
    "breached-wall": I("mb-ballistics.png", "dirt"),
    "hidden-trail": I(SK("pathfinding"), "forest"),
    "waystation": I(SK("logistics"), "sand"),
    # meta-rule augmentations
    "rule_more_1": I(AB("scouting"), "grass"),
    "rule_more_2": I(SK("pathfinding"), "grass"),
    "rule_more_3": I(SK("logistics"), "grass"),
    "rule_less_1": I(SK("interference"), "dark"),
    "rule_less_2": L(M("subterranean_gate.jpg"), 0.1, 0.9),
    "rule_gold": I(SK("estates"), "gold"),
    "rule_building": L("cc-public-adventure-cyclops_stockpile.png", 0.1, 0.9),
    "rule_valuable": L("crystal_mine.jpg"),
    "rule_cards": L("sea_chest.jpg"),
    "rule_double_gold": G(A("leprechaun.png"), "gold"),
    "rule_double_building": L(M("resource_symbol.jpg"), 0.1, 0.9),
    "rule_double_valuable": U(A("diamond_golem.jpg"), 0.2, FRAME),
    "rule_replace": I(SK("air_magic"), "snow"),
    "rule_standing": L("tavern.jpg", 0.15, 0.85),
    "rule_stack_1": I(SK("leadership"), "grass"),
    "rule_stack_2": U(A("halberdier.jpg"), 0.2, FRAME),
    "rule_close": I(SP("blind"), "dark"),
    "rule_combat_up": U(A("crusader.jpg"), 0.2, FRAME),
    "rule_combat_down": D(U(A("crusader.jpg"), 0.2, FRAME)),
    "rule_attackrew_up": I(SK("attack"), "dirt"),
    "rule_attackrew_down": D(I(SK("attack"), "dirt")),
    "rule_defense_up": I(SK("armorer"), "dirt"),
    "rule_defense_down": D(I(SK("armorer"), "dirt")),
    "rule_powerrew_up": I(SK("sorcery"), "magic"),
    "rule_powerrew_down": D(I(SK("sorcery"), "magic")),
    "rule_pay_up": I(A("black_market.png"), "gold"),
    "rule_pay_down": D(I(A("black_market.png"), "gold")),
    "rule_tier_1": I(SP("fortune"), "magic"),
    "rule_tier_2": I(SP("bless"), "magic"),
    "rule_attack_up": I(SK("resistance"), "dirt"),
    "rule_attack_down": I(SP("frenzy"), "dirt"),
    "rule_power_up": I(SP("dispell"), "magic"),
    "rule_power_down": I(SP("chain_of_lightning"), "magic"),
    "rule_choose": I(A("vision.png"), "magic"),
    "rule_extra": I(SP("dimension_door"), "grass"),
    "rule_cache_gold": L("dwarven_treasury.jpg", 0.2, 0.8),
    "rule_cache_building": L("sawmill.jpg", 0.25, 0.85),
    "rule_cache_valuable": L("medusa_stores.jpg", 0.15, 0.85),
    "rule_cache_cards": L("pandoras_box.jpg", 0.2, 0.8),
    # Coop's Victory point fights.
    "crusade-of-light": I(A("minotaur_crusader_skeleton.png"), "temple"),
    "griffin-hunt": U(A("griffin.jpg"), 0.3, FRAME),
    "siege-of-the-old-keep": I(A("cannon.png"), "dirt"),
    "demon-gate": U(A("demon.jpg"), 0.2, FRAME),
    "frozen-pass": U(A("ice_elemental.jpg"), 0.2, FRAME),
    "pit-lords-challenge": U(A("pit_lord.jpg"), 0.2, FRAME),
    "storm-of-the-ages": U(A("storm_elemental.jpg"), 0.2, FRAME),
    "gorgons-lair": I(A("gorgone.png"), "dirt"),
    # Coop's Trial of Legends, a golden card.
    "trial-of-legends": U(A("gold_dragon.jpg"), 0.25, FRAME),
    # War Machines, for the Trading Post and War Machine Factory dialogs
    # (out dir public/war-machines).
    "first-aid-tent": I(SK("first_aid"), "temple"),
    "ammo-cart": I(A("ammo_cart.png"), "dirt"),
    "ballista": I(A("ballista.png"), "grass"),
    "catapult": I("mb-ballistics.png", "dirt"),
    "cannon": I(A("cannon.png"), "water"),
}

only = set(sys.argv[4:])
os.makedirs(OUT, exist_ok=True)
for cid, make in ART.items():
    if only and cid not in only:
        continue
    make().save(os.path.join(OUT, f"{cid}.jpg"), quality=84, optimize=True, progressive=True)
print(len(ART), "images")
