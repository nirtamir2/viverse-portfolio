import assert from "node:assert/strict";
import test from "node:test";
import { exhibits } from "./content.ts";
import {
  crossesPortal,
  destinations,
  paths,
  home,
  ground,
  nearby,
  stepPlayer,
  lakeLevel,
} from "../world/travel.ts";

test("the entrance is clear and every landmark opens an indexed section", () => {
  assert.equal(nearby(home()), undefined);
  assert.equal(new Set(exhibits.map((e) => e.id)).size, 6);
  for (const d of destinations) {
    assert.ok(exhibits.some((e) => e.id === d.id));
    assert.equal(nearby({ ...home(), x: d.x, z: d.z, y: d.height })?.id, d.id);
    assert.equal(
      nearby({ ...home(), x: d.x, z: d.z, y: d.height + 2 }),
      undefined,
    );
    assert.equal(ground(d.x, d.z), d.height);
  }
});
test("every glass route is continuous from the atrium to its destination", () => {
  destinations.forEach((d, i) => {
    const p = home(),
      path = paths[i];
    for (const tile of path.tiles)
      assert.equal(ground(tile.x, tile.z), tile.height);
    for (let j = 0; j < 600 && !nearby(p); j++) {
      stepPlayer(p, path.dx, path.dz, true, false, 1 / 90);
      assert.ok(p.grounded);
      assert.ok(p.y >= 0);
    }
    assert.equal(nearby(p)?.id, d.id);
  });
});
test("a jump has one takeoff and lands back on the glass, even with repeated input", () => {
  for (const moon of [false, true]) {
    const p = home();
    let peak = 0;
    for (let i = 0; i < 180; i++) {
      stepPlayer(p, 0, 0, false, i < 40, 1 / 90, moon);
      peak = Math.max(peak, p.y);
    }
    assert.ok(moon ? peak > 3 : peak > 1 && peak < 1.3);
    assert.ok(p.grounded);
    assert.equal(p.y, 0);
  }
});
test("leaving the path lands on water, the shore bounds travel and reversing returns home", () => {
  const p = home();
  for (let i = 0; i < 420; i++) stepPlayer(p, 0, 1, true, false, 1 / 90);
  assert.equal(p.z, 10);
  assert.equal(p.y, lakeLevel);
  for (let i = 0; i < 170; i++) stepPlayer(p, 0, -1, true, false, 1 / 90);
  assert.equal(p.y, 0);
});
test("diagonal movement preserves speed and release coasts to rest", () => {
  const straight = home(),
    diagonal = home();
  for (let i = 0; i < 60; i++) {
    stepPlayer(straight, 0, -1, false, false, 1 / 90);
    stepPlayer(diagonal, 1, -1, false, false, 1 / 90);
  }
  assert.ok(Math.abs(Math.hypot(diagonal.x, diagonal.z) + straight.z) < 0.001);
  const distance = straight.z;
  for (let i = 0; i < 90; i++) stepPlayer(straight, 0, 0, false, false, 1 / 90);
  assert.ok(straight.z < distance && straight.z > distance - 0.2);
  assert.ok(Math.abs(straight.vz) < 0.001);
});

test("the portal only responds to crossing the opening, from either side", () => {
  const center = destinations[1];
  const p = { ...home(), z: center.z + 0.2 };
  assert.ok(crossesPortal(center.z - 0.2, p));
  assert.ok(crossesPortal(p.z, { ...p, z: center.z - 0.2 }));
  assert.ok(!crossesPortal(center.z - 0.2, { ...p, x: center.radius }));
  assert.ok(!crossesPortal(p.z + 1, p));
});

test("a jump over the current platform keeps its location until departure", () => {
  const d = destinations[1];
  const p = { ...home(), x: d.x, z: d.z, y: d.height + 3 };
  assert.equal(nearby(p, d), d);
  assert.equal(nearby({ ...p, z: d.z + 6 }, d), undefined);
});
