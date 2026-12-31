import { makeWorld } from "./render";
import {
  crossesPortal,
  home,
  nearby,
  stepPlayer,
  type Destination,
} from "./travel";

type View = {
  model: ArrayBuffer;
  canvas: HTMLCanvasElement;
  markers: HTMLButtonElement[];
  compass: SVGSVGElement;
  joystick: HTMLButtonElement;
  ready: () => void;
  fail: () => void;
  approach: (d?: Destination) => void;
  open: (id: Destination["id"]) => void;
  hint: (text: string) => void;
};
type Point = { x: number; z: number };
type Target = Point & { destination?: Destination };

export function controller(view: View) {
  const { canvas, markers, compass, joystick, fail, open, hint } = view;
  const world = makeWorld(canvas, markers, view.model, fail);
  const abort = new AbortController();
  const { signal } = abort;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const player = home();
  const returnButton = compass.parentElement!;
  let away = false;
  const keys = new Set<string>();
  let pitch = 0.12,
    yaw = 0,
    jump = false,
    moon = false,
    glass = false;
  let paused = false,
    ready = false,
    frame = 0,
    previous = 0,
    elapsed = 0;
  let target: Target | null = null;
  let current: Destination | undefined;
  let drag: {
    id: number;
    x: number;
    y: number;
    yaw: number;
    pitch: number;
    moved: boolean;
  } | null = null;
  let stick: { id: number; x: number; y: number } | null = null;
  const thumb = joystick.querySelector("i")!;
  let quiet = 0;
  function wake() {
    if (!frame && !signal.aborted && !paused && !document.hidden)
      frame = requestAnimationFrame(tick);
  }
  function stopStick() {
    stick = null;
    thumb.style.transform = "";
  }
  function release() {
    keys.clear();
    jump = false;
    drag = null;
    stopStick();
    target = null;
  }
  function reset() {
    release();
    Object.assign(player, home());
    yaw = 0;
    pitch = 0.12;
    world.reset();
    moon = glass = false;
    world.uniforms.aurora.value = 0;
    world.uniforms.prism.value = 0;
    world.uniforms.pulse.value.y = -10;
    hint("");
    wake();
  }
  function travel(d: Destination) {
    if (!ready || current === d || motion.matches) {
      open(d.id);
      return;
    }
    canvas.focus({ preventScroll: true });
    const dist = Math.hypot(player.x - d.x, player.z - d.z);
    const fraction = (d.radius - 0.28) / Math.max(d.radius, dist);
    target = {
      x: d.x + (player.x - d.x) * fraction,
      z: d.z + (player.z - d.z) * fraction,
      destination: d,
    };
    wake();
  }
  function inspect() {
    glass = !glass;
    world.uniforms.prism.value = Number(glass);
    hint(glass ? "Prism found · Tap Nir to change back" : "Back in human form");
    wake();
  }
  const movement = [
    "KeyW",
    "KeyA",
    "KeyS",
    "KeyD",
    "ArrowUp",
    "ArrowLeft",
    "ArrowRight",
    "ArrowDown",
  ];
  window.addEventListener(
    "keydown",
    (e) => {
      if (paused || e.altKey || e.ctrlKey || e.metaKey) return;
      if (movement.includes(e.code)) {
        e.preventDefault();
        target = null;
        keys.add(e.code);
        if (document.activeElement !== canvas)
          canvas.focus({ preventScroll: true });
      } else if (e.key === "Shift") keys.add(e.code);
      else if (e.repeat) return;
      else if (
        e.code === "Space" &&
        !(e.target instanceof Element && e.target.closest("button,a"))
      ) {
        e.preventDefault();
        jump = true;
      } else if (e.code === "KeyR") reset();
      else if (e.code === "KeyE" && current) open(current.id);
      else if (e.code === "Escape") target = null;
      else if (e.code === "KeyG") inspect();
      wake();
    },
    { signal },
  );
  window.addEventListener("keyup", (e) => keys.delete(e.code), { signal });
  window.addEventListener("blur", release, { signal });
  const observer = new ResizeObserver(() => {
    world.resize();
    wake();
  });
  observer.observe(canvas);
  document.addEventListener(
    "visibilitychange",
    () => {
      previous = 0;
      if (document.hidden) {
        release();
        cancelAnimationFrame(frame);
        frame = 0;
      } else wake();
    },
    { signal },
  );
  motion.addEventListener("change", wake, { signal });
  canvas.addEventListener("webglcontextlost", fail, { signal });
  canvas.addEventListener(
    "pointerdown",
    (e) => {
      if (drag || e.button !== 0 || !ready) return;
      canvas.focus({ preventScroll: true });
      canvas.setPointerCapture(e.pointerId);
      drag = {
        id: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        pitch,
        yaw,
        moved: false,
      };
    },
    { signal },
  );
  canvas.addEventListener(
    "pointermove",
    (e) => {
      if (!drag || drag.id !== e.pointerId) return;
      const dx = e.clientX - drag.x,
        dy = e.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) < 5) return;
      drag.moved = true;
      yaw = drag.yaw + (dx * 3.3) / Math.max(520, canvas.clientWidth);
      pitch = Math.min(
        0.62,
        Math.max(-0.075, drag.pitch - (dy * 1.4) / canvas.clientHeight),
      );
      wake();
    },
    { signal },
  );
  canvas.addEventListener(
    "pointerup",
    (e) => {
      if (!drag || drag.id !== e.pointerId) return;
      const tap = !drag.moved;
      drag = null;
      if (!tap) return;
      const hit = world.pick(e.clientX, e.clientY);
      if (hit === "avatar") {
        inspect();
        return;
      }
      if (!hit) return;
      if ("id" in hit) {
        travel(hit);
        return;
      }
      const scale = Math.min(1, 17.9 / Math.hypot(hit.x, hit.z + 8));
      target = { x: hit.x * scale, z: (hit.z + 8) * scale - 8 };
      if (!motion.matches)
        world.uniforms.pulse.value.set(target.x, elapsed, target.z);
      wake();
    },
    { signal },
  );
  canvas.addEventListener(
    "lostpointercapture",
    (e) => {
      if (e.pointerId === drag?.id) drag = null;
    },
    { signal },
  );
  function steer(e: PointerEvent) {
    if (!stick || stick.id !== e.pointerId) return;
    const rect = joystick.getBoundingClientRect();
    const x = e.clientX - rect.left - rect.width / 2,
      y = e.clientY - rect.top - rect.height / 2;
    const scale = Math.max(Math.hypot(x, y), rect.width * 0.32);
    stick.x = x / scale;
    stick.y = y / scale;
    thumb.style.transform = `translate(${stick.x * rect.width * 0.27}px,${stick.y * rect.height * 0.27}px)`;
    wake();
  }
  joystick.addEventListener(
    "pointerdown",
    (e) => {
      if (stick) return;
      joystick.setPointerCapture(e.pointerId);
      stick = { id: e.pointerId, x: 0, y: 0 };
      target = null;
      steer(e);
    },
    { signal },
  );
  joystick.addEventListener("pointermove", steer, { signal });
  joystick.addEventListener(
    "lostpointercapture",
    (e) => {
      if (stick?.id === e.pointerId) stopStick();
    },
    { signal },
  );

  function held(key: string, arrow: string) {
    return Number(keys.has(key) || keys.has(arrow));
  }
  function step(dt: number) {
    const x =
      held("KeyD", "ArrowRight") - held("KeyA", "ArrowLeft") + (stick?.x ?? 0);
    const z =
      held("KeyS", "ArrowDown") - held("KeyW", "ArrowUp") + (stick?.y ?? 0);
    let dx = x * Math.cos(yaw) + z * Math.sin(yaw);
    let dz = z * Math.cos(yaw) - x * Math.sin(yaw);
    let run =
      keys.has("ShiftLeft") ||
      keys.has("ShiftRight") ||
      (!!stick && Math.hypot(x, z) > 0.94);
    if (target) {
      const tx = target.x - player.x,
        tz = target.z - player.z;
      const distance = Math.hypot(tx, tz);
      if (distance < 0.16) {
        const reached = target.destination;
        target = null;
        player.vx = player.vz = 0;
        if (reached) open(reached.id);
      } else {
        dx = tx / Math.max(0.48, distance);
        dz = tz / Math.max(0.48, distance);
        run = distance > 1;
        // Keep a chosen sculpture in view, unless the visitor is looking around.
        if (target.destination && !drag && !motion.matches) {
          const diff = Math.atan2(-tx, -tz) - yaw;
          yaw +=
            Math.atan2(Math.sin(diff), Math.cos(diff)) *
            (1 - Math.exp(-dt * 4));
          pitch += (0.12 - pitch) * (1 - Math.exp(-dt * 4));
        }
      }
    }
    const wasGrounded = player.grounded,
      oldZ = player.z;
    stepPlayer(player, dx, dz, run, jump, dt, moon);
    jump = false;
    if (!wasGrounded && player.grounded && !motion.matches) {
      world.uniforms.pulse.value.set(player.x, elapsed, player.z);
    }
    if (crossesPortal(oldZ, player)) {
      moon = !moon;
      world.uniforms.aurora.value = Number(moon);
      hint(moon ? "Aurora found · Try a moon jump" : "Gravity restored");
    }
  }
  function tick(now: number) {
    frame = 0;
    if (paused || document.hidden) return;
    const resting =
      ready &&
      !drag &&
      !stick &&
      !target &&
      !keys.size &&
      !jump &&
      player.grounded &&
      Math.hypot(player.vx, player.vz) < 0.03;
    const interval = now - previous;
    if (resting && !motion.matches && interval < 31) {
      wake();
      return;
    }
    const delta = Math.min(interval / 1000, 0.08);
    if (!resting && ready && previous) world.adapt(delta);
    previous = now;
    elapsed += delta;
    if (ready) {
      // Substep to keep fast landings and steering stable even after a long frame.
      const steps = Math.ceil(delta * 90);
      for (let i = 0; i < steps; i++) step(delta / steps);
    }
    const next = nearby(player, current);
    if (next !== current) {
      current = next;
      view.approach(next);
    }
    const outside = Math.hypot(player.x, player.z) > 3;
    if (away !== outside) {
      away = outside;
      returnButton.toggleAttribute("data-away", outside);
    }
    compass.style.transform = `rotate(${yaw}rad)`;
    const loaded = world.draw(
      player,
      yaw,
      pitch,
      motion.matches ? 0 : elapsed,
      delta,
      motion.matches,
      current,
    );
    if (loaded && !ready) {
      ready = true;
      view.ready();
    }
    quiet = resting ? quiet + delta : 0;
    if (!motion.matches || quiet < 0.2 || !resting) wake();
  }
  wake();
  return {
    reset,
    travel,
    jump() {
      jump = true;
      canvas.focus({ preventScroll: true });
      wake();
    },
    pause(value: boolean) {
      paused = value;
      if (value) release();
      else {
        previous = 0;
        wake();
      }
    },
    dispose() {
      observer.disconnect();
      abort.abort();
      cancelAnimationFrame(frame);
      world.dispose();
    },
  };
}
