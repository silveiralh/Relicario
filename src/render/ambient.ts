// Partículas do ar de cada fase: chuva, neve, brasas, cinzas, fumaça, névoa rasteira, vaga-lumes,
// poeira, pó de estrela, faíscas arcanas e folhas. Tudo na placa de vídeo: cada tipo é um único
// THREE.Points cujo movimento é calculado no shader e "dá a volta" numa caixa que segue a câmera,
// então custa quase nada no celular e nunca acaba.
import * as THREE from 'three';
import type { AmbientKind } from './mood';

interface Spec {
  /** tamanho da caixa (x/z e altura) e base vertical relativa ao piso do mago */
  box: [number, number]; y0: number;
  vel: [number, number, number]; jitter: number; // velocidade média e variação
  sway: number; swayF: number; // balanço lateral
  size: [number, number]; alpha: number; add: boolean;
  shape: 0 | 1 | 2 | 3; // 0 ponto suave, 1 risco vertical (chuva), 2 nuvem, 3 folha
  twinkle: number; // pisca (0 = não)
  fade: 0 | 1; // 1 = nasce e some ao longo da altura (brasas, faíscas)
}

const S: Record<AmbientKind, Spec> = {
  chuva: { box: [44, 22], y0: -3, vel: [-2, -26, -1.2], jitter: 0.15, sway: 0, swayF: 0, size: [0.7, 1.05], alpha: 0.22, add: false, shape: 1, twinkle: 0, fade: 0 },
  neve: { box: [40, 16], y0: -2, vel: [-0.5, -2.2, -0.35], jitter: 0.45, sway: 0.9, swayF: 0.8, size: [0.16, 0.32], alpha: 0.95, add: false, shape: 0, twinkle: 0, fade: 0 },
  brasas: { box: [40, 12], y0: -3, vel: [0.25, 2.2, 0.2], jitter: 0.5, sway: 0.7, swayF: 1.6, size: [0.12, 0.24], alpha: 1, add: true, shape: 0, twinkle: 0.6, fade: 1 },
  cinzas: { box: [40, 14], y0: -2, vel: [0.3, -0.7, 0.2], jitter: 0.5, sway: 1.1, swayF: 0.6, size: [0.08, 0.15], alpha: 0.7, add: false, shape: 0, twinkle: 0, fade: 0 },
  fumaca: { box: [44, 10], y0: -4, vel: [0.35, 0.9, 0.25], jitter: 0.3, sway: 0.8, swayF: 0.15, size: [4.5, 7], alpha: 0.32, add: false, shape: 2, twinkle: 0, fade: 1 },
  nevoa: { box: [44, 1.6], y0: 0.1, vel: [0.45, 0, 0.3], jitter: 0.5, sway: 0.6, swayF: 0.1, size: [5, 8], alpha: 0.11, add: false, shape: 2, twinkle: 0, fade: 0 },
  vagalumes: { box: [34, 3.5], y0: 0.4, vel: [0, 0, 0], jitter: 0, sway: 1.4, swayF: 0.35, size: [0.14, 0.22], alpha: 1, add: true, shape: 0, twinkle: 1, fade: 0 },
  poeira: { box: [32, 6], y0: 0.3, vel: [0.08, 0.06, 0.05], jitter: 1, sway: 0.5, swayF: 0.2, size: [0.05, 0.1], alpha: 0.6, add: true, shape: 0, twinkle: 0.3, fade: 0 },
  estrelas: { box: [36, 8], y0: 0.2, vel: [0, 0.35, 0], jitter: 0.5, sway: 0.4, swayF: 0.3, size: [0.1, 0.2], alpha: 1, add: true, shape: 0, twinkle: 1, fade: 1 },
  faiscas: { box: [34, 6], y0: 0, vel: [0, 1.4, 0], jitter: 0.6, sway: 0.5, swayF: 1.2, size: [0.07, 0.13], alpha: 1, add: true, shape: 0, twinkle: 0.5, fade: 1 },
  folhas: { box: [40, 12], y0: -1, vel: [0.7, -1.1, 0.4], jitter: 0.4, sway: 1.6, swayF: 0.7, size: [0.22, 0.34], alpha: 0.95, add: false, shape: 3, twinkle: 0, fade: 0 },
};

