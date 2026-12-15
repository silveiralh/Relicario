// Abertura: as relíquias em 3D (os mesmos modelos do jogo) girando no próprio eixo em volta do nome,
// cada uma com um orbe etéreo da sua cor. Usa um renderizador próprio e leve, que some ao começar.
import * as THREE from 'three';
import { RelicId, RELICS } from '../progression';
import { relicMesh } from './relics';

// halo do orbe: a cor vem do SpriteMaterial; o miolo é fraco e a queda é longa, para não virar um disco branco
function orbTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,.42)'); r.addColorStop(0.3, 'rgba(255,255,255,.2)'); r.addColorStop(0.65, 'rgba(255,255,255,.06)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const GHOST_VS = `varying vec3 vN; varying vec3 vV;
void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`;
// borda na própria cor do poder (sem somar branco): a cor saturada tem canal máximo 1, então o brilho
// nunca estoura para o branco; o pulsar (uPulse) vem de cada relíquia, com ritmo próprio
const GHOST_FS = `uniform vec3 uColor; uniform float uPulse; varying vec3 vN; varying vec3 vV;
void main(){ float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 1.6);
  vec3 col = uColor * (0.5 + 0.5 * f) * (0.6 + 0.4 * uPulse);
  gl_FragColor = vec4(col, (0.26 + 0.6 * f) * (0.55 + 0.45 * uPulse)); }`;
function ghostMat(color: THREE.Color, wireframe: boolean, pulse: { value: number }) {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: color }, uPulse: pulse },
    vertexShader: GHOST_VS, fragmentShader: GHOST_FS, transparent: true, depthWrite: false, side: THREE.DoubleSide, wireframe,
  });
}

export class IntroRelics {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private cam = new THREE.PerspectiveCamera(32, 1, 0.1, 60);
  private items: { g: THREE.Group; spin: THREE.Group; orb: THREE.Sprite; a: number; ph: number; born: number; pulse: { value: number }; p: number[] }[] = [];
  private raf = 0;
  private t0 = performance.now();
  private tex = orbTexture();
  private onResize = () => this.resize();

  constructor(private canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
    // desenha com o dobro de pontos e o navegador reduz: bordas e arames ficam lisos
    this.renderer.setPixelRatio(Math.min(Math.max(devicePixelRatio, 2), 2.5));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 0.9;
    this.cam.position.set(0, 0, 14);
    this.scene.add(new THREE.HemisphereLight(0xcfc8ff, 0x1a1420, 1.1));
    const key = new THREE.DirectionalLight(0xfff0d8, 2.2); key.position.set(4, 6, 8); this.scene.add(key);
    const rim = new THREE.DirectionalLight(0x8a7cff, 1.1); rim.position.set(-6, 2, -4); this.scene.add(rim);
    const ids = (Object.keys(RELICS) as RelicId[]).filter(r => r !== 'ampulheta');
    ids.forEach((id, i) => {
      const g = new THREE.Group(), spin = new THREE.Group();
      const pulse = { value: 1 };
      const m = relicMesh(id);
      // fantasma da cor do poder: o modelo inteiro vira uma aparição saturada, mais forte nas bordas
      const c = new THREE.Color(RELICS[id].color); const hsl = { h: 0, s: 0, l: 0 }; c.getHSL(hsl); c.setHSL(hsl.h, 1, 0.56);
      m.traverse(o => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        mesh.castShadow = false;
        const wire = !!(mesh.material as THREE.MeshStandardMaterial).wireframe;
        (mesh.material as THREE.Material).dispose();
        mesh.material = ghostMat(c, wire, pulse);
      });
      spin.add(m); spin.rotation.z = 0.18; // leve inclinação, para o giro mostrar o volume
      const orb = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.tex, color: c, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
      orb.scale.setScalar(5); orb.position.z = -1.2; orb.renderOrder = -1;
      g.add(orb, spin);
      g.scale.setScalar(0.001);
      this.scene.add(g);
      this.items.push({ g, spin, orb, a: (i / ids.length) * Math.PI * 2 - Math.PI / 2, ph: i * 1.9, born: 0.25 + i * 0.2, pulse,
        // pulsar aleatório: duas ondas com velocidade e fase sorteadas por relíquia, então nenhuma bate junto
        p: [0.9 + Math.random() * 1.6, Math.random() * 6.3, 0.35 + Math.random() * 0.7, Math.random() * 6.3] });
    });
    window.addEventListener('resize', this.onResize);
    this.resize();
    this.loop();
  }

  private resize() {
    const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight;
    this.renderer.setSize(w, h, false);
    this.cam.aspect = w / h; this.cam.updateProjectionMatrix();
  }

  private loop = () => {
    this.raf = requestAnimationFrame(this.loop);
    const t = (performance.now() - this.t0) / 1000;
    const hh = Math.tan(THREE.MathUtils.degToRad(this.cam.fov / 2)) * this.cam.position.z, hw = hh * this.cam.aspect;
    const rx = Math.min(hw * 0.8, hh * 2.4), ry = hh * 0.72, size = Math.min(0.52, hh * 0.13);
    for (const it of this.items) {
      const k = Math.min(1, Math.max(0, (t - it.born) / 1.2)), e = 1 - Math.pow(1 - k, 3);
      const a = it.a + t * 0.05; // a roda inteira anda bem devagar
      it.g.position.set(Math.cos(a) * rx, Math.sin(a) * ry + Math.sin(t * 0.8 + it.ph) * 0.12, 0);
      it.g.scale.setScalar(Math.max(0.001, size * e));
      it.spin.rotation.y = t * 0.9 + it.ph; // gira no próprio eixo
      const [s1, f1, s2, f2] = it.p;
      const w = 0.5 + 0.5 * (0.65 * Math.sin(t * s1 + f1) + 0.35 * Math.sin(t * s2 + f2)); // 0..1
      it.pulse.value = w;
      (it.orb.material as THREE.SpriteMaterial).opacity = e * (0.18 + 0.62 * w);
      it.orb.scale.setScalar(4.2 + 1.8 * w); // o halo cresce e encolhe junto
    }
    this.renderer.render(this.scene, this.cam);
  };

  dispose() {
    cancelAnimationFrame(this.raf);
    window.removeEventListener('resize', this.onResize);
    this.scene.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (Array.isArray(m.material) ? m.material : [m.material]).forEach(x => x.dispose()); } });
    this.tex.dispose();
    this.renderer.dispose();
  }
}
