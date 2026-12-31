// Open /tools/bake.html on the dev server to regenerate public/traveler.glb.
// Retarget once here so the visitor only needs Three's native glTF mixer.
import { Vanilla } from "@react-three/viverse";
import {
  AnimationClip,
  QuaternionKeyframeTrack,
  VectorKeyframeTrack,
  MeshStandardMaterial,
} from "three";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";

const model = await Vanilla.loadCharacterModel("/avatar.vrm");
const { scene, mixer, humanoid } = model;
const animations = [];
const hips = humanoid.getRawBoneNode("hips");
const bones = Object.values(humanoid.rawHumanBones).map((b) => b.node);
for (const [name, url] of Object.entries({
  idle: Vanilla.IdleAnimationUrl,
  walk: Vanilla.WalkAnimationUrl,
  run: Vanilla.RunAnimationUrl,
  jump: Vanilla.JumpForwardAnimationUrl,
})) {
  const source = await Vanilla.loadCharacterAnimation(model, url, "gltf", true);
  const count = Math.ceil(source.duration * 30);
  const times = [],
    positions = [],
    rotations = bones.map(() => []);
  const action = mixer.clipAction(source).play();
  action.clampWhenFinished = true;
  action.repetitions = 1;
  for (let i = 0; i <= count; i++) {
    const time = (source.duration * i) / count;
    times.push(time);
    mixer.setTime(time);
    model.update(0);
    positions.push(...hips.position.toArray());
    bones.forEach((b, j) => rotations[j].push(...b.quaternion.toArray()));
  }
  animations.push(
    new AnimationClip(name, source.duration, [
      new VectorKeyframeTrack(hips.name + ".position", times, positions),
      ...bones.map(
        (b, j) =>
          new QuaternionKeyframeTrack(
            b.name + ".quaternion",
            times,
            rotations[j],
          ),
      ),
    ]).optimize(),
  );
  action.stop();
  humanoid.resetNormalizedPose();
  humanoid.resetRawPose();
}
scene.getObjectByName("VRMHumanoidRig")?.removeFromParent();
scene.traverse((obj) => {
  if (!obj.isMesh) return;
  const { map, transparent } = obj.material;
  if (!transparent) map.userData.mimeType = "image/jpeg";
  obj.material = new MeshStandardMaterial({
    map,
    roughness: 0.76,
    alphaTest: transparent ? 0.42 : 0,
  });
});
const data = await new GLTFExporter().parseAsync(scene, {
  binary: true,
  animations,
  maxTextureSize: 512,
});
const a = document.createElement("a");
a.href = URL.createObjectURL(new Blob([data]));
a.download = "traveler.glb";
a.textContent = "Download the baked model";
document.body.appendChild(a);
