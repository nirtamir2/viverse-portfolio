// Dimensions are shared by the glasswork, the navigation markers and the collision model.
export const destinations = [
  {
    id: "about",
    title: "About",
    x: -6.65,
    z: -8.4,
    height: 0.32,
    radius: 2.22,
    label: 4.42,
  },
  {
    id: "projects",
    title: "Projects",
    x: 0,
    z: -16.5,
    height: 0.9,
    radius: 3.36,
    label: 6.96,
  },
  {
    id: "contact",
    title: "Contact",
    x: 6.65,
    z: -8.4,
    height: 0.32,
    radius: 2.22,
    label: 4.42,
  },
] as const;
export type Destination = (typeof destinations)[number];
export const atrium = { x: 0, z: 0, radius: 3.18, height: 0 };
export const lakeLevel = -0.24;
export const paths = destinations.map((d) => {
  const length = Math.hypot(d.x, d.z);
  const count = d.x === 0 ? 10 : 6;
  const step = (length - d.radius - atrium.radius + 0.32) / count;
  const dx = d.x / length,
    dz = d.z / length;
  const width = d.x === 0 ? 2.5 : 1.9;
  const tiles = Array.from({ length: count }, (_, i) => {
    const distance = atrium.radius - 0.16 + step * (i + 0.5);
    return {
      x: dx * distance,
      z: dz * distance,
      height: (d.height * (i + 1)) / (count + 1),
      distance,
    };
  });
  return { dx, dz, step, width, tiles };
});
const islands = [atrium, ...destinations];
export function ground(x: number, z: number) {
  let h = lakeLevel;
  for (const d of islands) {
    if ((x - d.x) ** 2 + (z - d.z) ** 2 <= d.radius * d.radius) h = d.height;
  }
  for (const p of paths) {
    if (Math.abs(x * p.dz - z * p.dx) > p.width / 2) continue;
    const along = x * p.dx + z * p.dz;
    const i = Math.floor((along - p.tiles[0].distance) / p.step + 0.5);
    if (p.tiles[i]) h = Math.max(h, p.tiles[i].height);
  }
  return h;
}
export const home = () => ({
  x: 0,
  y: 0,
  z: 0,
  vx: 0,
  vy: 0,
  vz: 0,
  angle: 0,
  grounded: true,
  flight: 0,
});
export type Player = ReturnType<typeof home>;
export function nearby(p: Player, current?: Destination) {
  return destinations.find(
    (d) =>
      Math.hypot(p.x - d.x, p.z - d.z) < d.radius + 0.88 &&
      (d === current || p.y < d.height + 1),
  );
}
export function stepPlayer(
  p: Player,
  dx: number,
  dz: number,
  run: boolean,
  jump: boolean,
  dt: number,
  moon = false,
) {
  if (jump && p.grounded) {
    p.vy = moon ? 8.8 : 6.4;
    p.flight = moon ? 1.6 : 0.75;
    p.grounded = false;
  }
  const speed = (run ? 5.65 : 2.75) / Math.max(1, Math.hypot(dx, dz));
  const grip = 1 - Math.exp(-(p.grounded ? 16 : 6) * dt);
  p.vx += (dx * speed - p.vx) * grip;
  p.vz += (dz * speed - p.vz) * grip;
  if (dx || dz) {
    const turn = Math.atan2(-dx, -dz) - p.angle;
    p.angle += Math.max(
      -dt * 12,
      Math.min(dt * 12, Math.atan2(Math.sin(turn), Math.cos(turn))),
    );
  }
  p.x += p.vx * dt;
  p.z += p.vz * dt;
  // The lake is walkable. Slide along its outer shore instead of falling into a void.
  const radius = Math.hypot(p.x, p.z + 8);
  if (radius > 18) {
    p.x *= 18 / radius;
    p.z = ((p.z + 8) * 18) / radius - 8;
  }
  const floor = ground(p.x, p.z);
  p.vy -= (p.flight > 1 ? 11 : 17) * dt;
  p.y += p.vy * dt;
  p.grounded =
    p.vy <= 0 && (p.y <= floor || (p.grounded && p.y - floor < 0.16));
  if (p.grounded) {
    p.y = floor;
    p.vy = 0;
    p.flight = 0;
  }
}

// Only crossing the opening toggles the second sky. Walking around the structure is safe.
export function crossesPortal(previousZ: number, p: Player) {
  const portal = destinations[1];
  const wasBeyond = previousZ < portal.z;
  const isBeyond = p.z < portal.z;
  return wasBeyond !== isBeyond && Math.abs(p.x - portal.x) < 1.94;
}
