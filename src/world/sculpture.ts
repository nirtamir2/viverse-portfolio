import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { destinations, type Player } from "./travel";
import type { Materials } from "./surfaces";
import { randomSequence } from "./horizon";

// A small additive halo in the plane of the ring, without a full-canvas bloom pass.
function corona() {
  return new T.Mesh(
    new T.PlaneGeometry(10, 10),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
      vertexShader: `varying vec2 p; void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 p;
    void main(){
      float d=abs(length(p)-2.39);
      float halo=.47*exp(-d*9.)+.28*exp(-d*2.4)+.13*exp(-d*1.4);
      gl_FragColor=vec4(.61,.71,.94,halo);
    }`,
    }),
  );
}
export function sculptures(m: Materials) {
  const group = new T.Group();
  const [left, center, right] = destinations;
  const knot = new T.Mesh(
    new T.TorusKnotGeometry(0.85, 0.225, 224, 24, 2, 3),
    m.glass,
  );
  knot.position.set(left.x, 2.35, left.z);
  const cube = new T.Group();
  const slab = new RoundedBoxGeometry(1.86, 0.29, 1.86, 3, 0.062);
  for (let i = -2; i <= 2; i++) {
    const level = new T.Mesh(slab, m.glass);
    level.position.y = i * 0.39;
    cube.add(level);
  }
  cube.rotation.order = "ZXY";
  cube.rotation.z = -0.32;
  cube.rotation.x = 0.38;
  cube.position.set(right.x, 2.37, right.z);
  const portal = new T.Group();
  portal.position.set(center.x, center.height + 2.64, center.z);
  const glow = corona();
  glow.position.z = 0.21;
  portal.add(glow);
  for (const [r, w, z] of [
    [2.35, 0.21, 0],
    [2.62, 0.037, 0],
    [2.13, 0.032, 0.01],
  ]) {
    const loop = new T.Mesh(new T.TorusGeometry(r, w, 28, 192), m.glass);
    loop.position.z = z;
    portal.add(loop);
  }
  for (const [r, w] of [
    [2.39, 0.025],
    [2.57, 0.012],
    [2.2, 0.014],
    [2.84, 0.006],
  ]) {
    const ring = new T.Mesh(
      new T.TorusGeometry(r, w, 6, 192),
      new T.MeshBasicMaterial({ color: 0xf1f1ff }),
    );
    ring.position.z = 0.23;
    portal.add(ring);
  }
  const random = randomSequence(977);
  const dust = new T.BufferGeometry(),
    stars = [];
  for (let i = 0; i < 700; i++) {
    const angle = random() * Math.PI * 2,
      dist = 1.5 + random() * 2.1;
    stars.push(Math.cos(angle) * dist, Math.sin(angle) * dist, random() - 0.5);
  }
  dust.setAttribute("position", new T.Float32BufferAttribute(stars, 3));
  const halo = new T.Points(
    dust,
    new T.PointsMaterial({
      size: 0.022,
      color: 0xf5f4ff,
      transparent: true,
      opacity: 0.78,
    }),
  );
  portal.add(halo);
  group.add(knot, cube, portal);
  // The two sculptures give way as the visitor approaches. A unit-mass spring
  // retains velocity when the visitor reverses or jumps against the glass.
  const springs = [left, right].map((d) => ({ d, y: 0, v: 0 }));
  return {
    group,
    knot,
    cube,
    portal,
    update(time: number, player: Player, dt: number, reduced: boolean) {
      for (const s of springs) {
        const reach = Math.max(
          0,
          1 - Math.hypot(player.x - s.d.x, player.z - s.d.z) / 2.65,
        );
        const goal = reach * (2.05 + Math.max(0, player.y - s.d.height));
        if (reduced) {
          s.y = goal;
          s.v = 0;
          continue;
        }
        const count = Math.ceil(dt * 90);
        for (let i = 0; i < count; i++) {
          s.v += (((goal - s.y) * 100 - 10 * s.v) * dt) / count;
          s.y += (s.v * dt) / count;
        }
      }
      const [a, b] = springs;
      cube.children.forEach(
        (level, i) => (level.position.y = (i - 2) * (0.39 + 0.125 * b.y)),
      );
      knot.rotation.set(
        0.31 + 0.09 * Math.cos(time * 0.34),
        time * 0.095 + 0.4,
        0.44,
      );
      knot.position.y = 2.31 + a.y + 0.095 * Math.sin(time * 0.84);
      cube.rotation.y = 0.65 + time * 0.116;
      cube.position.y = 2.32 + b.y + 0.095 * Math.cos(time * 0.84);
      halo.rotation.z = time * 0.04;
    },
  };
}
