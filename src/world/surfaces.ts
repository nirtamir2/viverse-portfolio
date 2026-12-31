import * as T from "three";
import { atrium, destinations, lakeLevel, paths } from "./travel";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { noiseMap } from "./horizon";

export function materials() {
  const mirror = new T.WebGLRenderTarget(768, 512);
  const uniforms = {
    grain: { value: noiseMap() },
    time: { value: 0 },
    prism: { value: 0 },
    aurora: { value: 0 },
    reflection: { value: mirror.texture as T.Texture | null },
    eye: { value: new T.Vector3() },
    pulse: { value: new T.Vector3(0, -10, 0) },
    visitor: { value: new T.Vector3() },
  };
  const vertexShader = `
    varying vec3 world;
    varying vec3 norm;
    varying vec3 local;
    varying vec4 clip;
    void main(){
      local=position;
      mat4 m=modelMatrix;
      #ifdef USE_INSTANCING
        m=m*instanceMatrix;
      #endif
      norm=normalize(mat3(m)*normal);
      world=(m*vec4(position,1.)).xyz;
      gl_Position=clip=projectionMatrix*viewMatrix*vec4(world,1.);
    }`;
  const shared = `
    uniform float time;
    uniform float aurora;
    uniform sampler2D grain;
    uniform sampler2D reflection;
    uniform vec3 eye;
    uniform vec3 visitor;
    uniform vec3 pulse;
    varying vec3 world;
    varying vec3 norm;
    varying vec3 local;
    varying vec4 clip;
    vec2 uvMirror(){
      return clip.xy/clip.w*vec2(.5,-.5)+.5;
    }
    float flash(vec2 point){
      float age=time-pulse.y;
      float r=length(point-pulse.xz)-age*2.5;
      return exp(-abs(r)*7.)*max(0.,1.-age)*(.5+.5*cos(r*34.));
    }
    float line(float x,float w){
      float aa=max(.0001,fwidth(x)*.6);
      return 1.-smoothstep(w-aa,w+aa,abs(x));
    }
    vec3 spectrum(float f){
      return .67+.33*cos(vec3(.2,2.3,4.3)+f*6.283);
    }
    vec3 lights(vec3 r){
      float h=r.y;
      vec3 color=vec3(.018,.022,.065)+vec3(.20,.22,.38)*exp(-abs(h)*4.);
      color+=vec3(.75,.84,1.)*exp(-abs(h+.06)*68.);
      color+=vec3(.32,.23,.54)*smoothstep(.46,.52,h);
      float strip=dot(r,vec3(.75,.45,-.35));
      color+=vec3(.85,.92,1.)*smoothstep(.82,.96,cos(strip*7.+1.))*smoothstep(-.6,.7,h);
      color+=vec3(.53,.5,.86)*smoothstep(.69,.71,dot(r,normalize(vec3(-1.,.55,.64))));
      color+=vec3(.82,.72,.63)*exp(-abs(r.x+.43)*31.);
      return color;
    }`;
  function surface(body: string) {
    return new T.ShaderMaterial({
      uniforms,
      vertexShader,
      fragmentShader: shared + body,
    });
  }
  const water = surface(`
    void main(){
      vec2 p=world.xz;
      float d=length(world-eye);
      vec2 q=p*vec2(.018,.125);
      vec2 dir=vec2(0.,time*.006);
      vec2 w=texture2D(grain,q*.075+dir*.3).xy-.5;
      w+=.52*(texture2D(grain,q*.36-dir).gb-.5);
      w+=.31*(texture2D(grain,q*.91+dir*1.4).ba-.5);
      w+=.23*(texture2D(grain,q*1.8-dir*1.3).rg-.5);
      float ripple=flash(p);
      float fade=smoothstep(.3,6.,d)*(1.-smoothstep(32.,115.,d));
      vec2 offset=vec2(.016,.053)*(w+ripple)*fade;
      vec2 uv=uvMirror()+offset;
      vec3 reflected=texture2D(reflection,uv).rgb;
      vec3 color=vec3(.012,.018,.044)+reflected*mix(.38,.86,smoothstep(1.,25.,d));
      color+=vec3(.29,.29,.45)*max(w.y-.22,0.)*fade*(.28+.72*reflected.g);
      color+=vec3(.32,.41,.54)*ripple;
      color+=vec3(.25,.33,.49)*pow(max(w.x+.17,0.),6.)*fade;
      gl_FragColor=vec4(color,1.);
    }`);
  const glass = surface(`
    void main(){
      vec3 n=normalize(norm);
      vec3 eyeRay=normalize(world-eye);
      vec3 r=reflect(eyeRay,n);
      float edge=1.-abs(dot(n,eyeRay));
      vec3 refraction=refract(eyeRay,n,.68);
      vec3 ray=reflect(refraction,normalize(n+local*.52));
      float a=ray.y+.28*ray.x;
      float caustic=pow(.5+.5*cos(a*19.+local.x*2.),5.);
      vec3 tint=spectrum(edge*1.27+a*.46+local.y*.17);
      vec3 color=lights(r)*.47+lights(ray)*(.24+.35*tint);
      color+=vec3(.25,.23,.35)*caustic*tint+vec3(.016,.019,.041);
      color+=pow(edge,3.)*(.68+tint*.68);
      color+=tint*pow(.5+.5*sin(edge*27.+a*11.),16.)*.34;
      color=mix(vec3(dot(color,vec3(.24,.62,.14))),color,.62);
      color=pow(color,vec3(1.43));
      color=color/(.90+color*.44);
      gl_FragColor=vec4(color,.85);
    }`);
  glass.transparent = true;
  function deck(radius: number, center: boolean) {
    return surface(`
    void main(){
      float radius=${radius.toFixed(3)};
      float dist=length(local.xz);
      float rim=radius-dist;
      float angle=atan(local.z,local.x);
      vec3 n=normalize(norm);
      vec3 view=normalize(world-eye);
      vec3 r=reflect(view,n);
      vec3 reflectionColor=texture2D(reflection,uvMirror()).rgb;
      vec3 color=vec3(.026,.032,.068)+reflectionColor*.34;
      float stripe=sin(angle*9.)+sin(angle*4.+.4)+cos(angle*21.)*.2;
      vec3 sheen=spectrum(.4*stripe+.04*dist);
      color+=vec3(.06,.071,.09)*smoothstep(.3,1.,1.+view.y);
      color+=.025*sheen*(.9+stripe*.3);
      if(n.y<.9){
        float y=local.y;
        color=lights(r)*.23+vec3(.045,.06,.15);
        color+=sheen*.036+sheen*max(0.,stripe)*.063;
        color+=.57*line(y-.105,.005)+.28*line(y+.100,.004);
        color+=.1*pow(.5+.5*sin(angle*220.),5.);
      } else {
        color+=vec3(.61,.75,.96)*(line(rim-.022,.009)+.48*line(rim-.08,.003));
        color+=vec3(.17,.17,.21)*line(rim-.30,.003);
        color+=sheen*exp(-rim*9.)*.21;
        ${
          center
            ? `
        float ticks=angle*48.;
        float len=mix(.058,.15,step(.94,cos(ticks)));
        color+=vec3(.47,.51,.66)*line(sin(ticks*2.),.068)*step(.12,rim)*step(rim,.12+len);
        color+=vec3(.155,.16,.19)*line(dist-1.53,.002);
        color+=vec3(.13,.14,.17)*line(dist-1.58,.003);
        color+=vec3(.81,.84,.94)*line(sin(4.*angle),.014)*step(1.49,dist)*step(dist,1.63);
        `
            : `
        color+=vec3(.5,.5,.65)*line(dist-radius*.52,.012);
        color+=vec3(.28,.24,.5)*exp(-dist*dist*.47);
        `
        }
      }
      gl_FragColor=vec4(color+.43*flash(world.xz),1.);
    }`);
  }
  const tile = surface(`
    void main(){
      vec3 n=normalize(norm);
      vec3 r=reflect(normalize(world-eye),n);
      vec3 color=vec3(.035,.046,.068)+texture2D(reflection,uvMirror()).rgb*.54;
      color+=lights(r)*.11;
      if(n.y<.96) color+=.27*lights(r)+vec3(.049,.061,.104);
      color+=vec3(.42,.49,.64)*line(local.y-.071,.005);
      color+=vec3(.22,.27,.38)*line(local.y+.07,.005);
      color+=vec3(.09,.12,.15)*exp(-distance(world,visitor));
      gl_FragColor=vec4(color+.3*flash(world.xz),.80);
    }`);
  tile.transparent = true;
  return { mirror, uniforms, water, glass, deck, tile };
}
export type Materials = ReturnType<typeof materials>;

