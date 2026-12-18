// Thimble Hollow economy: prices, upgrades, one-round boosts, outfits, goals. All coins are earned in play.
// This file is the game's content list: tune numbers or add pets, outfits and upgrades here.
window.Economy = {
  // rarity tiers, commonest first. n = relative supply, used directly as the odds
  TIERS: [['Common', '#bccdcc', 100000], ['Uncommon', '#f5795a', 10000], ['Rare', '#38d47c', 5000], ['Epic', '#4a8cec', 1000], ['Legendary', '#933ee0', 100], ['Exotic', '#ff2a2a', 50], ['Mythic', '#ff67e0', 10], ['Unique', '#ffd01f', 1]].map(([name, color, n]) => ({ name, color, n })),
  // id: [tier, gadget type, gadget name, what it does]. Models live in pets.js, pets_b.js, pets_c.js
  PETS: {
    mossfox: [0, 'scout', 'Sniff out', 'Shows every hiding spot and thief'], berryhog: [0, 'jam', 'Jam trap', 'Sticky jam slows thieves'],
    teasnail: [0, 'lure', 'Whistle', 'A kettle lures thieves away'], buttonowl: [0, 'stun', 'Big hoot', 'Stuns thieves nearby'],
    cloudram: [1, 'bash', 'Wall bash', 'Knocks a hole in the nearest wall'], embernewt: [1, 'boost', 'Hot feet', 'Super speed, and you can tag anyone'],
    puddlepup: [1, 'jam', 'Big splash', 'A wide puddle slows thieves'], gingermole: [1, 'bash', 'Cookie dig', 'Crumbles the nearest wall'],
    lanternmoth: [2, 'scout', 'Lantern glow', 'Lights up the whole house'], tidetortoise: [2, 'lure', 'Shell song', 'Thieves drift to the music'],
    frostlynx: [3, 'stun', 'Frost howl', 'Freezes thieves in a wide ring'], crystalcub: [3, 'bash', 'Crystal crash', 'Smashes a wall and stuns thieves'],
    aurorastag: [4, 'scout', 'Aurora trail', 'Lights everything and quickens your feet'], starwhale: [5, 'stun', 'Star song', 'Stuns every thief close by for ages'],
    sunwing: [6, 'boost', 'Sunburst', 'Blazing speed, and thieves are dazzled'], moonwyrm: [7, 'all', 'Moonrise', 'Reveals, freezes and speeds you up at once'] },
  PERK: 4, // percent extra coins banked, per tier of the equipped pet
  PACKS: { post: { name: 'Round gift', slots: [0], text: 'Free when you survive a round' }, standard: { name: 'Surprise pack', cost: 90, slots: [0, 0, 1], text: '3 pets, at least one Uncommon or better' }, deluxe: { name: 'Deluxe pack', cost: 320, slots: [1, 1, 2], text: '3 pets, all Uncommon or better, one Rare or better' } },
  PITY: 25, PITY_TIER: 3, // after this many pets below Epic, the next one is Epic or better
  DUP: [6, 12, 30, 90, 250, 400, 800, 2000], // coins for a repeat, which also grows the pet you have
  UPS: [ // permanent, bought level by level
    { id: 'heart', name: 'Extra heart', max: 2, cost: [150, 520], text: l => `Start each round with ${4 + l} hearts` },
    { id: 'magnet', name: 'Coin magnet', max: 3, cost: [60, 220, 600], text: () => 'Coins fly to you from further away' },
    { id: 'pocket', name: 'Deep pockets', max: 3, cost: [90, 260, 640], text: l => `Lose only ${30 - l * 10}% of your pouch when knocked out` },
    { id: 'boots', name: 'Quick boots', max: 3, cost: [100, 300, 720], text: () => 'Run 4% faster' },
    { id: 'spring', name: 'Dash springs', max: 3, cost: [80, 240, 620], text: () => 'Dash again sooner' },
    { id: 'charger', name: 'Gadget charger', max: 3, cost: [90, 280, 680], text: () => 'Gadget recharges faster' }],
  BOOSTS: [ // used up in the next round
    { id: 'shield', name: 'Shield charm', cost: 30, text: 'Blocks the first hit' },
    { id: 'clover', name: 'Lucky clover', cost: 45, text: 'Every coin counts double' },
    { id: 'hourglass', name: 'Hourglass', cost: 25, text: '15 more seconds' },
    { id: 'spyglass', name: 'Spyglass', cost: 20, text: 'See everything for the first 10 seconds' }],
  WEAR: [
    { id: 'classic', name: 'Village classic', cost: 0 },
    { id: 'berry', name: 'Berry cap', cost: 120, look: { coat: '#c2316e', scarf: '#ffd166', hat: '#7b2cbf', style: 'cap' } },
    { id: 'acorn', name: 'Acorn scout', cost: 220, look: { coat: '#4f8f3a', scarf: '#f4a259', hat: '#8a5a2b', style: 'helmet' } },
    { id: 'bear', name: 'Cocoa cub', cost: 350, look: { coat: '#a9693c', scarf: '#7fdfe0', hat: '#a9693c', style: 'ears' } },
    { id: 'star', name: 'Stargazer', cost: 550, look: { coat: '#2f4bb8', scarf: '#ffc83d', hat: '#33308a', style: 'wizard' } },
    { id: 'royal', name: 'Snow royal', cost: 900, look: { coat: '#f4f0ff', scarf: '#d1495b', hat: '#ffc83d', style: 'crown' } }],
  DECOR: ['Floor lamp', 'Big plant', 'Fish tank', 'Trinket shelf', 'Gramophone', 'Rocking toy'], decorCost: i => 50 + i * 35,
  GOALS: [['saved', 'Rescue snowcaps'], ['tagged', 'Tag thieves'], ['smashed', 'Smash furniture'], ['cared', 'Look after your pet'], ['chests', 'Open treasure chests'], ['doors', 'Leave by the door'], ['opened', 'Open pets']],
  target: l => [5, 15, 35, 70, 120, 200, 320, 500][l] ?? 500 + (l - 7) * 250, prize: l => 20 + l * 15
};
