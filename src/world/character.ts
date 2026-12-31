import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { Player } from "./travel";

export async function character(model: ArrayBuffer, prism: { value: number }) {
  const { scene, animations } = await new GLTFLoader().parseAsync(model, "");
  // Vertical motion comes from the collision model, not the source clip’s root motion.
  const root = animations
    .find((clip) => clip.name === "jump")!
    .tracks.find((track) => track.name === "root.position")!;
  for (let i = 1; i < root.values.length; i += 3) root.values[i] = 0.91;
  const mixer = new T.AnimationMixer(scene);
  const actions = Object.fromEntries(
    animations.map((a) => [a.name, mixer.clipAction(a)]),
  );
  const jump = actions.jump.setLoop(T.LoopOnce, 1);
  jump.clampWhenFinished = true;
  let active = actions.idle.play();
  scene.traverse((obj) => {
    if (obj instanceof T.Mesh) {
      obj.material.onBeforeCompile = (
        shader: T.WebGLProgramParametersWithUniforms,
      ) => {
        shader.uniforms.prism = prism;
        shader.fragmentShader =
          "uniform float prism;\n" +
          shader.fragmentShader.replace(
            "#include <opaque_fragment>",
            `
          float edge=pow(1.-abs(dot(normalize(vViewPosition),normal)),3.);
          outgoingLight+=vec3(.15,.21,.32)*edge;
          if(prism>.5){
            vec3 r=reflect(-normalize(vViewPosition),normal);
            vec3 iridescence=.52+.48*cos(7.*r.y+vec3(2.,4.,5.));
            outgoingLight=vec3(.012,.021,.052)+iridescence*(edge+pow(abs(sin(r.x*5.+r.y)),14.))+.7*vec3(pow(1.-abs(r.y),14.));
          }
          #include <opaque_fragment>`,
          );
      };
    }
  });
  function update(p: Player, delta: number) {
    scene.position.set(p.x, p.y + 0.028, p.z);
    scene.rotation.y = p.angle;
    const speed = Math.hypot(p.vx, p.vz);
    const next =
      !p.grounded && p.flight
        ? jump
        : speed < 0.12
          ? actions.idle
          : speed > 3.4
            ? actions.run
            : actions.walk;
    if (active !== next) {
      active.fadeOut(0.1);
      next.reset().fadeIn(0.1).play();
      active = next;
    }
    active.timeScale =
      next === actions.walk
        ? 1.88
        : next === actions.run
          ? 1.27
          : next === jump
            ? jump.getClip().duration / p.flight
            : 1;
    mixer.update(delta);
  }
  return { scene, update };
}
