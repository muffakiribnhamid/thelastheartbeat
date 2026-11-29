import * as T from 'three';
import { seeded } from '../world/surfaces';

// Translucent lamp halos and rough floor reflections share a procedural falloff map.
export function atmosphere(scene: T.Scene) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const g = canvas.getContext('2d')!,
    gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,.83)');
  gr.addColorStop(0.18, 'rgba(255,255,255,.38)');
  gr.addColorStop(0.55, 'rgba(255,255,255,.085)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 128);
  const map = new T.CanvasTexture(canvas);
  function halo(
    x: number,
    y: number,
    z: number,
    color: number,
    w: number,
    h: number,
    opacity: number,
  ) {
    const s = new T.Sprite(
      new T.SpriteMaterial({
        map,
        color,
        opacity,
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    );
    s.position.set(x, y, z);
    s.scale.set(w, h, 1);
    scene.add(s);
  }
  for (const z of [-0.5, -11.8, -17, 5.8])
    halo(0, 3.33, z, 0xd1dfc2, 2.9, 1.24, 0.48);
  for (const z of [-1.95, -8.3, -18])
    halo(2.62, 2.67, z, 0xff3b16, 2.55, 2.4, 1.0);
  for (const [x, z, w, d] of [
    [0.91, -0.2, 1.95, 3.45],
    [-2.36, 1.03, 1.85, 1.38],
    [0.99, -1.98, 1.05, 1.08],
    [-6.9, -3.75, 1.82, 1.32],
    [-6.55, -6.38, 1.9, 3.4],
  ]) {
    const shadow = new T.Mesh(
      new T.PlaneGeometry(w, d),
      new T.MeshBasicMaterial({
        map,
        color: 0x080a09,
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
      }),
    );
    shadow.position.set(x, 0.019, z);
    shadow.rotation.x = -Math.PI / 2;
    scene.add(shadow);
  }
  // A feathered cone suggests particulate light without ray marching.
  const shaft = new T.Mesh(
    new T.ConeGeometry(0.87, 1.86, 20, 1, true),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
      vertexShader:
        'varying vec2 st; varying vec3 n,eye;void main(){st=uv;vec4 p=modelViewMatrix*vec4(position,1.);eye=normalize(-p.xyz);n=normalize(normalMatrix*normal);gl_Position=projectionMatrix*p;}',
      fragmentShader:
        'varying vec2 st;varying vec3 n,eye;void main(){float a=pow(abs(dot(normalize(n),normalize(eye))),1.7)*smoothstep(0.,.52,st.y)*(1.-smoothstep(.8,1.,st.y));gl_FragColor=vec4(.81,.8,.62,.056*a);}',
    }),
  );
  shaft.position.set(1.04, 1.47, -0.11);
  shaft.rotation.x = -0.2;
  scene.add(shaft);
  const rand = seeded(226);
  const f = document.createElement('canvas');
  f.width = 128;
  f.height = 256;
  const ctx = f.getContext('2d')!;
  for (let y = 0; y < 256; y++) {
    const fade = Math.sin((Math.PI * y) / 256) ** 1.3;
    for (let i = 0; i < 12; i++) {
      const x = (rand() + rand() + rand()) / 3,
        w = 3 + rand() * 17;
      ctx.fillStyle =
        'rgba(255,255,255,' +
        fade * (1 - Math.abs(x - 0.5) * 1.9) * rand() * 0.4 +
        ')';
      ctx.fillRect(x * 128 - w / 2, y, w, 1);
    }
  }
  const reflection = new T.CanvasTexture(f);
  for (const [x, z, w, h, color, opacity] of [
    [1.72, -0.2, 2.1, 4.8, 0xff3c18, 0.63],
    [0, 1.1, 2.1, 3.8, 0xbdcfb8, 0.42],
    [-0.1, -9.5, 2.1, 4.8, 0xc7e0ce, 0.53],
    [1.6, -7.8, 1.7, 4, 0xff412a, 0.6],
  ]) {
    const m = new T.Mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({
        map: reflection,
        color,
        opacity,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    );
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.016, z);
    scene.add(m);
  }
  const points = new Float32Array(145 * 3);
  for (let i = 0; i < points.length; i += 3) {
    points[i] = (rand() - 0.5) * 5.8;
    points[i + 1] = rand() * 3.6;
    points[i + 2] = rand() * 30 - 23;
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(points, 3));
  const dust = new T.Points(
    geo,
    new T.PointsMaterial({
      color: 0xb6c5b2,
      size: 0.012,
      opacity: 0.28,
      transparent: true,
      depthWrite: false,
    }),
  );
  scene.add(dust);
  return dust;
}
