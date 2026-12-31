import * as T from "three";
import { horizon } from "./horizon";
import { islands, materials } from "./surfaces";
import { sculptures } from "./sculpture";
import { character } from "./character";
import {
  destinations,
  ground,
  lakeLevel,
  type Destination,
  type Player,
} from "./travel";

export function makeWorld(
  canvas: HTMLCanvasElement,
  markers: HTMLButtonElement[],
  model: ArrayBuffer,
  fail: () => void,
) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: "high-performance",
  });
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(52, 1, 0.05, 210);
  const flipped = camera.clone();
  const m = materials();
  const { uniforms, mirror } = m;
  const art = sculptures(m);
  const water = new T.Mesh(new T.PlaneGeometry(320, 320), m.water);
  water.rotation.x = -Math.PI / 2;
  water.position.y = lakeLevel - 0.008;
  const light = new T.DirectionalLight(0xe5dfff, 1.85);
  light.position.set(-3, 5, -3);
  const rim = new T.DirectionalLight(0xb8bfff, 3.3);
  rim.position.set(4, 3, -5);
  const platform = islands(m);
  scene.add(
    water,
    horizon(uniforms),
    platform,
    art.group,
    light,
    rim,
    new T.HemisphereLight(0xd4ddff, 0x9e98cd, 0.87),
  );
  const shade = new T.Mesh(
    new T.PlaneGeometry(1.65, 1.3),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: `varying vec2 v;void main(){v=uv-.5; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 v; void main(){gl_FragColor=vec4(.008,.005,.022,.86*exp(-dot(v,v)*18.));}`,
    }),
  );
  shade.rotation.x = -Math.PI / 2;
  scene.add(shade);
  let avatar: Awaited<ReturnType<typeof character>> | undefined;
  let disposed = false,
    width = 1,
    height = 1;
  character(model, uniforms.prism)
    .then((person) => {
      if (disposed) {
        disposeMeshes(person.scene);
        return;
      }
      avatar = person;
      scene.add(avatar.scene);
    })
    .catch(() => {
      if (!disposed) fail();
    });

  let budget = 2450000;
  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    const aspect = width / height;
    camera.aspect = aspect;
    camera.fov = Math.max(52, Math.min(64, 67 / aspect));
    camera.updateProjectionMatrix();
    flipped.copy(camera);
    const ratio = Math.min(
      devicePixelRatio,
      1.75,
      Math.sqrt(budget / (width * height)),
    );
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    const scale = Math.min(
      0.72,
      Math.min(850, Math.sqrt(budget) * 0.63) / Math.max(width, height),
    );
    mirror.setSize(Math.round(width * scale), Math.round(height * scale));
  }
  const anchor = new T.Vector3();

  const raycaster = new T.Raycaster();
  const floor = new T.Plane(new T.Vector3(0, 1, 0), -lakeLevel);
  function pick(x: number, y: number) {
    raycaster.setFromCamera(
      new T.Vector2((x / width) * 2 - 1, 1 - (y / height) * 2),
      camera,
    );
    if (
      avatar &&
      raycaster.ray.distanceToPoint(
        anchor.copy(avatar.scene.position).setY(avatar.scene.position.y + 0.96),
      ) < 1.1 &&
      raycaster.intersectObject(avatar.scene).length
    )
      return "avatar";
    const artObjects = [art.knot, art.portal, art.cube];
    for (let i = 0; i < artObjects.length; i++) {
      if (
        raycaster
          .intersectObjects([artObjects[i]])
          .some(
            (hit) =>
              hit.object instanceof T.Mesh &&
              (!(hit.object.geometry instanceof T.PlaneGeometry) ||
                hit.point.distanceTo(art.portal.position) < 2.8),
          )
      )
        return destinations[i];
    }
    const path = raycaster.intersectObjects(platform.children)[0];
    if (path) return path.point;
    if (raycaster.ray.direction.y >= -0.012) return null;
    return raycaster.ray.intersectPlane(floor, new T.Vector3());
  }
  let lift = 0,
    slow = 0;
  // Ignore the capped idle clock and isolated stalls. Reduce the pixel budget
  // only after sustained slow rendering while actually moving.
  function adapt(dt: number) {
    slow = Math.max(0, slow + (dt > 1 / 38 ? 1 : -1));
    if (slow > 32 && budget > 700000 && canvas.width * canvas.height > 680000) {
      budget = Math.max(660000, canvas.width * canvas.height * 0.66);
      slow = 0;
      resize();
    }
  }
  function reset() {
    lift = 0;
  }
  function draw(
    p: Player,
    yaw: number,
    pitch: number,
    time: number,
    delta: number,
    reduced: boolean,
    current?: Destination,
  ) {
    const zoom = camera.aspect < 1 ? 7.2 : 6.28;
    // Smooth only the vertical displacement. Steering stays coupled to the avatar.
    const floorY = ground(p.x, p.z);
    const targetLift = floorY + Math.max(0, p.y - floorY) * 0.43;
    lift += (targetLift - lift) * (1 - Math.exp(-delta * 13));
    camera.position.set(
      p.x + Math.sin(yaw) * zoom,
      2.32 + lift + (pitch - 0.12) * zoom,
      p.z + Math.cos(yaw) * zoom,
    );
    camera.rotation.set(-pitch, yaw, 0, "YXZ");
    camera.updateMatrixWorld();
    avatar?.update(p, delta);
    uniforms.time.value = time;
    uniforms.eye.value.copy(camera.position);
    uniforms.visitor.value.set(p.x, p.y, p.z);
    shade.position.set(p.x, floorY + 0.009, p.z);
    shade.visible = !!avatar && p.y - shade.position.y < 0.7;
    art.update(reduced ? 0 : time, p, delta, reduced);
    // Mirror the camera about the entry deck. One shared low-res pass supplies
    // reflections for the lake, the platforms and every tread.
    flipped.position.copy(camera.position);
    flipped.position.y *= -1;
    flipped.rotation.set(pitch, yaw, 0, "YXZ");
    water.visible = false;
    platform.children[0].visible = false;
    uniforms.reflection.value = null;
    renderer.setRenderTarget(mirror);
    renderer.render(scene, flipped);
    water.visible = true;
    platform.children[0].visible = true;
    uniforms.reflection.value = mirror.texture;
    renderer.setRenderTarget(null);
    renderer.render(scene, camera);

    for (let i = 0; i < markers.length; i++) {
      const d = destinations[i];
      const button = markers[i];
      anchor.set(d.x, d.label, d.z).project(camera);
      const x = (anchor.x * 0.5 + 0.5) * width;
      let y = (0.5 - anchor.y * 0.5) * height + Math.min(height * 0.023, 24);
      const outside = x < 60 || x > width - 60;
      const clamped = Math.max(61, Math.min(width - 61, x));
      const homeView = Math.hypot(p.x, p.z) < 3.4 && Math.cos(yaw) > 0.88;
      if (outside && homeView) y = height * 0.408;
      // Keep the touch target below the header on short landscape screens.
      if (height <= 540 && homeView && d.x !== 0) y = Math.max(112, y);
      const edge = outside ? (x < 60 ? "left" : "right") : "";
      if (button.dataset.edge !== edge) button.dataset.edge = edge;
      const inHeader =
        (clamped > width - (width < 801 ? 225 : 282) || clamped < 178) &&
        y < (height <= 540 ? 108 : 143);
      const hidden =
        current === d ||
        anchor.z > 1 ||
        anchor.z < 0 ||
        (outside && (!homeView || d.id === "projects")) ||
        inHeader ||
        y < (height <= 540 ? 48 : 65) ||
        y > height - 90;
      if (button.hidden !== hidden) button.hidden = hidden;
      if (!button.hidden)
        button.style.transform = `translate3d(${clamped.toFixed(2)}px,${y.toFixed(2)}px,0) translate(-50%,-100%)`;
    }
    return !!avatar;
  }
  return {
    draw,
    adapt,
    reset,
    resize,
    pick,
    uniforms,
    dispose() {
      disposed = true;
      disposeMeshes(scene);
      mirror.dispose();
      uniforms.grain.value.dispose();
      renderer.dispose();
    },
  };
}

function disposeMeshes(root: T.Object3D) {
  root.traverse((obj) => {
    if (obj instanceof T.Mesh || obj instanceof T.Points) {
      obj.geometry.dispose();
      obj.material.map?.dispose();
      obj.material.dispose();
      if (obj instanceof T.SkinnedMesh) obj.skeleton.dispose();
    }
  });
}
