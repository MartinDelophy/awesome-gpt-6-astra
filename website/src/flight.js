// The opening shot is art-directed. These are placement hints for real covers,
// never records: removed works disappear and every new work joins the flight.
// Stable ID, center at rest (viewport fractions), aspect ratio, crop X and zoom.
const opening = [
  ['899d5c56921df426', 0.49, 0.826, 1.51, 51, 1.2], // FLOP CLUB
  ['cb563d0db550a8bb', 0.704, 0.302, 0.79, 50, 1.05], // 星夜漫步
  ['5eabc52bad5e6332', 0.286, 0.226, 1.04, 71, 1.14],
  ['40a06315c99ee523', 0.137, 0.594, 0.76, 51, 1.1],
  ['c00d8a71a1131bc6', 0.897, 0.626, 1.32, 49, 1.25],
  ['810d214dee6b54d7', 0.342, 0.67, 0.78, 52, 1.3],
  ['5331280bf2c17bc0', 0.49, 0.165, 1, 52, 1.18],
  ['f08d8d1363c5b51d', 0.717, 0.749, 1.35, 46, 1.2],
  ['556cd54c798a76b8', 0.344, 0.417, 0.8, 77, 1.36],
  ['3e3efefd88c9642a', 0.797, 0.48, 0.7, 51, 1.12],
  ['a517c3d8c820fdc3', 0.186, 0.377, 1.5, 47, 1.13],
  ['8e20270f91204ca2', 0.57, 0.326, 0.87, 8, 1.12],
  ['73917f426305e14f', 0.27, 0.802, 1.05, 50, 1.13],
  ['715843b35825242e', 0.606, 0.655, 0.82, 78, 1.2],
  ['325c473f4fbf5c9d', 0.408, 0.292, 1.45, 50, 1.2],
  ['bb67cc33bdc5ca0c', 0.68, 0.53, 0.71, 51, 1.08],
  ['99aca9285927965b', 0.263, 0.528, 1.37, 51, 1.12],
  ['408289e9a62f6e58', 0.465, 0.374, 0.83, 47, 1.14],
  ['7254f5741294d9c5', 0.42, 0.596, 1, 50, 1.1],
  ['eba8fe747d58b3de', 0.559, 0.748, 0.8, 16, 1.07],
  ['e91e92b60e022c09', 0.636, 0.451, 1.38, 53, 1.14],
  ['9d110bdfdc2a7a19', 0.389, 0.498, 0.82, 51, 1.06],
];

const positions = new Map(opening.map(([id, ...layout], index) => ['work-' + id, { layout, index }]));
const turn = Math.PI * (3 - Math.sqrt(5));
// Alternate wide, portrait and square crops for the gallery composition.
// The full-size detail view always retains the original aspect ratio.
const ratios = [1.5, 0.74, 1, 0.84, 1.32, 1, 0.72, 1.48, 0.91];
export const visibleDepth = 64;

export function frameDepth(index, position, count) {
  // On a short offline list, cycle the covers between near and far without
  // ever sending the entire collection past the camera.
  if (count < 10) return 12 + 3 * Math.sin(2 * Math.PI * (index / count - position / 16));
  const span = Math.max(count, visibleDepth);
  const depth = (index * span) / count - position + 5;
  return ((depth % span) + span) % span;
}

export function buildFlight(works) {
  const featured = [],
    rest = [];
  for (const work of works) {
    if (positions.has(work.id)) featured.push(work);
    else rest.push(work);
  }
  featured.sort((a, b) => positions.get(a.id).index - positions.get(b.id).index);
  // Sort by stable ID so changing directory order doesn't reshuffle the gallery.
  rest.sort((a, b) => a.id.localeCompare(b.id));
  return [...featured, ...rest].map((work, i) => {
    const pose = positions.get(work.id)?.layout;
    if (pose) {
      const [px, py, ratio, crop, zoom] = pose;
      return { work, ratio, crop, zoom, x: (px - 0.5) * (i + 5), y: (py - 0.5) * (i + 5) };
    }
    const theta = i * turn + 0.39 * Math.sin(i * 9);
    const radius = 4.1 + 1.8 * Math.sin(i * 1.78);
    return {
      work,
      ratio: ratios[i % ratios.length],
      crop: 50,
      zoom: 1.08,
      x: Math.cos(theta) * radius,
      y: Math.sin(theta) * radius,
    };
  });
}

// Distances are measured in frames along the camera axis. The center and size
// use the same perspective divide, so advancing through a plane feels continuous.
export function project(frame, depth, width, height, panX, panY) {
  const aspect = width / height;
  const unit = Math.min(height, width * 1.04);
  const size = (unit * 1.56) / depth;
  const root = Math.sqrt(frame.ratio);
  const x = width * (0.5 + ((frame.x + panX) * Math.min(1, 1.95 / aspect)) / depth);
  const y = height * (0.5 + ((frame.y + panY) * Math.min(1, 0.76 + aspect * 0.32)) / depth);
  const w = size * root,
    h = size / root;
  const opacity = Math.min(1, Math.max(0, (depth - 1.6) / 2.7), Math.max(0, (visibleDepth - depth) / 37));
  return { x: x - w / 2, y: y - h / 2, w, h, opacity };
}

export function canFocus(p, depth, width, height) {
  const cx = p.x + p.w / 2,
    cy = p.y + p.h / 2;
  return depth < 20 && p.opacity > 0.65 && cx >= 0 && cx < width && cy >= 0 && cy < height;
}
