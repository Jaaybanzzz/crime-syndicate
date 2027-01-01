// The canvas: camera, drag, pinch, wheel and tap. A scene says what to draw and how far you can go.
export const TX = 32, TY = 16;                                         // half a tile, in world pixels
export const iso = (x, y, z = 0) => [(x - y) * TX, -(x + y) * TY - z];
export const tile = (px, py) => [(px / TX - py / TY) / 2, (-py / TY - px / TX) / 2];

export function path(c, pts) {
  c.beginPath();
  pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
}
export const quad = (x, y, w, h, z = 0) => [iso(x, y, z), iso(x + w, y, z), iso(x + w, y + h, z), iso(x, y + h, z)];
export function fill(c, pts, colour) { path(c, pts); c.fillStyle = colour; c.fill(); }
// a box with its left side, right side and top
export function box(c, x, y, w, h, z0, z1, [left, right, top]) {
  fill(c, [iso(x, y, z0), iso(x, y + h, z0), iso(x, y + h, z1), iso(x, y, z1)], left);
  fill(c, [iso(x, y, z0), iso(x + w, y, z0), iso(x + w, y, z1), iso(x, y, z1)], right);
  fill(c, quad(x, y, w, h, z1), top);
}
export const outline = (x, y, w, h, z) => [iso(x, y), iso(x + w, y), iso(x + w, y, z), iso(x + w, y + h, z), iso(x, y + h, z), iso(x, y + h)];
export function inside(pts, px, py) {
  let hit = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[j];
    if ((ay > py) !== (by > py) && px < (bx - ax) * (py - ay) / (by - ay) + ax) hit = !hit;
  }
  return hit;
}

