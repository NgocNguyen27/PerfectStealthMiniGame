import { pitch, floorY } from "./fracture";
import { Scene } from "@babylonjs/core/scene";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { RawTexture } from "@babylonjs/core/Materials/Textures/rawTexture";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { CreatePlane } from "@babylonjs/core/Meshes/Builders/planeBuilder";
import { CreateTorus } from "@babylonjs/core/Meshes/Builders/torusBuilder";
import { CreateIcoSphere } from "@babylonjs/core/Meshes/Builders/icoSphereBuilder";
import { PointLight } from "@babylonjs/core/Lights/pointLight";
import type { Battle } from "./battle";

// The plane bounds the pixel work. Each fragment integrates burning gas and
// soot along the camera ray. Noise is sampled between two slices of a 3D field.
const vertexSource = `
precision highp float;
attribute vec3 position;
uniform mat4 worldViewProjection;
varying vec2 plane;
void main(){
  plane=position.xy*2.;
  gl_Position=worldViewProjection*vec4(position,1.);
}`;
const fragmentSource = `
precision highp float;
varying vec2 plane;
uniform sampler2D field;
uniform float age;
uniform float flavor;
float noise3(vec3 p){
 vec3 i=floor(p),f=fract(p);
 f=f*f*(3.-2.*f);
 vec2 uv=i.xy+f.xy+vec2(37.,17.)*i.z+.5;
 vec2 pair=texture2D(field,uv/256.).rg;
 return mix(pair.r,pair.g,f.z);
}
void main(){
 float t=age;
 float grow=1.-exp(-10.*t);
 float radius=.095+.57*grow;
 vec2 xy=plane/radius;
 xy.x*=flavor==1.?1.14:.94;
 xy.y*=flavor==2.?.82:1.;
 float d=length(xy);
 if(d>1.65)discard;
 float jitter=.32*fract(sin(dot(floor(gl_FragCoord.xy),vec2(12.9898,78.233)))*4375.545);
 vec4 sum=vec4(0.);
 for(int i=0;i<24;i++){
   float z=(float(i)+jitter)*.12-1.44;
   vec3 p=vec3(xy,z);
   float dist=length(p);
   if(dist>1.56)continue;
   vec3 q=p*(1.45+.94*grow)+vec3(flavor*17.,-2.1*t,1.3*t);
   float n=noise3(q)*.55+noise3(q*2.15)*.28+noise3(q*4.5)*.12+noise3(q*9.)*.05;
   float density=1.-dist+(n-.51)*1.85;
   float fade=smoothstep(.42,1.15,t);
   float a=smoothstep(-.04,.2,density-.55*fade)*.46*(1.-fade);
   float heat=clamp(.98+density*.62+(n-.5)*1.55-t*2.1,0.,1.);
   vec3 soot=mix(vec3(.078,.056,.068),vec3(.39,.32,.28),clamp(n+xy.y*.3,0.,1.));
   vec3 fire=mix(vec3(.95,.11,.012),vec3(1.,.61,.055),smoothstep(.22,.75,heat));
   fire=mix(fire,vec3(1.,1.,.82),smoothstep(.73,1.,heat));
   vec3 c=mix(soot,fire,smoothstep(.1,.37,heat));
   c+=vec3(.9,.44,.09)*exp(-3.9*dist)*max(0.,1.-t*2.);
   sum+=vec4(c*a,a)*(1.-sum.a);
   if(sum.a>.98)break;
 }
 float glow=exp(-d*d*1.6)*max(0.,1.-t*2.5);
 sum+=vec4(vec3(1.,.48,.05),1.)*glow*(1.-sum.a);
 // Keep the outer blast while clearing the target as the smoke cools.
 float clearCenter=smoothstep(.12,.52,t)*(1.-smoothstep(.25,1.13,d));
 float opacity=(1.-.74*clearCenter)*(1.-.50*smoothstep(.29,.84,t));
 gl_FragColor=vec4(sum.rgb/max(.0001,sum.a),sum.a*opacity*.82);
}`;

