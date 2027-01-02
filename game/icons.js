// Things are pictures, made by art/icons.py. Signs (arrows, close, the menu lines) and what is drawn on the map are flat shapes, 24 x 24.
const PICTURES = ['clean', 'dirty', 'product', 'respect', 'rob', 'crew', 'buildings', 'faction', 'shop', 'bonus', 'news', 'settings', 'weapons', 'vest', 'car', 'gym', 'target', 'lots', 'lights', 'walls', 'corners', 'tag'];
const PATHS = {
  trap: 'M12 3 1 12h3v9h6v-6h4v6h6v-9h3z',
  grow: 'M6 15h12l-2 7H8zM11 14V9C7 9 4 7 4 2c5 0 7 2 8 5 1-3 3-5 8-5 0 5-3 7-7 7v5z',
  front: 'M3 16l2-6h14l2 6v6h-3v-2H6v2H3zM7 12l-1 3h12l-1-3zM7 1c1 2 2 2.5 2 4a2 2 0 0 1-4 0c0-1.5 1-2 2-4zM12 1c1 2 2 2.5 2 4a2 2 0 0 1-4 0c0-1.5 1-2 2-4zM17 1c1 2 2 2.5 2 4a2 2 0 0 1-4 0c0-1.5 1-2 2-4z',
  stash: 'M3 3h18v17h-2v2h-3v-2H8v2H5v-2H3zM12 6.5a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM12 9a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z',
  workshop: 'M2 6h20v4c-4 0-7 2-7 5h3v4H6v-4h3c0-3-3-5-7-5z',
  deli: 'M3 2h18l2 7c0 3-4 3-5.5 1-1.5 2-4 2-5.5 0-1.5 2-4 2-5.5 0C5 12 1 12 1 9zM3 14h18v8h-7v-6h-4v6H3z',
  lookout: 'M12 5c5 0 9 4 11 7-2 3-6 7-11 7S3 15 1 12c2-3 6-7 11-7zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 10.5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3z',
  barber: 'M7 1h10v3H7zM8 5h8v2l-8 4zM16 9v4l-8 4v-4zM16 15v4H8zM7 20h10v3H7z',
  motel: 'M2 3h3v9h6V8h7c3 0 5 2 5 5v8h-3v-3H5v3H2zM8 7.5a2 2 0 1 1 0 4 2 2 0 0 1 0-4zM16.5 1l1 2.2 2.4.3-1.8 1.6.5 2.4-2.1-1.2-2.1 1.2.5-2.4-1.8-1.6 2.4-.3z',
  clinic: 'M9 2h6v7h7v6h-7v7H9v-7H2V9h7z',
  garage: 'M5 4h14l3 8v9h-4v-3H6v3H2v-9zM7 6.5L5.3 12h13.4L17 6.5zM4.5 14v2h3v-2zM16.5 14v2h3v-2z',
  club: 'M8 3l13-2v15a4 3.5 0 1 1-3-3.4V6.5L11 7.6V19a4 3.5 0 1 1-3-3.4z',
  dirty: 'M8 1h8l-2.5 5C18 8 20.5 13 20.5 17c0 4-2.5 6-8.5 6s-8.5-2-8.5-6c0-4 2.5-9 7-11z',
  product: 'M12 1l9 4-9 4-9-4zM2 7l9 4v12l-9-4zM22 7l-9 4v12l9-4z',
  menu: 'M2 4h20v4H2zM2 10h20v4H2zM2 16h20v4H2z',
  close: 'M5 2l7 7 7-7 3 3-7 7 7 7-3 3-7-7-7 7-3-3 7-7-7-7z',
  back: 'M15 2l4 4-6.5 6 6.5 6-4 4L5 12z',
  up: 'M12 1l11 12h-6v10H7V13H1z',
  pick: 'M10 22v-7L5 10v4H1V3h11v4H8l4 4 4-4h-4V3h11v11h-4v-4l-5 5v7z',   // one way or the other
  next: 'M9 2L5 6l6.5 6L5 18l4 4 10-10z',
};
export const shape = (id) => new Path2D(PATHS[id]);   // for drawing on the map
export const icon = (id) => (PICTURES.includes(id) ? `<img class="icon" src="icons/${id}.webp" alt="">`
  : `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="${PATHS[id]}"/></svg>`);
