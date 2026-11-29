import * as T from 'three';
import type { Quality } from '../ui/preferences';

export function pipeline(canvas: HTMLCanvasElement) {
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: false,
    antialias: false,
    powerPreference: 'high-performance',
  });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene();
  scene.background = new T.Color(0x202b26);
  scene.fog = new T.FogExp2(0x27332e, 0.054);
  scene.add(new T.HemisphereLight(0xb1c3b8, 0x574e43, 0.5));
  const camera = new T.PerspectiveCamera(62, 1, 0.06, 75);
  scene.add(camera);
  const flashlight = new T.SpotLight(0xf5eed1, 37, 19, 0.45, 0.64, 1.3);
  flashlight.position.set(0.12, -0.16, -0.03);
  flashlight.target.position.set(0, -0.18, -8);
  flashlight.castShadow = true;
  flashlight.shadow.mapSize.set(512, 512);
  flashlight.shadow.bias = -0.001;
  flashlight.visible = false;
  camera.add(flashlight, flashlight.target);
  const rt = new T.WebGLRenderTarget(1, 1, {
    minFilter: T.LinearFilter,
    magFilter: T.NearestFilter,
  });
  const screen = new T.Scene(),
    ortho = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const shader = new T.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      damage: { value: 0 },
      pulse: { value: 0 },
      frame: { value: rt.texture },
      time: { value: 0 },
      resolution: { value: new T.Vector2() },
      effects: { value: 1 },
      motion: { value: 1 },
    },
    vertexShader:
      'varying vec2 uv0; void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `
      uniform sampler2D frame; uniform float time,effects,damage,pulse,motion;uniform vec2 resolution;varying vec2 uv0;
      float noise(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.54);}
      void main(){
        vec2 uv=uv0;vec2 d=uv-.5;
        uv.x+=motion*effects*damage*.0015*sin(uv.y*21.+time*1.6)*smoothstep(.12,.5,length(d));
        float band=exp(-abs(uv.y-fract(time*.083))*135.);
        uv.x+=motion*effects*.0008*band*sin(time*2.);
        vec2 split=effects*d*(.00095+damage*.005);
        vec3 c=vec3(texture2D(frame,uv+split).r,texture2D(frame,uv).g,texture2D(frame,uv-split).b);
        c=c/(c+vec3(.96))*1.29;
        c=pow(c,vec3(1.13));
        c=mix(vec3(dot(c,vec3(.24,.66,.10))),c,1.08);
        c*=1.-(.56+pulse*.28+damage*.15)*dot(d,d);
        c=pow(max(c,0.),vec3(1./2.2));
        float grain=noise(floor(uv*resolution)+mod(floor(time*14.),101.));
        c+=effects*((grain-.5)*.035-.006*cos(uv.y*resolution.y*3.1416));
        float bayer=mod(floor(gl_FragCoord.x),2.)*2.+mod(floor(gl_FragCoord.y),2.);
        vec3 quant=floor(c*50.+(bayer+.5)/4.)/50.;
        c=mix(c,quant,effects*.48);
        c=mix(vec3(dot(c,vec3(.25,.63,.12))),c,.89);
        c+=vec3(-.009,.003,.006)*(1.-smoothstep(.1,.65,max(c.g,c.r)));
        gl_FragColor=vec4(c,1.);
      }`,
  });
  screen.add(new T.Mesh(new T.PlaneGeometry(2, 2), shader));
  let preset: Quality = 'adaptive';
  let quality = 1,
    frameSum = 0,
    sampleCount = 0,
    fastWindows = 0;
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    const scale = quality * Math.min(1.35, window.devicePixelRatio, 1500 / w);
    renderer.setPixelRatio(scale);
    renderer.setSize(w, h, false);
    rt.setSize(
      Math.max(1, Math.floor(w * scale * 0.8)),
      Math.max(1, Math.floor(h * scale * 0.8)),
    );
    shader.uniforms.resolution.value.set(w * scale, h * scale);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  // Average a window of frames so shader compilation or one dropped frame
  // cannot change resolution. The DOM monitor always stays at native resolution.
  function adapt(seconds: number) {
    if (preset !== 'adaptive' || seconds <= 0 || document.hidden) return;
    frameSum += Math.min(0.5, seconds);
    sampleCount++;
    if (sampleCount < 20) return;
    const average = frameSum / sampleCount;
    frameSum = sampleCount = 0;
    fastWindows = average < 0.019 ? fastWindows + 1 : 0;
    let next = quality;
    if (average > 0.045)
      next = Math.max(0.38, quality * (average > 0.095 ? 0.65 : 0.84));
    else if (fastWindows >= 8) {
      next = Math.min(1, quality + 0.075);
      fastWindows = 0;
    }
    if (next !== quality) {
      quality = next;
      resize();
    }
  }
  window.addEventListener('resize', resize);
  resize();
  function render(t: number) {
    shader.uniforms.time.value = t;
    renderer.setRenderTarget(rt);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    renderer.render(screen, ortho);
  }
  function setQuality(mode: Quality) {
    if (mode === preset) return;
    preset = mode;
    quality = mode === 'economy' ? 0.52 : 1;
    frameSum = sampleCount = fastWindows = 0;
    renderer.shadowMap.enabled = mode !== 'economy';
    resize();
  }
  // Snap only lit geometry. Text, interactable labels and screen-space UI retain precision.
  function styleMaterials() {
    const seen = new Set<T.Material>();
    scene.traverse((o) => {
      if (
        !(o instanceof T.Mesh) ||
        !(o.material instanceof T.MeshStandardMaterial) ||
        seen.has(o.material)
      )
        return;
      seen.add(o.material);
      o.material.onBeforeCompile = (program) => {
        program.uniforms.retroResolution = shader.uniforms.resolution;
        program.uniforms.retroMotion = shader.uniforms.motion;
        program.uniforms.retroEffects = shader.uniforms.effects;
        const varyings = '#ifdef USE_MAP\nvarying vec3 affineUV;\n#endif\n';
        program.vertexShader =
          varyings +
          'uniform vec2 retroResolution; uniform float retroMotion,retroEffects;\n' +
          program.vertexShader.replace(
            '#include <project_vertex>',
            `#include <project_vertex>
        #ifdef USE_MAP
          affineUV=vec3(vMapUv*gl_Position.w,gl_Position.w);
        #endif
        if(gl_Position.w>.2){
          vec2 grid=max(vec2(1.),retroResolution*.30);
          vec2 ndc=gl_Position.xy/gl_Position.w;
          gl_Position.xy=mix(ndc,floor(ndc*grid+.5)/grid,.28*retroMotion*retroEffects)*gl_Position.w;
        }`,
          );
        // Bound affine interpolation error on long corridor polygons.
        program.fragmentShader =
          varyings +
          'uniform float retroEffects,retroMotion;\n' +
          program.fragmentShader.replace(
            '#include <map_fragment>',
            T.ShaderChunk.map_fragment.replace(
              'vMapUv',
              '(vMapUv + retroEffects*retroMotion*.14*clamp(affineUV.xy/max(.01,affineUV.z)-vMapUv,vec2(-.045),vec2(.045)))',
            ),
          );
      };
    });
  }
  function dispose() {
    window.removeEventListener('resize', resize);
    const geos = new Set<T.BufferGeometry>(),
      mats = new Set<T.Material>(),
      textures = new Set<T.Texture>();
    for (const root of [scene, screen])
      root.traverse((o) => {
        const draw = o as T.Mesh;
        if (draw.geometry) geos.add(draw.geometry);
        if (draw.material)
          for (const m of Array.isArray(draw.material)
            ? draw.material
            : [draw.material])
            mats.add(m);
        if (o instanceof T.Light && 'shadow' in o)
          (o.shadow as T.LightShadow)?.dispose();
      });
    for (const m of mats) {
      for (const val of Object.values(m))
        if (val instanceof T.Texture) textures.add(val);
      m.dispose();
    }
    geos.forEach((g) => g.dispose());
    textures.forEach((t) => t.dispose());
    rt.dispose();
    renderer.dispose();
  }
  return {
    renderer,
    scene,
    camera,
    flashlight,
    shader,
    render,
    adapt,
    setQuality,
    styleMaterials,
    dispose,
  };
}
