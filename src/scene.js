// محرك المشهد: صفائح موحّدة (InstancedMesh) تنتقل بين الأشكال.
import {
  WebGLRenderer, Scene, PerspectiveCamera, InstancedMesh, InstancedBufferAttribute, BufferAttribute, DynamicDrawUsage, MeshStandardMaterial,
  MeshDepthMaterial, RGBADepthPacking, PMREMGenerator, Mesh, BoxGeometry, PlaneGeometry, MeshBasicMaterial, ShadowMaterial,
  DirectionalLight, Group, Matrix4, Quaternion, Vector3, Color, Euler, ShaderMaterial, ACESFilmicToneMapping, PCFShadowMap, BackSide, AdditiveBlending,
} from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { N, buildForms } from "./forms.js";

const BEVEL = 0.03;

// استوديو إضاءة: لوحات مضيئة حول المجسم تنعكس على الذهب
function studio(renderer) {
  const s = new Scene(), box = new BoxGeometry(1, 1, 1), add = (p, k, c, i) => {
    const m = new Mesh(box, new MeshBasicMaterial({ color: new Color(c).multiplyScalar(i) })); m.position.set(...p); m.scale.set(...k); m.lookAt(0, 0, 0); s.add(m);
  };
  s.add(new Mesh(new BoxGeometry(30, 30, 30), new MeshBasicMaterial({ color: new Color("#0a1512").multiplyScalar(1), side: BackSide })));
  add([0, 11, 3], [12, 5, 0.2], "#fff3d9", 9);
  add([-11, 3, 4], [2.2, 13, 0.2], "#ffe2ac", 12);
  add([11, 1, 5], [1.2, 14, 0.2], "#fffaf0", 9);
  add([6, 5, 11], [3.2, 5, 0.2], "#fff6e6", 5);
  add([-5, -2, 11], [6, 1.0, 0.2], "#ffdca0", 3);
  add([0, -11, 0], [14, 14, 0.2], "#3b2f18", 1.6);
  add([0, 2, -12], [18, 3, 0.2], "#bfe8d6", 2.4);
  const g = new PMREMGenerator(renderer), rt = g.fromScene(s, 0.025);
  g.dispose(); return rt.texture;
}

const VERT_HEAD = `attribute vec3 aCorner; attribute vec3 iSize; attribute vec3 iLook; varying vec3 vLook; uniform float uBevel;\n#include <common>`;
const VERT_POS = `float bv = min(uBevel, min(iSize.x, min(iSize.y, iSize.z)) * .48); vec3 transformed = aCorner * (iSize * .5 - bv) + position * bv; vLook = iLook;`;

