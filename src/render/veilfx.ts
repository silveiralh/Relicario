// Véu Espectral igual à demo de relíquias: casca translúcida que ondula e se estica para trás
// em volta do herói enquanto ele é fantasma, mais o rastro de névoa e brilhos (mesmo shader e
// mesmas partículas do RFX.veu da demo; aqui a casca segue o herói que o jogador controla).
import * as THREE from 'three';
import { SpellFx } from './spellfx';

const rnd = (a: number, b: number) => a + Math.random() * (b - a);

export class VeilFx {
  private mesh: THREE.Mesh;
  private mat: THREE.ShaderMaterial;
  private t = 0;
  private o = 0;
  private tr = 0;
  private last = new THREE.Vector3();

  constructor(scene: THREE.Scene, private fx: SpellFx) {
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: { value: 0 }, o: { value: 0 } },
      vertexShader: 'uniform float t;varying vec3 vN;varying vec3 vP;void main(){vec3 q=position;float w=smoothstep(.4,-1.,q.y);q.x+=sin(t*3.+q.y*5.)*.12*w;q.z+=cos(t*2.3+q.y*4.)*.12*w-w*.45;q*=1.+.04*sin(t*5.+q.y*7.);vN=normalize(normalMatrix*normal);vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.);}',
      fragmentShader: 'uniform float t;uniform float o;varying vec3 vN;varying vec3 vP;void main(){float f=pow(1.-abs(vN.z),1.8);float b=.5+.5*sin(vP.y*9.-t*4.+sin(vP.x*6.+t*2.)*2.);vec3 k=mix(vec3(.35,.82,.76),vec3(.85,1.,.96),f*.6+b*.25);float fade=smoothstep(-1.05,-.2,vP.y);gl_FragColor=vec4(k,(.03+f*.3+b*.06)*fade*o);}',
    });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), this.mat);
    this.mesh.scale.set(0.72, 1.25, 0.72);
    this.mesh.visible = false;
    scene.add(this.mesh);
  }

  /** on = herói é fantasma agora; pos = pés do herói; rotY = para onde ele olha. */
  update(dt: number, on: boolean, pos: THREE.Vector3, rotY: number) {
    this.o = on ? Math.min(1, this.o + dt / 0.3) : Math.max(0, this.o - dt / 0.4);
    this.mesh.visible = this.o > 0.01;
    if (!this.mesh.visible) { this.t = 0; this.last.copy(pos); return; }
    this.t += dt;
    this.mat.uniforms.t.value = this.t; this.mat.uniforms.o.value = this.o;
    this.mesh.position.copy(pos).add(new THREE.Vector3(0, 1.05, 0));
    this.mesh.rotation.y = rotY;
    if (!on || dt <= 0) return;
    // rastro: névoa que fica para trás, brilhos e uma marca clara no chão
    this.tr += dt;
    if (this.tr < 0.06) return;
    this.tr = 0;
    const back = this.last.clone().sub(pos).setY(0);
    back.multiplyScalar(back.lengthSq() > 1e-4 ? 0.8 / back.length() : 0);
    this.last.copy(pos);
    this.fx.P({ tex: 'smoke_04', norm: true, p: pos.clone().add(new THREE.Vector3(rnd(-0.25, 0.25), rnd(0.3, 1.6), rnd(-0.25, 0.25))), v: back.add(new THREE.Vector3(0, 0.3, 0)), c: Math.random() < 0.5 ? 0xb8f4e8 : 0x6fd8c8, s0: 0.5, s1: 1.3, a0: 0.3, a1: 0, life: 1.1 }, true);
    if (Math.random() < 0.5) this.fx.P({ tex: 'sparkle', norm: true, p: pos.clone().add(new THREE.Vector3(rnd(-0.4, 0.4), rnd(0.3, 1.8), rnd(-0.4, 0.4))), v: new THREE.Vector3(0, rnd(0.2, 0.6), 0), c: 0xdffff8, s0: 0.16, s1: 0, a0: 0.9, a1: 0, life: 0.7, vr: 3 }, true);
    this.fx.D({ tex: 'circle_05', p: pos.clone().setY(pos.y + 0.07), c: 0x8fe8d8, s0: 0.9, s1: 1.6, a0: 0.16, a1: 0, life: 0.8 });
  }
}
