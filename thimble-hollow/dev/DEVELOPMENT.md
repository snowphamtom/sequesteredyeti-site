# Thimble Hollow: how to keep building it

Start here in any new session. Nothing needs rebuilding from scratch.

## Where things live
| File | What it holds |
|---|---|
| `../shop.js` | **The content list.** Tiers and odds, pets, gadgets, packs, upgrades, boosts, outfits, goals, prices |
| `../game.js` | The game: level maker, movement, thieves, coins, round endings, shop, gifts, play record |
| `../pets.js`, `pets_b.js`, `pets_c.js` | Pet models and the player (`Pets.make(id, stage)`, `Pets.avatar(look)`) |
| `../packs.js`, `loot.js`, `props.js` | Gifts and reveal stage, shop items and chest, furniture, snowcaps and thieves |
| `page.html` | Page layout and styles |
| `build.py`, `test.js`, `icon.js` | Build, automatic play tests, icon |

Generated, so do not edit by hand: `../index.html`, `../thimble-hollow.html`, `../icon-*.png`, and the version and file list in `../sw.js`.

## Each change
1. Edit the sources.
2. `npm run build`
3. `npm test` (screenshots land in `shots/`). Run `npm run balance` after touching prices, thieves or coins.
4. Add a line to `CHANGELOG.md`, commit, and push to `main` here.
5. Copy `thimble-hollow/` (without `dev/`) to `snowphamtom/sequesteredyeti-site`, which serves the live site.

First time on a machine: `npm install`, and Python with Pillow. Set `CHROME=/path/to/chrome` if Chrome is somewhere unusual.

## Common additions
- **New pet:** add it to a pets file (`Pets.list` and `Pets.make`), then add one line to `PETS` in `shop.js`: `[tier, gadget type, gadget name, description]`. Types: scout, jam, lure, stun, bash, boost, all. The collection, packs, odds and tests pick it up.
- **New outfit, upgrade, boost or goal:** one line in `shop.js`. A new upgrade or boost also needs its effect in `game.js` (`up('id')`, `save.bag.id`) and a model in `Loot.item`.
- **New round type or room object:** `build()` in `game.js`.

## Rules that keep it safe to update
- Never rename a saved id (pets, upgrades, outfits) or the `thimble-hollow-1` storage key. Players' progress depends on them. New saved fields get a default in `save` at the top of `game.js`.
- Packs are bought only with coins earned by playing. No real money, and the odds shown in the shop come from the same numbers the game uses.
- No accounts, chat, ads or outside requests. The play record stays on the player's device.

## The improvement cycle
Play, then Pause > Play report for grown-ups > Copy. Read the report next to what the player says was boring or confusing, change one or two things, run the balance test, ship, and compare the next report.

Balance targets: knocked out in 10 to 20% of rounds, pet needs met over 50%, quit mid-round under 25%.