export function islands(m: Materials) {
  const group = new T.Group();
  for (const island of [atrium, ...destinations]) {
    const drum = new T.Mesh(
      new T.CylinderGeometry(island.radius, island.radius, 0.26, 160),
      m.deck(island.radius, island === atrium),
    );
    drum.position.set(island.x, island.height - 0.13, island.z);
    group.add(drum);
    if (island !== atrium) {
      const base = new T.Mesh(
        new T.CylinderGeometry(
          island.radius * 0.84,
          island.radius * 0.78,
          island.height + 0.08,
          96,
        ),
        new T.MeshBasicMaterial({ color: 0x11152b }),
      );
      base.position.set(
        island.x,
        island.height / 2 + lakeLevel / 2 - 0.13,
        island.z,
      );
      group.add(base);
    }
  }
  for (const path of paths) {
    const mesh = new T.InstancedMesh(
      new RoundedBoxGeometry(path.width, 0.16, path.step - 0.075, 1, 0.022),
      m.tile,
      path.tiles.length,
    );
    path.tiles.forEach((t, i) => {
      const matrix = new T.Matrix4().makeRotationY(
        Math.atan2(-path.dx, -path.dz),
      );
      matrix.setPosition(t.x, t.height - 0.08, t.z);
      mesh.setMatrixAt(i, matrix);
    });
    group.add(mesh);
  }
  return group;
}