export function createStage(canvas) {
  const c = canvas.getContext('2d'), still = matchMedia('(prefers-reduced-motion: reduce)');
  const cam = { x: 0, y: 0, z: 1 }, fingers = new Map();
  let scene = null, w = 1, h = 1, dpr = 1, glide = null, grabbed = false, moved = 0, pinch = null, last = 0, before = null;   // before: how high the map was until reveal moved it

  const toWorld = (sx, sy) => [(sx - w / 2) / cam.z + cam.x, (sy - h / 2) / cam.z + cam.y];
  const toScreen = ([x, y]) => [(x - cam.x) * cam.z + w / 2, (y - cam.y) * cam.z + h / 2];
  const limit = () => {
    const [x0, y0, x1, y1] = scene.bounds();
    cam.z = Math.min(2.5, Math.max(Math.min(w / (x1 - x0), h / (y1 - y0), 1), cam.z));
    cam.x = Math.min(x1, Math.max(x0, cam.x));
    cam.y = Math.min(y1, Math.max(y0, cam.y));
  };
  function zoomAt(sx, sy, factor) {
    const before = toWorld(sx, sy);
    cam.z *= factor; limit();
    const after = toWorld(sx, sy);
    cam.x += before[0] - after[0]; cam.y += before[1] - after[1]; limit();
  }
  const fingerState = () => { const [a, b] = [...fingers.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) }; };

  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId, { x: e.offsetX, y: e.offsetY });
    glide = null;
    if (fingers.size === 1) { moved = 0; grabbed = scene.grab?.(toWorld(e.offsetX, e.offsetY)) ?? false; }
    if (fingers.size === 2) { pinch = fingerState(); grabbed = false; moved = 99; }
  };
  canvas.onpointermove = (e) => {
    const f = fingers.get(e.pointerId);
    if (!f) return;
    const dx = e.offsetX - f.x, dy = e.offsetY - f.y;
    f.x = e.offsetX; f.y = e.offsetY;
    moved += Math.hypot(dx, dy);
    if (fingers.size >= 2) {
      before = null;
      const now = fingerState();
      cam.x -= (now.x - pinch.x) / cam.z; cam.y -= (now.y - pinch.y) / cam.z;
      zoomAt(now.x, now.y, now.d / Math.max(1, pinch.d));
      pinch = now;
    } else if (grabbed) scene.drag(toWorld(f.x, f.y));
    else if (moved > 6) {
      before = null;
      cam.x -= dx / cam.z; cam.y -= dy / cam.z; limit();
      glide = { x: dx, y: dy, at: performance.now() };
    }
  };
  const up = (e) => {
    if (!fingers.delete(e.pointerId)) return;
    if (fingers.size) { glide = null; return; }
    if (e.type === 'pointerup' && moved <= 6) scene.tap(toWorld(e.offsetX, e.offsetY), [e.offsetX, e.offsetY]);
    if (glide && performance.now() - glide.at > 60) glide = null;
  };
  canvas.onpointerup = up; canvas.onpointercancel = up;
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); before = null; zoomAt(e.offsetX, e.offsetY, Math.exp(-e.deltaY * 0.0015)); }, { passive: false });

  function size() {
    dpr = Math.min(2, devicePixelRatio || 1); w = canvas.clientWidth || 1; h = canvas.clientHeight || 1;
    canvas.width = w * dpr; canvas.height = h * dpr;
    if (scene) limit();
  }
  new ResizeObserver(size).observe(canvas);

  function frame(now) {
    requestAnimationFrame(frame);
    if (!scene || now - last < 30) return;   // about 30 pictures a second is plenty, and kind to the battery
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (glide && !fingers.size) {
      cam.x -= glide.x / cam.z; cam.y -= glide.y / cam.z; limit();
      glide.x *= 0.88; glide.y *= 0.88;
      if (Math.hypot(glide.x, glide.y) < 0.4) glide = null;
    }
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.imageSmoothingQuality = 'high';   // the pictures are four times bigger than the map
    c.fillStyle = scene.back; c.fillRect(0, 0, canvas.width, canvas.height);
    c.setTransform(dpr * cam.z, 0, 0, dpr * cam.z, dpr * (w / 2 - cam.x * cam.z), dpr * (h / 2 - cam.y * cam.z));
    scene.draw(c, still.matches ? 0 : now / 1000, still.matches ? 0 : dt);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    scene.labels?.(c, toScreen, cam.z);
  }
  requestAnimationFrame(frame);

  return {
    show(next) {
      size();
      scene = next; glide = before = null; fingers.clear();
      const f = scene.start();
      Object.assign(cam, { x: f.x, y: f.y, z: Math.min(w / f.w, Math.max(200, h - 220) / (f.w / 2)) });   // 220: the bars at the top and bottom
      limit();
    },
    // moves the map up just enough that a point is not behind a panel of that height
    reveal(point, panel) {
      const under = toScreen(point)[1] - (h - panel - 50);
      if (under > 0) { before ??= cam.y; cam.y += under / cam.z; limit(); }
    },
    // and back again when the panel is gone, unless the player has moved the map since
    settle() { if (before !== null) { cam.y = before; before = null; limit(); } },
  };
}

// a small text plate, centred on x, bottom at y
export function plate(c, x, y, text, { colour = '#f8f0dc', back = '#17191bee', size = 13, bold = true, keep = false } = {}) {
  c.font = `${bold ? 700 : 400} ${size}px 'Courier Prime', monospace`;   // label tape, as the bars
  c.textAlign = 'center'; c.textBaseline = 'middle';
  const w = c.measureText(text).width + 12, h = size + 8;
  if (keep) x = Math.min(c.canvas.clientWidth - w / 2 - 6, Math.max(w / 2 + 6, x));   // stay on screen sideways
  c.fillStyle = back; c.beginPath(); c.roundRect(x - w / 2, y - h, w, h, 2); c.fill();
  c.fillStyle = '#ffffff30'; c.fillRect(x - w / 2, y - h, w, 1.5);
  c.fillStyle = colour; c.fillText(text, x, y - h / 2 + 1);
  return [x - w / 2, y - h, w, h];
}
