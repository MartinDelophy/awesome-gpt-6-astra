// Each hint is [stable work ID, column, row].
// These are placements only. The catalog determines which works exist.
const opening = [
  ['work-325c473f4fbf5c9d', -2, -2],
  ['work-5331280bf2c17bc0', -1, -2],
  ['work-3e3efefd88c9642a', 0, -2],
  ['work-e91e92b60e022c09', 1, -2],
  ['work-715843b35825242e', 2, -2],
  ['work-73917f426305e14f', -2, -1],
  ['work-f08d8d1363c5b51d', -1, -1],
  ['work-a517c3d8c820fdc3', 0, -1],
  ['work-810d214dee6b54d7', 1, -1],
  ['work-8d3bc513b1d92814', 2, -1],
  ['work-c00d8a71a1131bc6', -2, 0],
  ['work-556cd54c798a76b8', -1, 0],
  ['work-cb563d0db550a8bb', 0, 0],
  ['work-5eabc52bad5e6332', 1, 0],
  ['work-0ad6a230579a6f4f', 2, 0],
  ['work-c22f3646c952cb2c', -2, 1],
  ['work-bb67cc33bdc5ca0c', -1, 1],
  ['work-40a06315c99ee523', 0, 1],
  ['work-30c18b650d38b52c', 1, 1],
  ['work-408289e9a62f6e58', 2, 1],
  ['work-34ce9c1c38500685', -2, 2],
  ['work-7254f5741294d9c5', -1, 2],
  ['work-c62c6173ab580cde', 0, 2],
  ['work-3fe2c50dccb0418b', 1, 2],
  ['work-da20d690180a4e62', 2, 2],
  ['work-899d5c56921df426', -3, 0],
  ['work-e51f794e36b620b5', 3, 0],
  ['work-70968b3cdaa7b2cd', -3, 1],
  ['work-99aca9285927965b', 3, 1],
  ['work-d6247e111b9d4b27', -3, -1],
  ['work-650130a4457d137d', 3, -1],
];

export const speeds = [1, 1.5, 2, 3];
export const defaultSpeed = 2;

export function parseSpeed(value) {
  const number = Number(value);
  return speeds.includes(number) ? number : defaultSpeed;
}

// Distances are in rows and columns, time is in seconds. Manual travel takes priority
// so autoplay never cancels a reverse wheel or drag gesture.
export function stepFlight(remaining, dt, speed, reduced) {
  if (!remaining) return { distance: 0.09 * speed * dt, remaining: 0 };
  const tail = reduced ? 0 : remaining * Math.exp(-11 * dt);
  if (Math.abs(tail) < 0.001) return { distance: remaining, remaining: 0 };
  return { distance: remaining - tail, remaining: tail };
}

export const wrap = (value, count) => ((value % count) + count) % count;

// Make one full vertical sweep reach every work, even as the catalog grows.
export function rowStride(count) {
  let stride = 11;
  while (count > 0) {
    let a = count,
      b = stride;
    while (b) [a, b] = [b, a % b];
    if (a === 1) break;
    stride++;
  }
  return stride;
}

export function orderCovers(works) {
  if (!works.length) return [];
  const stride = rowStride(works.length);
  const slots = new Array(works.length);
  const pool = new Map(works.map((w) => [w.id, w]));
  for (const [id, col, row] of opening) {
    const i = wrap(row * stride + col, works.length);
    if (!slots[i] && pool.has(id)) {
      slots[i] = pool.get(id);
      pool.delete(id);
    }
  }
  const rest = [...pool.values()].sort((a, b) => a.id.localeCompare(b.id));
  let next = 0;
  return Array.from(slots, (work) => work ?? rest[next++]);
}

export function measureSheet(width, height) {
  width = Math.max(width, 1);
  height = Math.max(height, 1);
  const dx = Math.max(width / 5.8, height / 6, Math.min(height / 3.1, width / 1.75));
  return { width, height, dx, dy: dx * 0.65, w: dx * 0.93, h: dx * 0.58 };
}

// Project a staggered sheet onto an inward curve. The center stays nearly
// planar, while the sides stretch horizontally and bow out toward the viewer.
function bend({ width, height }, x, y) {
  const u = Math.min(1, (Math.abs(x) * 2) / width);
  const v = Math.min(1.2, (Math.abs(y) * 2) / height);
  return [
    width / 2 + x * (1 + 0.45 * u * u - 0.051 * v * v),
    height / 2 + y * (1 + 0.28 * u * u + 0.045 * v * v),
  ];
}

// Homography of the four projected corners, in CSS column-major order.
// A real transformed button preserves browser hit-testing and normal images
// (including external covers) without a cross-origin canvas requirement.
export function tileMatrix(layout, x, y) {
  const { w, h } = layout;
  const [x0, y0] = bend(layout, x - w / 2, y - h / 2);
  const [x1, y1] = bend(layout, x + w / 2, y - h / 2);
  const [x2, y2] = bend(layout, x + w / 2, y + h / 2);
  const [x3, y3] = bend(layout, x - w / 2, y + h / 2);
  const sx = x0 - x1 + x2 - x3,
    sy = y0 - y1 + y2 - y3;
  const area = (x1 - x2) * (y3 - y2) - (x3 - x2) * (y1 - y2);
  const g = (sx * (y3 - y2) - sy * (x3 - x2)) / area;
  const k = (sy * (x1 - x2) - sx * (y1 - y2)) / area;
  return [
    (x1 - x0 + g * x1) / w,
    (y1 - y0 + g * y1) / w,
    0,
    g / w,
    (x3 - x0 + k * x3) / h,
    (y3 - y0 + k * y3) / h,
    0,
    k / h,
    0,
    0,
    1,
    0,
    x0,
    y0,
    0,
    1,
  ];
}

export function visibleTiles(layout, camera, stride, size, works = []) {
  const { width, height, dx, dy, w, h } = layout;
  const tiles = [];
  const cols = (width * 0.46 + w / 2) / dx;
  const gap = dy - h;
  const limit = height * 0.52;
  function frame(index) {
    const ratio = works[index % works.length]?.aspectRatio || w / h;
    const cardHeight = Math.min(w / ratio, w * 1.65);
    return { index, w: Math.min(w, cardHeight * ratio), h: cardHeight };
  }
  for (let col = Math.ceil(camera.x - cols); col <= camera.x + cols; col++) {
    const x = (col - camera.x) * dx;
    const offset = camera.y + (col % 2 ? 0.5 : 0);
    // Interpolate between real row centers so different image heights pack
    // without overlap or a jump as the camera crosses an integer row.
    const base = Math.floor(offset);
    const at = (row) => frame(wrap(col + row * stride, size));
    const pitch = (a, b) => Math.max(a.h, dx * 0.45) / 2 + Math.max(b.h, dx * 0.45) / 2 + gap;
    const first = at(base);
    const start = -(offset - base) * pitch(first, at(base + 1));
    for (const direction of [1, -1]) {
      let row = base,
        tile = first,
        y = start;
      while (direction * y - tile.h / 2 <= limit) {
        if ((direction === 1 || row !== base) && Math.abs(y) - tile.h / 2 <= limit) {
          const [cx, cy] = bend(layout, x, y);
          const focusable = cx >= 0 && cx < width && cy >= 0 && cy < height;
          tiles.push({ ...tile, x, y, focusable });
        }
        row += direction;
        const next = at(row);
        y += direction * pitch(tile, next);
        tile = next;
      }
    }
  }
  return tiles;
}