export function createImpacts(scene: Scene) {
  let seed = 519;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const data = new Uint8Array(256 * 256 * 4);
  for (let i = 0; i < data.length; i += 4) data[i] = random() * 256;
  for (let i = 0; i < 65536; i++)
    data[i * 4 + 1] =
      data[4 * ((((i >> 8) + 17) & 255) * 256 + ((i + 37) & 255))];
  const texture = RawTexture.CreateRGBATexture(
    data,
    256,
    256,
    scene,
    false,
    false,
    Texture.BILINEAR_SAMPLINGMODE,
  );
  texture.wrapU = texture.wrapV = Texture.WRAP_ADDRESSMODE;
  const gas = new ShaderMaterial(
    "combustion",
    scene,
    { vertexSource, fragmentSource },
    {
      attributes: ["position"],
      uniforms: ["worldViewProjection", "age", "flavor"],
      samplers: ["field"],
      needAlphaBlending: true,
    },
  );
  gas.setTexture("field", texture);
  const plume = CreatePlane("blast volume", { size: 1 }, scene);
  plume.material = gas;
  plume.rotation.x = pitch;
  const light = new PointLight("impact light", Vector3.Zero(), scene);
  light.diffuse = new Color3(1, 0.42, 0.08);
  light.range = 6;
  const surface = (name: string, hex: string) => {
    const m = new StandardMaterial(name, scene);
    m.disableLighting = true;
    m.emissiveColor = Color3.FromHexString(hex);
    return m;
  };
  const ringMat = surface("heat", "#ffcc66");
  const ring = CreateTorus(
    "pressure front",
    { diameter: 2, thickness: 0.055, tessellation: 72 },
    scene,
  );
  ring.material = ringMat;
  const amber = surface("ember", "#ff7727"),
    hot = surface("spark", "#fff6ad");
  const rock = new StandardMaterial("charred fragments", scene);
  rock.diffuseColor = new Color3(0.22, 0.12, 0.08);
  rock.specularColor = Color3.Black();
  const debris = Array.from({ length: 68 }, (_, i) => {
    const mesh = CreateIcoSphere(
      "fragment",
      { radius: 1, subdivisions: 1 },
      scene,
    );
    mesh.material = i % 6 === 0 ? rock : i % 3 ? amber : hot;
    return {
      mesh,
      a: i * 2.4,
      speed: 2.5 + random() * 6,
      lift: 2 + random() * 6,
      life: 0.36 + random() * 0.61,
    };
  });
  const hide = () => {
    plume.setEnabled(false);
    ring.setEnabled(false);
    light.intensity = 0;
    for (const e of debris) e.mesh.setEnabled(false);
  };
  // Warm the ray-marching program before the first live impact.
  void gas.forceCompilationAsync(plume);
  const flecks = Array.from({ length: 10 }, (_, i) => {
    const mesh = CreateIcoSphere(
      "hit spark",
      { radius: 1, subdivisions: 1 },
      scene,
    );
    mesh.material = i % 2 ? amber : hot;
    return mesh;
  });
  let active = false;
  hide();
  // Keep the blast independent of the latest bullet and of render frame rate.
  return (battle: Battle, ms: number, after: number) => {
    const last = battle.events[battle.cursor - 1];
    const pulse = last?.kind === "player";
    const landed = last && !last.cleared && !battle.blocked(last.at);
    const elapsed = last ? ms + after - last.at : 999;
    const duration = pulse ? 270 : 96;
    flecks.forEach((m, i) => {
      const visible =
        !!landed &&
        ms >= 0 &&
        elapsed >= 0 &&
        elapsed < duration &&
        (pulse || last.kind === "gun" || last.kind === "arrow");
      m.setEnabled(visible);
      if (!visible) return;
      const a = i * 2.4 + last.at * 0.29,
        p = elapsed / duration;
      const r = (pulse ? 2.3 : 0.72) * p * (1 + (i % 3) * 0.29);
      const size = (1 - p) * (pulse ? 0.05 : 0.021);
      m.position.set(
        r * Math.cos(a),
        0.15 + r * Math.sin(a) - p * p * 0.23,
        -1.9,
      );
      m.rotation.z = a;
      m.scaling.set(size * 6, size, size);
    });
    const event = battle.events.find(
      (e) =>
        !e.cleared &&
        e.at <= ms &&
        (e.kind === "bomb" || e.kind === "rocket" || e.kind === "meteor") &&
        ms + after - e.at < 1300 &&
        !battle.blocked(e.at),
    );
    if (!event) {
      if (active) hide();
      active = false;
      return 0;
    }
    active = true;
    const rocket = event.kind === "rocket",
      meteor = event.kind === "meteor";
    const t = (ms + after - event.at) / 1000,
      age = t / (rocket ? 0.78 : meteor ? 1.07 : 1);
    const dir = event.direction ?? 1;
    const size = rocket ? 3.3 : meteor ? 4.3 : 4.5;
    const y = rocket ? 0.87 : -0.5;
    const x = rocket ? dir * 0.62 : 0;
    plume.setEnabled(age < 1.15);
    plume.position.set(x, y + t * (meteor ? 2.35 : 1.66), -2.05);
    plume.scaling.set(size, size * (rocket ? 0.84 : 1), 1);
    gas.setFloat("age", age);
    gas.setFloat("flavor", rocket ? 1 : meteor ? 2 : 0);
    light.position.set(x, y, -2.6);
    light.intensity = 4.8 * Math.exp(-age * 8);
    ring.setEnabled(age < 0.48);
    ring.position.set(x, rocket ? 0.12 : floorY + 0.09, -0.22);
    ring.rotation.x = rocket ? 1.09 : 0;
    ring.scaling.setAll((rocket ? 2.65 : 4.2) * (1 - Math.exp(-age * 6)));
    ringMat.alpha = Math.max(0, 1 - age / 0.48);
    debris.forEach(({ mesh, a, speed, lift, life }, i) => {
      const end = life * (meteor ? 1.15 : rocket ? 0.7 : 1);
      mesh.setEnabled(t < end);
      if (t >= end) return;
      const stone = i % 6 === 0;
      const vx = Math.cos(a) * speed + (rocket ? -dir * 2 : 0);
      const vy = lift * (meteor ? 1.18 : 1) - (rocket ? 3 : 0);
      const vz = Math.sin(a) * speed;
      mesh.position.set(x + vx * t, y + vy * t - 8.5 * t * t, -1.72 + vz * t);
      const r = (stone ? 0.132 : 0.032) * (1 - t / end);
      mesh.scaling.set(r, r * (stone ? 1.5 : 5.6), r);
      mesh.rotation.z = stone ? a + t * 7 : Math.atan2(-vx, vy - 17 * t);
    });
    return Math.exp(-age * 8) * (rocket ? 0.18 : 0.26);
  };
}
