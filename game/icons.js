// Flat placeholder icons, 24 x 24.
const PATHS = {
  trap: 'M12 3 1 12h3v9h6v-6h4v6h6v-9h3z',
  grow: 'M6 15h12l-2 7H8zM11 14V9C7 9 4 7 4 2c5 0 7 2 8 5 1-3 3-5 8-5 0 5-3 7-7 7v5z',
  front: 'M3 16l2-6h14l2 6v6h-3v-2H6v2H3zM7 12l-1 3h12l-1-3zM7 1c1 2 2 2.5 2 4a2 2 0 0 1-4 0c0-1.5 1-2 2-4zM12 1c1 2 2 2.5 2 4a2 2 0 0 1-4 0c0-1.5 1-2 2-4zM17 1c1 2 2 2.5 2 4a2 2 0 0 1-4 0c0-1.5 1-2 2-4z',
  stash: 'M3 3h18v17h-2v2h-3v-2H8v2H5v-2H3zM12 6.5a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM12 9a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z',
  clean: 'M1 6h22v12H1zM12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM4 10.5h2v3H4zM18 10.5h2v3h-2z',
  dirty: 'M8 1h8l-2.5 5C18 8 20.5 13 20.5 17c0 4-2.5 6-8.5 6s-8.5-2-8.5-6c0-4 2.5-9 7-11z',
  product: 'M12 1l9 4-9 4-9-4zM2 7l9 4v12l-9-4zM22 7l-9 4v12l9-4z',
  weapons: 'M1 5h21v6h-8l-1 4H9l-2 7H2l2.5-11H1z',
  respect: 'M2 6l5.5 5L12 3l4.5 8L22 6l-2 15H4z',
  crew: 'M8.5 3a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9zM0 22c0-5 3-8.5 8.5-8.5S17 17 17 22zM16 4a4 4 0 1 1-.5 8c1.5-2.5 1.5-5.5.5-8zM18 14c4 .5 6 3.5 6 8h-4.5c0-3.5-.5-6-1.5-8z',
  rob: 'M12 1c5.5 0 9 4 9 10v12H3V11C3 5 6.5 1 12 1zM6 8.5v5.5h12V8.5zM7.5 10h3.5v2.5H7.5zM13 10h3.5v2.5H13z',
  menu: 'M2 4h20v4H2zM2 10h20v4H2zM2 16h20v4H2z',
  buildings: 'M2 22V8h7V2h13v20h-7v-5h-3v5zM5 11v3h3v-3zM5 16v3h3v-3zM12 5v3h3V5zM17 5v3h3V5zM12 10v3h3v-3zM17 10v3h3v-3z',
  faction: 'M5 1h3v2h13l-4 5 4 5H8v10H5z',
  shop: 'M1 2h4l1 3h17l-3 11H7L3.5 5H1zM8.5 18a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM17.5 18a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5z',
  bonus: 'M2 7h20v5H2zM3.5 13.5h7.5V22H3.5zM13 13.5h7.5V22H13zM12 6C9 6 6 5 6 3s4-2 6 1c2-3 6-3 6-1s-3 3-6 3z',
  news: 'M2 3h16v16h4V8h-2V6h4v13c0 1.5-1 2-2 2H4c-1 0-2-.5-2-2zM5 6v5h10V6zM5 13v2h10v-2zM5 16.5v2h10v-2z',
  settings: 'M2 5h9v3H2zM17 5h5v3h-5zM12 3h4v7h-4zM2 16h4v3H2zM12 16h10v3H12zM7 14h4v7H7z',
  close: 'M5 2l7 7 7-7 3 3-7 7 7 7-3 3-7-7-7 7-3-3 7-7-7-7z',
  back: 'M15 2l4 4-6.5 6 6.5 6-4 4L5 12z',
  up: 'M12 1l11 12h-6v10H7V13H1z',
  next: 'M9 2L5 6l6.5 6L5 18l4 4 10-10z',
};
export const shape = (id) => new Path2D(PATHS[id]);   // for drawing on the map
export const icon = (id) => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="${PATHS[id]}"/></svg>`;
