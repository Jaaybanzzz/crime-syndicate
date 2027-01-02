// Who the 18 characters are. All invented. Their looks are made by map/art/cast.py and faces.py.
// bonus, pros, cons and skills are [text, what it changes, by how much]; 0.1 means 10% more. rules.js counts them (edge and bossEdge).
// A gang boss has no skill tree in the game: their trees and signature skills are only an idea for later.
export const EFFECTS = {
  attack: 'strength on a robbery', guard: 'defence of the block', loot: 'loot from a robbery', back: 'crew back at once', heal: 'speed the crew rests',
  make: 'product made', wash: 'cash washed', sell: 'price for product', store: 'room in the safehouse', respect: 'respect earned', cost: 'price of upgrades',
  risk: 'chance that soldiers get hurt or caught', guns: 'weapons made', earn: 'clean cash from your fronts', rooms: 'dirty cash from the Motel',
};
// Five trees that all characters share. A character learns from two of them, and ends in a signature skill of their own.
export const TREES = {
  muscle: { name: 'Muscle', skills: [['Heavy Hands', 'attack', 0.05], ['Hold the Door', 'guard', 0.08], ['First One In', 'attack', 0.1], ['Nobody Moves', 'guard', 0.15]] },
  shadow: { name: 'Shadow', skills: [['Soft Shoes', 'back', 0.1], ['Know the Exits', 'heal', 0.1], ['Lights Out', 'attack', 0.08], ['Never Here', 'back', 0.25]] },
  hustle: { name: 'Hustle', skills: [['Smooth Talk', 'sell', 0.05], ['Deep Pockets', 'loot', 0.08], ['Friends Everywhere', 'respect', 0.15], ['Name Your Price', 'sell', 0.15]] },
  books:  { name: 'Books', skills: [['Two Ledgers', 'wash', 0.08], ['False Wall', 'store', 0.1], ['Bulk Rate', 'cost', -0.05], ['Clean as Snow', 'wash', 0.2]] },
  works:  { name: 'Works', skills: [['Good Tools', 'make', 0.05], ['Night Shift', 'make', 0.1], ['Built to Last', 'guard', 0.08], ['Around the Clock', 'make', 0.2]] },
};
export const CHARACTERS = {
  // ---- your capos
  brass: {
    name: 'Mika Brass', role: 'Enforcer', look: 'Hard', line: 'You can move. Or you can be moved.',
    story: 'Mika fought for money in a car park behind the brass foundry and lost once. The scar on the cheek is from that night. The braids are tied up high since then so nobody can grab them, and every gold ring in them is a fight won.',
    bonus: ['Hits 25% harder', 'attack', 0.25], pros: [['Rivals think twice: better defence at home', 'guard', 0.1]], cons: [['Feared, not liked: less respect', 'respect', -0.2], ['Breaks things: a little less loot', 'loot', -0.1]],
    trees: ['muscle', 'works'], signature: ['Brass Rain', 'Once every 24 hours, a robbery hits twice as hard.'],
  },
  fingers: {
    name: 'Sal Fingers', role: 'Thief', look: 'Fly', line: 'I never stole a thing. Things like me.',
    story: 'Sal has lifted watches since the days you had to wind them. The pale suit is so people look at the suit, the amber glasses hide where the eyes go, and the toothpick has opened eleven safes. The little spade under the eye was a lost bet.',
    bonus: ['Takes 50% more loot', 'loot', 0.5], pros: [['Knows every buyer: better prices', 'sell', 0.1]], cons: [['Not a fighter: weaker on a robbery', 'attack', -0.15], ['Old bones: the crew rests longer', 'heal', -0.1]],
    trees: ['hustle', 'books'], signature: ['Sticky Fingers', 'A lost robbery still brings home a little loot.'],
  },
  echo: {
    name: 'Echo', role: 'Hit man', look: 'Clean cut', line: '...',
    story: 'Echo does one job, once, in a black suit, and is home before the streetlights notice. The hair turned silver in one winter that Echo does not talk about. The thin scar came from the only one who ever heard footsteps.',
    bonus: ['Brings half the crew straight back', 'back', 0.5], pros: [['Patient: the crew is ready sooner', 'heal', 0.15]], cons: [['Travels light: less loot', 'loot', -0.2], ['Nobody saw it: less respect', 'respect', -0.25]],
    trees: ['shadow', 'muscle'], signature: ['Gone Already', 'When a robbery fails, nobody is caught: the whole crew comes straight back.'],
  },
  // ---- the gang bosses
  quiet: {
    name: 'Mother Vance', role: 'Godmother', look: 'Stunning', line: 'Sit down, dear. This will only take a minute.',
    story: 'Mother Vance buried three husbands and kept three businesses. The pearls are one for every year on top. She has never raised her voice, and the whole city goes silent to hear what she says.',
    bonus: ['Every favour counts double: much more respect', 'respect', 0.5], pros: [['Old money: more room to keep it', 'store', 0.2], ['Judges come to dinner: washes faster', 'wash', 0.1]], cons: [['Never in a hurry: the crew returns slowly', 'heal', -0.2], ['Only the best: upgrades cost more', 'cost', 0.1]],
    trees: ['books', 'hustle'], signature: ['Silence', 'Once a day, no gang in the city dares to rob you for an hour.'],
  },
  velvet: {
    name: 'Silk Okafor', role: 'Hustler', look: 'Fly', line: 'If you have to ask the price, I already raised it.',
    story: 'Silk sold umbrellas in the rain at nine and the rain itself at nineteen. The plum suit is cut new every month, the gold frames are tinted so nobody reads a bluff, and the waves take longer to brush than most deals take to close.',
    bonus: ['Sells for 25% more', 'sell', 0.25], pros: [['Everybody wants in: more respect', 'respect', 0.15]], cons: [['Will not risk the suit: weaker on a robbery', 'attack', -0.15], ['Expensive taste: upgrades cost more', 'cost', 0.08]],
    trees: ['hustle', 'books'], signature: ['Velvet Rope', 'Product sells at the best price for an hour after every robbery won.'],
  },
  dock: {
    name: 'Anchor Ruiz', role: 'Smuggler', look: 'Hard', line: 'What ship?',
    story: 'Ruiz unloaded other people\'s boxes for twelve years before opening one. A snapped chain split the brow and left that line down the cheek; Ruiz finished the shift. The anchor on the neck says the same as the handshake: this does not move.',
    bonus: ['Very hard to rob', 'guard', 0.3], pros: [['A warehouse behind every warehouse: more room', 'store', 0.15]], cons: [['Slow to start: the crew returns slowly', 'heal', -0.15], ['Big trucks, small alleys: fewer come straight back', 'back', -0.1]],
    trees: ['muscle', 'books'], signature: ['Dead Weight', 'The first raid of the day on your block always fails.'],
  },
  ninth: {
    name: 'Big Delroy', role: 'Union boss', look: 'Hard', line: 'You want it built? You want it to stay up?',
    story: 'Delroy built half of Ninth Street and can take it down with a phone call. The hard hat is real, the chain was a gift from a very sorry contractor, and the stitches are from a strike that got settled in one evening.',
    bonus: ['Makes 25% more product', 'make', 0.25], pros: [['His people build it: cheaper upgrades', 'cost', -0.1], ['Two hundred friends: better defence', 'guard', 0.1]], cons: [['Everybody hears him coming: fewer come straight back', 'back', -0.2], ['Pays by the book: washes slower', 'wash', -0.1]],
    trees: ['works', 'muscle'], signature: ['Walkout', 'Stops one rival gang from growing for a whole day.'],
  },
  glass: {
    name: 'Chandelier', role: 'Con artist', look: 'Stunning', line: 'Darling, you gave it to me. Do you not remember?',
    story: 'She walked into Glass Avenue as somebody\'s guest and owns the building now. Every stone she wears was a present from a man who thought he was the only one. They look at the sparkle and never at the hands.',
    bonus: ['Takes 30% more loot', 'loot', 0.3], pros: [['Rooms go quiet: more respect', 'respect', 0.2]], cons: [['Made of glass: easier to rob', 'guard', -0.2], ['Leaves the lifting to others: less product', 'make', -0.1]],
    trees: ['hustle', 'shadow'], signature: ['Shatter', 'When you are robbed, the robber loses as much as they took.'],
  },
  mercer: {
    name: 'Deacon Pike', role: 'Hit man', look: 'Clean cut', line: 'I already said a prayer for you.',
    story: 'Pike ran the soup kitchen at Saint Mercer by day and its collections by night. The collar is pressed every morning, the beard is trimmed with a ruler, and there is always a seat kept free in the back row. Nobody wants it.',
    bonus: ['Hits 20% harder', 'attack', 0.2], pros: [['Always forgiven: the crew is ready sooner', 'heal', 0.15], ['The collection plate: washes faster', 'wash', 0.1]], cons: [['Takes only what is owed: less loot', 'loot', -0.2], ['Will not sell to everyone: lower prices', 'sell', -0.1]],
    trees: ['muscle', 'shadow'], signature: ['Last Rites', 'Revenge always works, once a day.'],
  },
  night: {
    name: 'Three A.M.', role: 'Hit woman', look: 'Clean cut', line: 'You are awake. That is unfortunate.',
    story: 'Nobody knows the name, only the time. The fringe is cut straight with a blade, the suit has no labels, and the glasses stay on because the last person who saw those eyes described them very well. Once.',
    bonus: ['Brings 40% of the crew straight back', 'back', 0.4], pros: [['Works while you sleep: hits a little harder', 'attack', 0.1]], cons: [['Sleeps all day: less product', 'make', -0.15], ['No face, no fame: less respect', 'respect', -0.2]],
    trees: ['shadow', 'muscle'], signature: ['The Hour', 'Between midnight and six your robberies hit much harder.'],
  },
  eastline: {
    name: 'Tolls Marchetti', role: 'Old-school gangster', look: 'Hard', line: 'This road? Always been a toll road.',
    story: 'Marchetti put a chair in the middle of Eastline thirty years ago and asked for a dollar. The chair is still there and the dollar is not. The split lip was a driver who did not stop; the gold was the next one, who did.',
    bonus: ['Washes 25% more', 'wash', 0.25], pros: [['Everybody pays on the way out: more loot', 'loot', 0.1]], cons: [['Never leaves the chair: fewer come straight back', 'back', -0.15], ['Set in his ways: less product', 'make', -0.1]],
    trees: ['books', 'muscle'], signature: ['Exact Change', 'Takes a small cut of everything the gangs near you rob.'],
  },
  copper: {
    name: 'Penny Lowe', role: 'Bookkeeper', look: 'Stunning', line: 'You are four dollars short. We can start with the left hand.',
    story: 'Penny can look at a pile of cash and tell you what is missing. She kept the books for the Copper Hill Boys for a year, showed them what they were losing, and was running them by spring. The freckles and the smile make people round up in her favour.',
    bonus: ['Upgrades cost 15% less', 'cost', -0.15], pros: [['Not a coin out of place: more room', 'store', 0.15], ['Two sets of books: washes faster', 'wash', 0.1]], cons: [['Counts before she hits: weaker on a robbery', 'attack', -0.2], ['Easy to underestimate: easier to rob', 'guard', -0.05]],
    trees: ['books', 'works'], signature: ['To the Penny', 'Dirty cash over your limit is not lost, it waits for you.'],
  },
  rust: {
    name: 'Uncle Hinge', role: 'Mechanic', look: 'Hard', line: 'I have got socks older than your gang.',
    story: 'Hinge rode in with a club that no longer exists and buried every one of them. There is a wing beside one eye and a scar through the brow on the same side: one from a friend, one from the road. Anything with an engine starts when he looks at it.',
    bonus: ['Makes 20% more product', 'make', 0.2], pros: [['Welded shut: better defence', 'guard', 0.15]], cons: [['Up at noon: the crew returns slowly', 'heal', -0.2], ['Trusts no banks: washes slower', 'wash', -0.15]],
    trees: ['works', 'muscle'], signature: ['Old Iron', 'A building that is being upgraded keeps working.'],
  },
  lantern: {
    name: 'Wick Tran', role: 'Firebug', look: 'Hard', line: 'Smell that? That is the good part.',
    story: 'Wick grew up over a lantern shop that burned down with the whole row. The burn on the jaw is from going back in for the neighbours. The flames on the neck came later, and so did the part where Wick started to enjoy it.',
    bonus: ['Hits 20% harder', 'attack', 0.2], pros: [['They still talk about it: more respect', 'respect', 0.15]], cons: [['Some of it burns: less loot', 'loot', -0.25], ['Sparks at home too: less room', 'store', -0.1]],
    trees: ['muscle', 'works'], signature: ['Slow Burn', 'A gang you robbed defends badly for the next two hours.'],
  },
  low: {
    name: 'Barnacle', role: 'Smuggler queen', look: 'Stunning', line: 'The sea gave me back. It did not want the trouble.',
    story: 'Her boat went down off the Low Tide with everybody on it, and three days later she walked into the bar and ordered for all of them. The sea kept one eye and turned her hair to silver. She wears both losses like jewellery.',
    bonus: ['A hidden cove: 30% more room', 'store', 0.3], pros: [['Knows the tides: more come straight back', 'back', 0.15]], cons: [['Only moves at high tide: less product', 'make', -0.1], ['One eye on the door: a little easier to rob', 'guard', -0.1]],
    trees: ['shadow', 'books'], signature: ['Washed Ashore', 'Part of what was robbed from you comes back with the tide.'],
  },
  corner: {
    name: 'Two-for-One', role: 'Hustler', look: 'Fly', line: 'Buy one, get one. No, you already bought one.',
    story: 'She started with one corner store and a sign that said two for one. Nobody ever worked out what the second one was, and they kept coming back to ask. Two pairs of glasses, two phones, two prices, and hair you can see from two blocks away.',
    bonus: ['Sells for 20% more', 'sell', 0.2], pros: [['Always two deliveries: more product', 'make', 0.1]], cons: [['Talks to everybody: easier to rob', 'guard', -0.15], ['Gives some away: a little less room', 'store', -0.05]],
    trees: ['hustle', 'works'], signature: ['Second One Free', 'Now and then an upgrade gives two levels for the price of one.'],
  },
  stoop: {
    name: 'Lil Banister', role: 'Hustler', look: 'Fly', line: 'I am only on the first step. Look how high it is already.',
    story: 'Banister ran errands from the same stoop for ten years and remembered every name and every door. The stairs beside the eye are the plan, the crown on the neck is the end of it. Gold for the first good month, silver for the first bad one.',
    bonus: ['Quick feet: the crew is ready 25% sooner', 'heal', 0.25], pros: [['The whole block waves: more respect', 'respect', 0.1]], cons: [['Still learning: weaker on a robbery', 'attack', -0.1], ['One small room: less room', 'store', -0.15]],
    trees: ['hustle', 'shadow'], signature: ['Next Step Up', 'Learns skills for less than anybody else.'],
  },
  bus: {
    name: 'Transfer', role: 'Getaway driver', look: 'Hard', line: 'Doors are closing.',
    story: 'Transfer drove the night bus until the night it did not stop. Nobody has a photo without the bandana, only the eyes, the notch in the brow and the arrow that points to the way out. Here one stop, gone the next.',
    bonus: ['Brings 30% of the crew straight back', 'back', 0.3], pros: [['Always on time: the crew is ready sooner', 'heal', 0.15]], cons: [['Only what fits on the bus: less loot', 'loot', -0.15], ['Never stays: weaker at home', 'guard', -0.15]],
    trees: ['shadow', 'works'], signature: ['Last Stop', 'You can call a crew back before the robbery is rolled.'],
  },
};
// Your right hands. Every upgrade is a job for one of them. Each has a trade, and is faster at it: does is what belongs to that trade.
// respect and cost (dirty cash) are what it takes before they work for you.
export const HANDS = {
  toolbox: {
    name: 'Toolbox Manny', role: 'Builder', does: ['trap', 'stash', 'workshop', 'garage', 'weapon', 'vest', 'car', 'lights', 'walls'], trade: 'the Trap House, the Safehouse, the Gun Workshop, the Garage, all gear, the street lights and the walls', respect: 0, cost: 0, line: 'Measure twice. Ask nobody.',
    story: 'Manny fixed your first door after you kicked it in, and never left. Every wall he builds has a space behind it that is not on any drawing.',
  },
  suds: {
    name: 'Auntie Suds', role: 'Runs the businesses', does: ['grow', 'front', 'deli', 'barber', 'motel', 'club', 'corners'], trade: 'the Grow House, the Car Wash, the Corner Store, the Barber Shop, the Motel, the Club and the corner boys', respect: 10, cost: 600, line: 'Dirty comes in. Clean goes out. Wipe your feet.',
    story: 'She ran three laundries and a flower shop, and the tax man still sends her a card every winter. The gold glasses come off when somebody is about to be let go.',
  },
  coach: {
    name: 'Coach Ito', role: 'Trainer', does: ['brass', 'fingers', 'echo', 'clinic', 'lookout', 'gym', 'range'], trade: 'your capos, crew training, the Clinic and the Lookout', respect: 30, cost: 4000, line: 'Again.',
    story: 'Ito trained two champions and one man who had to leave the country. His gym has no name on the door and no clock on the wall.',
  },
};
// Named soldiers go along on robberies, on top of the crew. One trait each, and it grows with their rank.
export const SOLDIERS = {
  bishop: { name: 'Tiny Bishop', trait: ['attack', 0.08], respect: 0, cost: 300, line: 'I knock once.', story: 'Bishop used to carry pianos up stairs alone. Doors turned out to be easier, and nobody tips you for a piano.' },
  pockets: { name: 'Pockets Lin', trait: ['loot', 0.08], respect: 15, cost: 900, line: 'Is this yours? It was.', story: 'Lin sews every jacket herself, with eleven pockets nobody else can find. All eleven are full on the way home.' },
  skates: { name: 'Skates Marlow', trait: ['back', 0.06], respect: 30, cost: 2000, line: 'Already gone. Keep up.', story: 'Skates knows every alley, ramp and fire escape in the city, because every one of them has hurt at least once.' },
  stitch: { name: 'Stitch Amara', trait: ['risk', -0.2], respect: 60, cost: 5000, line: 'Hold still. I said still.', story: 'Amara patched up racehorses for twenty years. People complain more, but they also pay more.' },
  choir: { name: 'Choirboy', trait: ['respect', 0.2], respect: 100, cost: 10000, line: 'Forgive me. Or don’t.', story: 'Choirboy sang every Sunday until the collection plate came up short. The voice still opens doors, and everybody tells the story afterwards.' },
  anvil: { name: 'Anvil Kosta', trait: ['attack', 0.12], respect: 200, cost: 25000, line: 'Hit me first. Go on.', story: 'Kosta shod horses, then bent bars for strongman shows, then got tired of clapping. Nothing that swings has ever moved her.' },
};
// What each gang writes on a wall: the word, the kind of letters, and the colours of the fill, the line and what is behind it (side/tag.html, world.js).
export const TAGS = {
  quiet: ['QUIET', 'sharp', '#d9d3c4', '#14131a', '#8e7cc3'],   velvet: ['VELVET', 'sharp', '#8a4fd6', '#14131a', '#e8c46a'], dock: ['DOCK KINGS', 'sharp', '#3f7fb5', '#14131a', '#e9e2cc'],
  ninth: ['NINTH', 'bubble', '#4f9a6b', '#14131a', '#f6f3ea'],  glass: ['GLASS', 'sharp', '#58d8e4', '#1b3a5a', '#f6f3ea'],   mercer: ['ST MERCER', 'sharp', '#c9ccd4', '#14131a', '#a3271b'],
  night: ['3 AM', 'bubble', '#4a55d8', '#14131a', '#ffc21a'],   eastline: ['EASTLINE', 'hand', '#ff9a4d', '#14131a', '#f6f3ea'], copper: ['COPPER', 'bubble', '#d6893a', '#14131a', '#f6f3ea'],
  rust: ['RUST', 'sharp', '#c9502f', '#14131a', '#e9e2cc'],     lantern: ['WICK', 'hand', '#ffc21a', '#14131a', '#e0281f'],   low: ['LOW TIDE', 'hand', '#a9e6d6', '#14131a', '#f6f3ea'],
  corner: ['2 FOR 1', 'bubble', '#a8d63a', '#14131a', '#f6f3ea'], stoop: ['STOOP', 'bubble', '#9a5cff', '#14131a', '#ffc21a'], bus: ['LAST BUS', 'sharp', '#2fb8c9', '#14131a', '#e9e2cc'],
};