const VERT = /* glsl */`
  attribute vec4 seed; // xyz posição inicial na caixa (0..1), w sorteio
  uniform float uT, uPx, uSway, uSwayF, uJit, uFade; uniform vec3 uCenter, uBox, uVel; uniform vec2 uSize;
  varying float vA; varying float vR;
  void main() {
    float r = seed.w;
    vec3 v = uVel * (1.0 + (r - 0.5) * 2.0 * uJit);
    vec3 p = seed.xyz * uBox + v * uT;
    p.x += sin(uT * uSwayF * 6.2831 + r * 40.0) * uSway;
    p.z += cos(uT * uSwayF * 5.3 + r * 23.0) * uSway;
    p.y += sin(uT * uSwayF * 3.1 + r * 17.0) * uSway * 0.25;
    // dá a volta na caixa em volta do centro (o mago)
    vec3 lo = uCenter - vec3(uBox.x, 0.0, uBox.z) * 0.5;
    vec3 q = mod(p - lo, uBox) + lo;
    float h = mod(p.y, uBox.y) / uBox.y;
    q.y = uCenter.y + h * uBox.y;
    vA = uFade > 0.5 ? smoothstep(0.0, 0.15, h) * (1.0 - smoothstep(0.55, 1.0, h)) : 1.0;
    // some perto das bordas da caixa para não "piscar" na volta
    vec2 e = abs(q.xz - uCenter.xz) / (uBox.xz * 0.5);
    vA *= 1.0 - smoothstep(0.8, 1.0, max(e.x, e.y));
    vR = r;
    vec4 mv = modelViewMatrix * vec4(q, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = mix(uSize.x, uSize.y, fract(r * 7.13)) * uPx;
  }`;

const FRAG = /* glsl */`
  uniform vec3 uColor; uniform float uAlpha, uT, uTw; uniform int uShape;
  varying float vA; varying float vR;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float a;
    if (uShape == 1) { a = (1.0 - smoothstep(0.01, 0.04, abs(c.x))) * (1.0 - smoothstep(0.25, 0.5, abs(c.y))); }
    else if (uShape == 2) { float d = length(c) * 2.0; a = pow(max(0.0, 1.0 - d), 1.6) * (0.75 + 0.25 * sin(vR * 50.0 + c.x * 6.0)); }
    else if (uShape == 3) {
      float an = vR * 6.28 + uT * (0.8 + vR); vec2 d = mat2(cos(an), -sin(an), sin(an), cos(an)) * c;
      a = 1.0 - smoothstep(0.85, 1.0, length(d * vec2(2.0, 4.4)));
    }
    else { float d = length(c) * 2.0; a = pow(max(0.0, 1.0 - d), 2.2) + (1.0 - smoothstep(0.0, 0.25, d)) * 0.6; }
    float tw = 1.0 - uTw + uTw * (0.5 + 0.5 * sin(uT * (2.0 + vR * 4.0) + vR * 60.0));
    float al = a * vA * uAlpha * tw;
    if (al < 0.004) discard;
    vec3 col = uShape == 3 ? uColor * (0.7 + 0.5 * vR) : uColor;
    gl_FragColor = vec4(col, al);
  }`;

export class Ambient {
  private group = new THREE.Group();
  private mats: THREE.ShaderMaterial[] = [];
  private t = 0;
  private px = { value: 40 };
  /** Multiplica a quantidade (celular usa menos). */
  density = 1;

  constructor(scene: THREE.Scene) { scene.add(this.group); this.group.renderOrder = 5; }

  setScale(pixelsPerUnit: number) { this.px.value = pixelsPerUnit; }

  set(list: { kind: AmbientKind; color: number; n: number }[]) {
    this.clear();
    for (const it of list) {
      const s = S[it.kind];
      if (!s) continue;
      const n = Math.max(1, Math.round(it.n * this.density));
      const seed = new Float32Array(n * 4);
      for (let i = 0; i < n * 4; i++) seed[i] = Math.random();
      const g = new THREE.BufferGeometry();
      g.setAttribute('seed', new THREE.BufferAttribute(seed, 4));
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
      const m = new THREE.ShaderMaterial({
        vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false,
        blending: s.add ? THREE.AdditiveBlending : THREE.NormalBlending,
        uniforms: {
          uT: { value: 0 }, uPx: this.px, uCenter: { value: new THREE.Vector3() },
          uBox: { value: new THREE.Vector3(s.box[0], s.box[1], s.box[0]) }, uVel: { value: new THREE.Vector3(...s.vel) },
          uSway: { value: s.sway }, uSwayF: { value: s.swayF }, uJit: { value: s.jitter }, uFade: { value: s.fade },
          uSize: { value: new THREE.Vector2(...s.size) }, uColor: { value: new THREE.Color(it.color) },
          uAlpha: { value: s.alpha }, uTw: { value: s.twinkle }, uShape: { value: s.shape },
        },
      });
      m.userData.y0 = s.y0;
      const pts = new THREE.Points(g, m);
      pts.frustumCulled = false;
      this.group.add(pts);
      this.mats.push(m);
    }
  }

  clear() {
    for (const c of [...this.group.children]) { const p = c as THREE.Points; p.geometry.dispose(); (p.material as THREE.Material).dispose(); p.removeFromParent(); }
    this.mats = [];
  }

  /** at = ponto do chão onde o mago está (a caixa de partículas acompanha). */
  update(dt: number, at: THREE.Vector3, visible = true) {
    this.group.visible = visible;
    this.t += dt;
    for (const m of this.mats) {
      m.uniforms.uT.value = this.t;
      // cada tipo tem sua base de altura; a caixa inteira segue o mago
      (m.uniforms.uCenter.value as THREE.Vector3).set(at.x, at.y + m.userData.y0, at.z);
    }
  }
}
