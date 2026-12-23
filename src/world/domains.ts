/**
 * The 41 regions of the Sundered Orb. Edit freely: names, colours and text all
 * flow through to the globe, the index and the detail panel.
 *
 * Order matters only for placement: each region takes the next slot on a spiral
 * that runs from the north pole (first) to the south pole (last).
 */
export const TERRAINS = [
  "ice",
  "dunes",
  "jungle",
  "sea",
  "machine",
  "volcanic",
  "crystal",
  "city",
  "plains",
  "void",
] as const;

export type Terrain = (typeof TERRAINS)[number];

export interface Domain {
  id: string;
  name: string;
  ruler: string;
  terrain: Terrain;
  /** Shadow colour, then light colour. */
  colors: [string, string];
  lore: string;
}

const d = (
  name: string,
  ruler: string,
  terrain: Terrain,
  dark: string,
  light: string,
  lore: string,
): Domain => ({
  id: name.toLowerCase().replace(/[^a-z]+/g, "-"),
  name,
  ruler,
  terrain,
  colors: [dark, light],
  lore,
});

export const DOMAINS: Domain[] = [
  d("Hushcap", "Abbess Orrin Vael", "ice", "#6fa3bd", "#e8f5f6", "Sound freezes here before it lands. Each spring the monks thaw a winter of conversations and sort out who owes whom an apology."),
  d("Palefathom", "The Drowned Regent", "ice", "#3f7f9c", "#bfe3e6", "A frozen ocean with its waves still standing. Towns are cut into the crests, and nobody lights a fire in the troughs."),
  d("Lanternreach", "Warden Isolde Pyke", "city", "#2b3566", "#f3b64c", "Six months of night made this city rich in lamps. Its streets are named for the colour they burn."),
  d("Glassmere", "Tamsin of the Nine Panes", "crystal", "#4b6fae", "#c9e9f2", "The lake turned to glass in a single afternoon. Fish still hang in it, and scholars read the date from their scales."),
  d("Wolfsalt", "Jarl Edda Marrow", "plains", "#6d7a6a", "#c7cfae", "Salt flats patrolled by packs that answer to a horn no one admits to blowing."),
  d("Cogmoor", "The Ninth Foreman", "machine", "#7a4a2c", "#d99a4e", "A bog that grew gears. Farmers harvest bearings in autumn and oil the hedges before frost."),
  d("Verdigris", "Duchess Calla Thorne", "machine", "#2c6b62", "#7fc4a4", "A copper country gone green. Its army of statues has not moved in years, but the pigeons avoid it."),
  d("Emberwick", "Cinder-Mayor Joss", "volcanic", "#5b1f28", "#f0713a", "Everyone in Emberwick is a candle-maker, because the volcano under the town hall will not stop supplying wax."),
  d("Thistledown", "Queen Moth Araminta", "plains", "#7d5a8c", "#e0b3cf", "Purple grassland where the seeds are large enough to ride. Travel is free, and arrival is a matter of luck."),
  d("Quarrel", "Two kings, both named Bram", "city", "#7a2f3c", "#dd8a6b", "A capital split down one street by brothers who each inherited all of it. The bakery pays tax twice."),
  d("Tidelock", "Admiral Sunniva Roe", "sea", "#14506e", "#4fb3bf", "The tide came in on the day of the Sundering and never left. Its navy is anchored to church steeples."),
  d("Mosswarren", "The Many Badger", "jungle", "#274d33", "#8fb255", "Tunnels under a forest under a hill. Deeds are measured in depth, and the oldest families live nearest the core."),
  d("Saffron Waste", "Caliph of Kites", "dunes", "#b0622a", "#f4c451", "The dunes here are spice. Caravans cross in masks, and wars have started over a sneeze."),
  d("Ninebridge", "Tollkeeper Ansel Quill", "city", "#46536f", "#b9c0c7", "Nine bridges over a gap with no floor. A tenth is under construction from the other side by persons unknown."),
  d("Hollowlight", "Nobody, by election", "void", "#1b1538", "#7a5fc0", "A hole where a country should be. It sends an ambassador to every summit, and the chair is always warm afterwards."),
  d("Redmarrow", "Bonelord Hesk", "dunes", "#7c2a25", "#d9694a", "Canyons shaped like ribs. The people insist it is only rock, and keep it well fed."),
  d("Orchardine", "Mother Pell", "jungle", "#4a6a2a", "#e39a4f", "Every tree bears a different century of fruit. Eat with care, since last week's pears are vinegar and next week's are eggs."),
  d("Stormcradle", "The Thunder Nurse", "sea", "#2e3f63", "#8fa9c9", "Weather is born here and raised by hand. Hurricanes are not let out until they learn their names."),
  d("Pinnacle Row", "Architect Ludo Senn", "city", "#5c4a7d", "#e7a6a1", "Towers built too tall to fall over properly. The top floors have already leaned into the neighbours."),
  d("Brinewell", "Saint Oda the Pickled", "sea", "#1f6a5e", "#9ad6a8", "A sea so salty you can walk on it. Pilgrims do, slowly, and arrive well preserved."),
  d("Ashfall Parish", "Curate Nim Dower", "volcanic", "#43353f", "#b98a86", "Grey snow falls warm all year. Children here build ashmen, and some of them come home for supper."),
  d("Clockhaven", "Regulator Prim", "machine", "#5a5230", "#d8c05a", "The only region that agrees on the time. It charges the other forty for the answer."),
  d("Fennimore Deep", "The Lamprey Court", "sea", "#152f55", "#3f86b5", "A trench turned on its side by the Sundering. Its fish swim past the windows of the country next door."),
  d("Tanglewhite", "Gardener Io", "jungle", "#5d7f7a", "#e6ece0", "A forest with no colour in it. Painters are stopped at the border and searched."),
  d("Goldenrod", "Steward Hale Barley", "plains", "#9a7a22", "#f2dc75", "The breadbasket of the Orb, and well aware of it. Its scarecrows hold seats in parliament."),
  d("Shardholt", "Prince Kestrel IV to VII", "crystal", "#7a2f6e", "#ef9ac0", "Mirrored cliffs that reflect whoever stood there last. The prince was multiplied by accident and rules by majority."),
  d("Kilnmouth", "Potter-King Ode", "volcanic", "#7a3218", "#f29a4a", "The people are fired clay and proud of the glaze. A crack is a mark of honour when it is filled with gold."),
  d("Umberfen", "Reedwife Sabeth", "jungle", "#4b3f22", "#a99a4c", "Brown water, slow boats, long memories. The marsh returns everything dropped in it, eventually, to the wrong person."),
  d("The Long Table", "Host Everard", "plains", "#74502f", "#d8b07a", "One plateau, one table, one dinner that has gone on for eighty years. Leaving early is treason."),
  d("Violet Assize", "Judge Marguerite Null", "crystal", "#43307c", "#b79be6", "Law crystallised here, quite literally. Verdicts are mined, and precedent is heavy enough to need carts."),
  d("Rustharbour", "Captain Dray Collier", "machine", "#6a2f22", "#c9805a", "Ships arrive from worlds that no longer exist. The harbourmaster still asks for papers."),
  d("Sunken Choir", "Cantor Bellwether", "sea", "#235a72", "#86c9c0", "Drowned bells ring under the bay. Sailors steer by the harmony and fear the solo."),
  d("Mirage", "The Sultana of Almost", "dunes", "#b5784a", "#f7dcae", "It is always one dune further. Its citizens commute in by giving up."),
  d("Nettlecourt", "Sir Bracken Under", "jungle", "#2c5a48", "#b5cf4a", "Hedge-knights in the literal sense. The court is clipped twice a year and holds a grudge about it."),
  d("Duskmarket", "Broker Lazlo Finch", "city", "#3d2452", "#e88a5a", "A bazaar open only at sunset, which is why it is on wheels. You can buy a year here, second-hand."),
  d("Cinderglass", "Matron Vesper Coil", "volcanic", "#2d2230", "#d9455a", "Lava meets winter here and shatters. The whole country is a blade, and people walk accordingly."),
  d("Ghostacre", "The Last Census", "void", "#22384a", "#8fb7b0", "The population is four hundred, of whom twelve are living. Property law is the main industry."),
  d("Farrow Steppe", "Khatun Ilse Ironmare", "plains", "#5f6b2d", "#cdbf62", "Riders who refuse to dismount until the world is put back together. Their horses have opinions on this."),
  d("Snowblind", "Marshal Teodor Rime", "ice", "#7c8fc0", "#f0f0fa", "So bright that maps of it are drawn from memory. The border guards wear blindfolds and are never surprised."),
  d("Undernought", "The Quiet Engineer", "void", "#141d3a", "#4c7bb0", "A pit someone is still digging. Lights go down the shaft at night in good order, and other lights come up."),
  d("Lastingcold", "Empress Yrsa the Unmelted", "ice", "#4a86a8", "#d5eef2", "The southern cap, where the pieces were first pinned together. The pin is guarded, because it is loose."),
];