export function createScene(canvas, { shadows = true, dpr = 2 } = {}) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.toneMapping = ACESFilmicToneMapping; renderer.toneMappingExposure = 1.02;
  renderer.shadowMap.enabled = shadows; renderer.shadowMap.type = PCFShadowMap;
  let ratio = Math.min(dpr, window.devicePixelRatio || 1); renderer.setPixelRatio(ratio);

  const scene = new Scene(), camera = new PerspectiveCamera(26, 1, 0.1, 60);
  camera.position.set(0, 0, 14);
  scene.environment = studio(renderer);

  // هالة ضوء خلف المجسم بلون المشهد
  const halo = new Mesh(new PlaneGeometry(1, 1), new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, premultipliedAlpha: true, uniforms: { c: { value: new Color("#1c5a48") } },
    vertexShader: "varying vec2 v; void main(){ v = uv - .5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }",
    fragmentShader: "varying vec2 v; uniform vec3 c; void main(){ float d = length(v) * 2.; float a = pow(max(0., 1. - d), 2.2); float n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898,78.233))) * 43758.5453); a += (n - .5) / 160. * step(.001, a); gl_FragColor = vec4(c * a, 0.); }",
  }));
  halo.scale.setScalar(13); halo.position.z = -5; scene.add(halo);

  const geo = new RoundedBoxGeometry(1, 1, 1, 2, 0.1), pos = geo.attributes.position, corner = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) for (let k = 0; k < 3; k++) {
    const v = pos.getComponent(i, k), s = Math.sign(v) || 1; corner[i * 3 + k] = s; pos.setComponent(i, k, (v - s * 0.4) / 0.1);
  }
  geo.setAttribute("aCorner", new BufferAttribute(corner, 3));
  const dyn = (n) => { const a = new InstancedBufferAttribute(new Float32Array(N * n), n); a.setUsage(DynamicDrawUsage); return a; };
  const size = dyn(3), look = dyn(3); geo.setAttribute("iSize", size); geo.setAttribute("iLook", look);

  const mat = new MeshStandardMaterial({ metalness: 1, roughness: 0.3, envMapIntensity: 1 });
  const patch = (sh) => {
    sh.uniforms.uBevel = { value: BEVEL };
    sh.vertexShader = sh.vertexShader.replace("#include <common>", VERT_HEAD).replace("#include <begin_vertex>", VERT_POS);
  };
  mat.onBeforeCompile = (sh) => {
    patch(sh);
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "varying vec3 vLook;\n#include <common>")
      .replace("#include <metalnessmap_fragment>", "float metalnessFactor = vLook.x;")
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = vLook.y;")
      .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance += diffuseColor.rgb * vLook.z;");
  };
  const mesh = new InstancedMesh(geo, mat, N); mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.setColorAt(0, new Color(1, 1, 1)); mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = shadows;
  const depth = new MeshDepthMaterial({ depthPacking: RGBADepthPacking }); depth.onBeforeCompile = patch; mesh.customDepthMaterial = depth;

  const root = new Group(), turn = new Group(); root.add(turn); turn.add(mesh); scene.add(root);
  const key = new DirectionalLight("#fff0d2", 2.1); key.position.set(-3.5, 7, 6); root.add(key, key.target);
  if (shadows) { key.castShadow = true; key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 20 }); key.shadow.bias = -0.0006; key.shadow.normalBias = 0.02; key.shadow.radius = 5; }
  const floor = new Mesh(new PlaneGeometry(24, 24), new ShadowMaterial({ opacity: 0.3 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; if (shadows) turn.add(floor);

  const forms = buildForms();
  const st = { a: "scatter", b: "dot", t: 0, ptr: { x: 0, y: 0, on: 0 }, spin: 0, press: 0 };
  const mk = () => ({ p: new Vector3(), q: new Quaternion(), s: new Vector3(), c: new Color(), look: [0, 0, 0] });
  const A = mk(), B = mk(), m4 = new Matrix4(), one = new Vector3(1, 1, 1), sq = new Quaternion(), ax = new Vector3(), slip = new Vector3(0.3, 0.36, 0.022), leaf = new Color("#C9A96E"), leaf2 = new Color("#E8D5AA"), e1 = new Euler(), qa = new Quaternion(), qb = new Quaternion();
  const load = (f, i, o, time) => { const pl = f.plates[i]; o.p.copy(pl.p); o.q.copy(pl.q); o.s.copy(pl.s); o.c.copy(pl.c); o.look[0] = pl.look[0]; o.look[1] = pl.look[1]; o.look[2] = pl.look[2]; f.tick && f.tick(pl, o, time, st.ptr); };
  const ease = (x) => x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  const clamp = (x) => Math.min(1, Math.max(0, x));

  function update(time) {
    const fa = forms[st.a], fb = forms[st.b], t = st.t, moving = t > 0 && t < 1;
    for (let i = 0; i < N; i++) {
      let o = A;
      if (t >= 1) load(fb, i, (o = A), time); else {
        load(fa, i, A, time);
        if (moving) {
          load(fb, i, B, time);
          // بين الشكلين: كل الصفائح تصير ورق ذهب على شريط لولبي واحد، ثم تركب مكانها
          const u = i / (N - 1), lt = clamp((t - u * 0.3) / 0.7), e = ease(lt), w = Math.pow(Math.sin(lt * Math.PI), 0.75);
          const th = u * Math.PI * 4.2 - t * 5.2, r = 1.15 + 0.95 * Math.sin(u * Math.PI) + 0.1 * Math.sin(u * 40);
          A.p.lerp(B.p, e); A.q.slerp(B.q, e); A.s.lerp(B.s, e); A.c.lerp(B.c, e);
          for (let k = 0; k < 3; k++) A.look[k] += (B.look[k] - A.look[k]) * e;
          A.p.lerp(ax.set(Math.sin(th) * r, (u - 0.5) * 3.9 + 0.25 * Math.sin(th * 0.5), Math.cos(th) * r), w);
          sq.setFromEuler(e1.set(0.5 * Math.sin(u * 9 + t * 4), th, 0.42, "YXZ")); A.q.slerp(sq, w);
          A.s.lerp(slip, w); A.c.lerp(i % 5 ? leaf : leaf2, w * 0.8);
          A.look[0] += (1 - A.look[0]) * w; A.look[1] += (0.24 - A.look[1]) * w; A.look[2] *= 1 - w;
        }
      }
      mesh.setMatrixAt(i, m4.compose(o.p, o.q, one)); size.setXYZ(i, o.s.x, o.s.y, o.s.z); look.setXYZ(i, ...o.look); mesh.instanceColor.setXYZ(i, o.c.r, o.c.g, o.c.b);
    }
    mesh.instanceMatrix.needsUpdate = size.needsUpdate = look.needsUpdate = mesh.instanceColor.needsUpdate = true;
    const k = ease(clamp(t)), P = st.ptr;
    qa.setFromEuler(e1.set(...fa.rot)); qb.setFromEuler(e1.set(...fb.rot)); qa.slerp(qb, k);
    sq.setFromEuler(e1.set(-P.y * 0.12, P.x * 0.2 + Math.sin(time * 0.35) * 0.09 + st.spin, 0)); turn.quaternion.copy(sq).multiply(qa);
    turn.scale.setScalar((fa.scale + (fb.scale - fa.scale) * k) * (1 - st.press * 0.08)); floor.position.y = fa.floor + (fb.floor - fa.floor) * k; floor.material.opacity = 0.3 * (1 - Math.sin(Math.PI * clamp(t)) * 0.8);
    root.position.y = root.userData.y + Math.sin(time * 0.7) * 0.03;
  }

  let W = 1, H = 1; root.userData.y = 0;
  return {
    forms: Object.keys(forms), state: st, renderer,
    resize(w, h) { W = w; H = h; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); },
    /** يضع مركز المجسم على نقطة داخل اللوحة بالبكسل، وبنصف قطر بالبكسل */
    place(x, y, r) {
      const vis = 2 * Math.tan((camera.fov * Math.PI) / 360) * 14, px = vis / H;
      root.position.x = (x - W / 2) * px; root.userData.y = (H / 2 - y) * px; root.scale.setScalar((r * px) / 2.45);
      halo.position.x = root.position.x * 1.35; halo.position.y = root.userData.y * 1.35; halo.scale.setScalar(Math.max(4, r * px * 6.4));
    },
    tone(hex) { halo.material.uniforms.c.value.copy(hex); },
    degrade() { if (ratio > 1) ratio = Math.max(1, ratio * 0.75); else if (key.castShadow) { key.castShadow = false; } else return false; renderer.setPixelRatio(ratio); renderer.setSize(W, H, false); return true; },
    render(time) { update(time); renderer.render(scene, camera); },
    dispose() { renderer.dispose(); },
  };
}
