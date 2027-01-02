// The guided start. Each step waits for done(), and only its target can be pressed meanwhile.
// menu is where the target is; main.js leads the player there first.
import * as R from './rules.js?v=1798874928';
const wait = (s, text) => (R.freeHands(s).length ? text : 'Building. This takes a few seconds.');
export const GUIDE = [
  { menu: 'b-grow', target: '#b-grow .up', text: (s) => wait(s, 'An empty trap house, $500, and Toolbox Manny, your right hand. Have him build a Grow House to make product.'), done: (s) => s.lvl.grow > 0 },
  { menu: 'b-front', target: '#b-front .up', text: (s) => wait(s, 'Product is coming in. Now build a Car Wash, so you can clean your money.'), done: (s) => s.lvl.front > 0 },
  { menu: 'b-grow', target: '#b-grow .act', text: () => 'Sell your product. Buyers pay in dirty cash.', done: (s) => s.res.dirty > 0 },
  { menu: 'b-front', target: '#b-front .act', text: () => 'Dirty cash can be stolen, and it does not pay for buildings. Put it in the Car Wash.', done: (s) => s.res.dirty < 1 },
  { menu: 'b-stash', target: '#b-stash .up', text: (s) => wait(s, 'The Car Wash makes it clean. Now build a Safehouse, so you can hold more.'), done: (s) => s.lvl.stash > 0 },
  { menu: 'gang-bus', target: '#gang .act', text: () => 'Time to take from someone else. Rob Bus Stop Bandits, a simulated gang.', done: (s) => s.res.respect > 0 },
  { menu: 'revenge', target: '#revenge .act', text: (s, haul) => `You won! But they came right back and took ${haul(s.grudges.bus)}. Your crew is rested, just this once. Hit back.`, start: (s) => R.raid(s, 'bus'), done: (s) => !s.grudges.bus },
  { menu: 'b-front', target: '#b-front .act', text: () => 'Paid back. Now wash your dirty cash before another gang comes for it.', done: (s) => s.res.dirty < 1 },
];
export const GUIDE_END = 'That is the whole game: grow, sell, wash, rob. Next goal: $1,500 clean cash for Trap House Lv. 2, which opens two new buildings. Robbing gets you there faster than selling alone. More right hands means more upgrades at once: tap their faces at the top. From Lv. 2 on, gangs can rob you too. Every day there is something new under Menu, then Today.';

export function moveGuide(s) {
  while (s.guide !== null && GUIDE[s.guide].done(s)) {
    s.guide = s.guide + 1 < GUIDE.length ? s.guide + 1 : null;
    if (s.guide !== null) GUIDE[s.guide].start?.(s);
  }
}
