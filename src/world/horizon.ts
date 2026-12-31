import * as T from "three";

export function randomSequence(seed: number) {
  return () =>
    (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
}

// Tileable, mipmapped noise for cloud wisps, ripples and tiny variations in the glass.
export function noiseMap() {
  const random = randomSequence(761);
  const data = Uint8Array.from({ length: 256 * 256 * 4 }, () => random() * 256);
  const texture = new T.DataTexture(data, 256, 256);
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.magFilter = T.LinearFilter;
  texture.minFilter = T.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

export function horizon(uniforms: SkyUniforms) {
  const group = new T.Group();
  const dome = new T.Mesh(
    new T.SphereGeometry(182, 64, 40),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms,
      vertexShader: `
      varying vec3 direction;
      void main(){
        direction=position;
        gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
      }`,
      fragmentShader: `
      uniform sampler2D grain;
      uniform float aurora;
      varying vec3 direction;
      float cloud(vec2 p){
        vec4 a=texture2D(grain, p);
        vec4 b=texture2D(grain, p*2.15);
        vec4 c=texture2D(grain, p*4.4);
        vec4 d=texture2D(grain, p*9.);
        return a.r*.46+b.g*.29+c.b*.16+d.a*.09;
      }
      void main(){
        vec3 v=normalize(direction);
        float h=max(v.y,0.);
        float f=exp(-abs(v.x)*2.6)*max(-v.z,0.);
        float haze=exp(-h*8.);
        vec3 color=vec3(.018,.022,.05) + vec3(.085,.106,.205)*exp(-h*4.);
        color+=vec3(.26,.264,.44)*haze;
        color+=vec3(.205,.145,.255)*f*exp(-h*5.);
        color+=vec3(.32,.18,.15)*exp(-h*20.);
        vec2 p=vec2(v.x*(1.1-.3*v.z)+.3*v.z,v.y)*vec2(.046,.27);
        float c=cloud(p+.35*cloud(p*.38)*.06);
        float dust=cloud(p*vec2(1.9,.65)+c*.016);
        color+=vec3(.29,.26,.45)*((c-.45)*.65+(dust-.5)*.36)*exp(-h*4.);
        color+=vec3(.16,.135,.25)*smoothstep(.55,.94,dust)*exp(-abs(v.y-v.x*.22-.32)*8.);
        color+=vec3(.2,.26,.46)*exp(-length(v.xy-vec2(0.,.1))*6.)*max(-v.z,0.);
        color=mix(vec3(dot(color,vec3(.24,.62,.14))),color,.64)*vec3(.89,.94,1.);
        color*=.56+.49*exp(-h*9.);
        color+=vec3(.08,.042,.051)*exp(-h*18.);
        color+=vec3(.015,.61,.37)*aurora*exp(-abs(h-.15-.08*sin(p.x*180.))*12.)*dust*(1.+.3*texture2D(grain,p*vec2(8.,.13)).x);
        color+=(texture2D(grain,gl_FragCoord.xy/256.).r-.5)*.012;
        gl_FragColor=vec4(color,1.);
      }`,
    }),
  );
  dome.frustumCulled = false;
  dome.renderOrder = -20;
  group.add(dome);
  const random = randomSequence(6517);
  const stars = new T.BufferGeometry();
  const positions = [],
    sizes = [];
  for (let i = 0; i < 6200; i++) {
    const angle = random() * Math.PI * 2,
      h = random() * 0.83;
    positions.push(Math.sin(angle) * 118, 118 * h, -Math.cos(angle) * 118);
    sizes.push(0.45 + random() ** 5 * 1.9);
  }
  stars.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  stars.setAttribute("size", new T.Float32BufferAttribute(sizes, 1));
  const lights = new T.Points(
    stars,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `
      attribute float size;
      varying float brightness;
      void main(){
        brightness=min(size*.43,.88)*smoothstep(1.,13.,position.y);
        gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
        gl_PointSize=size+1.;
      }`,
      fragmentShader: `
      varying float brightness;
      void main(){
        gl_FragColor=vec4(.85,.86,1.,brightness*(1.-smoothstep(.03,.5,length(gl_PointCoord-.5))));
      }`,
    }),
  );
  lights.frustumCulled = false;
  group.add(lights);
  // Four receding mountain silhouettes, with fine detail from midpoint displacement.
  for (let layer = 0; layer < 4; layer++) {
    const segments = 4096,
      dist = 104 - 15 * layer;
    const ridge = new Float32Array(segments + 1);
    for (let j = 128; j >= 1; j /= 2) {
      for (let i = j; i < segments; i += j * 2) {
        ridge[i] =
          (ridge[i - j] + ridge[i + j]) / 2 +
          (random() - 0.52) * 0.104 * (j / 128) ** 0.83;
      }
    }
    const vertices = [],
      colors = [],
      indices = [],
      relief = [];
    for (let i = 0; i <= segments; i++) {
      const a = (i / segments) * Math.PI * 2;
      const x = Math.sin(a),
        z = -Math.cos(a);
      const side = Math.min(1, Math.abs(x) * 2.3);
      const h =
        (0.032 +
          0.074 * side +
          0.018 * Math.sin(24 * a + layer * 7) +
          ridge[i]) *
        (1 - layer * 0.205);
      const tint = [0.047, 0.059, 0.122];
      const fog = (3 - layer) * 0.061 + (1 - side) * 0.05;
      vertices.push(
        dist * x,
        dist * Math.max(0.006, h) - 0.45,
        dist * z,
        dist * x,
        -0.5,
        dist * z,
      );
      const slope =
        (ridge[Math.min(segments, i + 4)] - ridge[Math.max(0, i - 4)]) * 42;
      relief.push(slope, 1, slope, 0);
      colors.push(
        tint[0] + fog,
        tint[1] + fog,
        tint[2] + fog * 1.27,
        0.055 + fog * 1.34,
        0.061 + fog * 1.31,
        0.12 + fog * 1.6,
      );
      const n = 2 * i;
      if (i) indices.push(n - 2, n - 1, n, n - 1, n + 1, n);
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
    geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    geo.setAttribute("relief", new T.Float32BufferAttribute(relief, 2));
    geo.setIndex(indices);
    group.add(
      new T.Mesh(
        geo,
        new T.ShaderMaterial({
          vertexColors: true,
          side: T.DoubleSide,
          uniforms,
          vertexShader: `varying vec3 tint; attribute vec2 relief;
        varying vec2 ridge; varying vec3 pos;
        void main(){ tint=color; ridge=relief; pos=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
          fragmentShader: `varying vec3 tint; varying vec2 ridge; varying vec3 pos;
        uniform sampler2D grain;
        void main(){
          vec2 point=vec2(pos.x+pos.z*.41+pos.y*.41,pos.y)*.007;
          float grit=texture2D(grain,point).r+.5*texture2D(grain,point*3.).g-.75;
          float rock=(grit*.26+ridge.x*.36)*smoothstep(.1,.85,ridge.y);
          vec3 haze=vec3(.027,.029,.053)*exp(-abs(pos.y)*.57);
          gl_FragColor=vec4(tint*vec3(.8,.84,.79)*(1.+rock)+haze,1.);
        }`,
        }),
      ),
    );
  }
  return group;
}
export type SkyUniforms = {
  grain: { value: T.DataTexture };
  aurora: { value: number };
};
