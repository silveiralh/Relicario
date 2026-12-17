import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { Ambient } from './render/ambient';
import { mirrorEnv, Mood, moodOf, setFloorEnv, torchColorAt } from './render/mood';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { CELL, MONSTERS, RELIC_TIME } from './config';
import { getFloor, heightAt, key, setStage } from './level';
import { cycleOf, isPassiveRelic, PREVIEW, levelsInStage, RELIC_KEYS, RELIC_SLOTS, RELICS, RelicId, Theme, THEMES, themeOf } from './progression';
import { BASIC_BY_ID, SchoolId, SCHOOLS, Upgrade, upgradeCost, upgradesFor } from './schools';
import { orbitAngle, ORBIT_R } from './spells';
import { fxTex, SpellFx, V3 } from './render/spellfx';
import { RootFx } from './render/rootfx';
import { FrostFx } from './render/frostfx';
import { initWater, makeSea, QS, splash, updateWater, waterTime } from './render/waterfx';
import { LEVE, nextFrame, perfPanel, prepOverlay } from './perf';
import { fxState, smokeBig, useSchool, vEmbers } from './render/schoolvis';
import { castFx, chainFx, echoFx, explodeFx, glassPane, hitFx, leafCut, makeShotView, shotGone, shotTrail, zoneStart, zoneTick } from './render/schoolfx';
import { propClone } from './render/assets';
import { hiddenAt, WAVE_R } from './hazards';
import { GameEvent, Input, monstersLeft, movePlayer, REVIVE_TIME, setLiveCap, step, TRAIN_LEVELS } from './sim';
import { cloneState, createRun, equippedRelics, GameState, LIVES, livesOf, Monster, newPlayer, placeAlly, Player, Shot, startStage, Zone } from './state';
import { Coop, Msg, cleanCode } from './net/coop';
import * as coopui from './coopui';
import * as contaui from './contaui';
import * as save from './save';
import { loadBest, submitScore } from './save';
import { MageShowcase } from './render/mage';
import { setMood } from './music';
import { uiSfx } from './sfx';
import { sfx, sfx2, spellSfx, moveSfx, setListener } from './sfx';
import * as ui from './ui';
import { Actor } from './render/actors';
import { novaBlast } from './render/novablast';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { buildFloor, disposeFloor, FloorView, glowTex, hides, setFade, wx, wz } from './render/levelView';
import { glowEyes, glowParts } from './render/monsterglow';
import { paintModel } from './render/monsterpaint';
import { ClassRig } from './render/classaura';
import { Particles, Rings } from './render/fx';
import { Chain, relicMesh, sawMesh } from './render/relics';
import { loadModels, models } from './render/assets';
import { Minimap } from './render/minimap';
import { Hero, heroReady, heroTime, loadHero, menuSchool, showcaseHero } from './render/heroes';
import { SkillPreview } from './render/skillpreview';
import { kindHitFx, prisonFx } from './render/kindfx';
import { BroomFx } from './render/broomfx';
import { DemoFx } from './render/demofx';
import { MeleeFx } from './render/meleefx';
import { VeilFx } from './render/veilfx';
import { healFx, MoveCtx, moveHitFx, moveStartFx, runeImpactFx } from './render/movefx';
import { ClassId, CLASSES, isClass, isMelee, MOVE_INFO, Move } from './classes';
import { allMoves, DODGE_I, heroKit, moveEnd, predictDodge } from './moves';
import { btnForKey, Controle, glyph, PadMenu, PLAY_KEYS, sendKey, setHoverSound, tapKey } from './controle';
import * as dicas from './dicas';
import * as nav from './nav';

/** Distância (unidades 3D) entre o fim do caminho da demo e o alvo dela, por golpe que desloca o herói:
 *  positivo para antes do alvo, negativo passa do alvo (Atravessar, Passo do vento) ou recua (Recuo). */
const DEMO_END: Record<string, number> = { dash: 1.7, leap: 1.5, tiger: 0.5, pounce: 1.1, shieldbash: 0.95, through: -1.7, windstep: -1.9, backthrow: -4.8 };

type Mode = 'menu' | 'map' | 'play' | 'rewinding' | 'dying' | 'falling' | 'dead' | 'paused' | 'choice';

const VIEW = 17; // altura visível da câmera (unidades)
const CAM_OFF = new THREE.Vector3(30, 22, 30);

const ATTACK_ANIM: Record<string, string> = {
  minion: '1H_Melee_Attack_Chop', warrior: '1H_Melee_Attack_Chop', rogue: '1H_Melee_Attack_Stab', mage: 'Spellcast_Shoot', boss: '1H_Melee_Attack_Chop',
  charger: '1H_Melee_Attack_Chop', leaper: '1H_Melee_Attack_Chop', flyer: '1H_Melee_Attack_Chop', bomber: 'Taunt', brute: '2H_Melee_Attack_Chop', healer: 'Spellcast_Summon',
};
/** Cor de cada efeito que os inimigos deixam no herói (cura é sempre verde; lento sempre azul; veneno amarelo-ácido). */
const AFFLICT_COLOR: Record<string, number> = {
  lento: 0x7ab8ff, veneno: 0xd4e030, queimar: 0xff7a1e, empurrao: 0xd8c8a8,
  escuro: 0x7a4ad8, dreno: 0xc8f2ff, marca: 0xff5ad0, encharcado: 0x4aa8ff, choque: 0xffe45a, raiz: 0xb07a3c, atraso: 0xffb84a, gelo: 0xcfeeff,
};
/** Nome curto de cada efeito na barra de vida. */
/** Anel aceso no chão, para marcar um objeto que o herói pode pegar. */
function flat2(color: number) {
  const m = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.75, 20), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.08;
  return m;
}

const AFFLICT_NAME: Record<string, string> = { lento: 'Lento', veneno: 'Veneno', queimar: 'Queimando', escuro: 'Escuridão', marca: 'Marcado', choque: 'Choque', raiz: 'Preso', atraso: 'Atraso', gelo: 'Congelado' };
/** Cor da barra de vida por tipo de inimigo. */
const HPBAR: Record<string, number> = { mage: 0xff6ad5, warrior: 0xffa040, rogue: 0xffe060, charger: 0xff5a3a, leaper: 0xffb060, bomber: 0xfff04a, brute: 0xd07a40, healer: 0x6aff9a, flyer: 0x9ad0ff };
const WEAPONS: Record<string, [string, 'r' | 'l'][]> = {
  skel_minion: [['w_blade', 'r']],
  skel_warrior: [['w_axe', 'r'], ['w_shield_small_a', 'l']],
  skel_rogue: [['w_blade', 'r'], ['w_blade', 'l']],
  skel_mage: [['w_staff', 'r']],
};

/** Animação do ataque básico: magia (ranged) ou golpe da arma alternando (melee; lobisomem usa as garras). */
function basicClip(p: Player) {
  const c = CLASSES[p.cls ?? 'mago'];
  if (isMelee(p.cls) && p.mclip) return p.mclip; // golpe do combo da arma (melee.ts)
  if (!c.basic) return 'Spellcast_Shoot';
  if (p.wolf) return 'Melee_Dualwield_Attack_Slice';
  return c.basic[p.castId % c.basic.length];
}
const basicSpeed = (p: Player) => (isMelee(p.cls) && p.mts ? p.mts : 1.8);

export class Game {
  private renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  private scene = new THREE.Scene();
  private camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 200);
  private composer: EffectComposer;
  private renderPass!: RenderPass;
  private showCam = new THREE.PerspectiveCamera(30, 1, 0.5, 120);
  private bloom: UnrealBloomPass;
  private hemi = new THREE.HemisphereLight(0xb9b4ff, 0x2a1d3a, 1.0);
  private sun = new THREE.DirectionalLight(0xfff1dc, 2.3);
  private lightPool: THREE.PointLight[] = [];
  /** Tocha presa a cada luz do conjunto e quanto ela está acesa (0..1). */
  private lightSlots: { spot: THREE.Vector3 | null; w: number; color: number }[] = [];
  private side = new THREE.DirectionalLight(0xffffff, 0); // luz lateral colorida de cada fase (volume)
  private ambient: Ambient;
  private mood: Mood | null = null;
  private particles: Particles;
  private rings: Rings;
  private clock = new THREE.Clock();

  state!: GameState;
  mode: Mode = 'menu';
  private theme!: Theme;
  private history: GameState[] = [];
  private rewindFrames: GameState[] = [];
  private rewindT = 0;
  private snapAcc = 0;
  private timeCd = 0;
  private dyingT = 0;
  /** Começo do andar atual: cair com vida sobrando volta para cá (andar refeito, aprimoramentos mantidos). */
  private floorCp: GameState | null = null;
  private cpFloor = -1;
  private fallT = 0;
  private hurtFx = 0;

  private floors = new Map<number, FloorView>();
  private player: Actor | null = null;
  private hero: Hero | null = null;
  private turretViews = new Map<number, THREE.Object3D>();
  private reflectView: THREE.Group | null = null;
  private summonViews = new Map<number, { obj: THREE.Object3D; actor?: Actor; px: number; py: number; col: number; hits: number }>();
  private actClip = ''; // clipe do golpe tocando agora
  private playerCastId = 0;
  private shield!: THREE.Mesh;
  private gears!: THREE.Group;
  /** Correntes da Âncora: do herói até cada inimigo fisgado, e a do chefão até o herói. */
  private chains: { c: Chain; t: number; id: number }[] = [];
  private wasShade = false;
  /** Cúpula dourada da Égide (efeito da demo): enquanto ela aparece, a bolha antiga do escudo fica escondida. */
  private domeT = 0;
  private veil: VeilFx | null = null;
  private bossChain: Chain | null = null;
  private actors = new Map<number, Actor>();
  private bossRelic: THREE.Group | null = null;
  private dropRelic: THREE.Group | null = null;
  private shotMeshes = new Map<number, THREE.Mesh>();
  private spellViews = new Map<number, { obj: THREE.Object3D; sh: Shot; from: THREE.Vector3; demo?: boolean }>();
  private zoneSeen = new Set<number>();
  private orbViews: THREE.Object3D[] = [];
  private chestViews = new Map<number, { obj: THREE.Object3D; lid: THREE.Object3D | null; beam: THREE.Sprite; openT: number }>();
  private hand: THREE.Object3D | null = null;
  spellFx: SpellFx;
  private bossRigs = new Map<number, ClassRig>();
  private chestQueue: { bonus: number; t: number }[] = [];
  private teleMeshes = new Map<number, THREE.Group>();
  private hazMeshes = new Map<number, THREE.Object3D>();
  private softTexC: THREE.Texture | null = null;
  /** Mancha redonda de borda macia (névoa). */
  private softTex() {
    if (!this.softTexC) {
      const cv = document.createElement('canvas'); cv.width = cv.height = 128;
      const c = cv.getContext('2d')!, gr = c.createRadialGradient(64, 64, 4, 64, 64, 64);
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = gr; c.fillRect(0, 0, 128, 128);
      this.softTexC = new THREE.CanvasTexture(cv);
    }
    return this.softTexC;
  }
  private pzMeshes = new Map<string, THREE.Object3D>();
  private hazDrops: { o: THREE.Object3D; t: number; T: number; y: number }[] = [];
  private ambMeshes = new Map<number, { g: THREE.Group; ring: THREE.Mesh; bars: THREE.Group }>();
  private roots!: RootFx;
  private broomFx!: BroomFx; // Voo na vassoura da Bruxa
  private demoFx!: DemoFx; // efeitos dos golpes rodando o código da demo de classes
  private meleeFx!: MeleeFx; // corpo a corpo: rastro da arma, impacto por arma, arma cravada
  private hitStop = 0; // finalizador: a tela quase para por um instante
  /** golpes (castId*2 + dono) desenhados pela demo: as marcas e projéteis que eles criam no estado não são desenhados */
  private demoCasts = new Set<number>();
  private byDemo(mv?: number) { return mv !== undefined && this.demoCasts.has(mv); }
  private frost!: FrostFx;
  private gemMeshes = new Map<number, THREE.Mesh>();
  private camTarget = new THREE.Vector3();

  private keys = new Set<string>();
  private mouse = new THREE.Vector2();
  private mouseL = false;
  private pressed = new Set<string>(); // teclas apertadas neste quadro
  /** Quando a Nova foi pedida (aperto, não tecla segurada): ela só sai no aperto, nunca sozinha ao recarregar. */
  private dodgeReq = false;
  private outDodge = false; // em dupla (convidado): aperto da esquiva guardado até o próximo envio
  private raycaster = new THREE.Raycaster();
  isTouch = false;
  /** false no toque: golpes, tiro e meteoro usam a mira automática em vez do ponto da tela. */
  private mouseAim = true;
  private touchMove = new THREE.Vector2();
  private touchFire = false;
  /** Controle (PS5/PS4/Xbox): analógicos lidos a cada quadro, botões viram teclas. */
  private pad = new Controle({
    onConnect: (kind, on) => {
      ui.toast(on ? `Controle ${kind === 'ps' ? 'PlayStation' : 'Xbox'} conectado` : 'Controle desconectado');
      if (!on && this.mode === 'play') this.togglePause();
    },
  });
  private padKeys = new Set<string>(); // teclas que o controle está segurando agora
  private padMenu = new PadMenu(this.pad);
  /** Como chamar a tecla na tela: símbolo do controle quando ele está em uso. */
  private keyName(code: string, label: string) { const b = this.pad.active ? btnForKey(code) : null; return b ? glyph(b, this.pad.kind) : label; }
  /** Frase do "voltar no tempo" ao cair, conforme o controle em uso. */
  private rewindHint() { return this.isTouch && !this.pad.active ? 'Toque na ampulheta' : `Aperte ${this.keyName(this.timeKey() || 'KeyQ', 'Q')}`; }

  // ---------- jogo em dupla ----------
  /** Conexão com o outro mago (null = jogando sozinho). */
  net: Coop | null = null;
  private guestSchool: SchoolId = 'arcano';
  private guestBasic = { id: '', lv: 0 };
  private guestCls: ClassId = 'mago';
  private partnerNick = ''; // apelido do outro mago (nome da conta ou o escolhido em Conta e save)
  private guestKit: number[] | undefined;
  private allyHero: Hero | null = null;
  private allyActClip = '';
  private allyActor: Actor | null = null;
  private allyCastId = 0;
  private allyHand: THREE.Object3D | null = null;
  private allyIn: Input | null = null; // último comando do convidado (no anfitrião)
  private sendAcc = 0;
  private epoch = 0; // muda quando o anfitrião reposiciona todo mundo (nova etapa, volta no tempo)
  private seenEpoch = -1;
  private netEv: GameEvent[] = [];
  private outEdges: Partial<Record<RelicId, boolean>> = {};
  private outMoves: boolean[] | undefined;
  private smooth = new Map<number, { x: number; y: number }>();
  private pendingScene: Msg | null = null;
  private timeCdMax = 0;
  private get isHost() { return this.net?.role === 'host' && this.net.open; }
  private get isGuest() { return this.net?.role === 'guest'; }
  private best = loadBest()?.score ?? 0;
  private showcase: MageShowcase | null = null;
  private showHero: Hero | null = null; // herói que está no pedestal do menu
  private preview: SkillPreview | null = null; // prévia de habilidade na tela do herói
  private saveAcc = 0;
  private dragX: number | null = null;
  private dragMoved = 0;
  private focus: 'home' | 'school' = 'home';

  private geo = {
    shot: new THREE.SphereGeometry(0.2, 12, 8),
    gem: new THREE.OctahedronGeometry(0.22, 0),
    disc: new THREE.CircleGeometry(1, 40),
    plane: new THREE.PlaneGeometry(1, 1),
    ring: new THREE.RingGeometry(0.93, 1, 48),
  };
  private mat = {
    bolt: new THREE.MeshBasicMaterial({ color: 0xbffcff }),
    orb: new THREE.MeshBasicMaterial({ color: 0xff7be0 }),
    gem: new THREE.MeshStandardMaterial({ color: 0x9ff6ff, emissive: 0x2fb8ff, emissiveIntensity: 1.6, flatShading: true }),
  };

  constructor(private host: HTMLElement) {
    const r = this.renderer;
    r.setPixelRatio(Math.min(devicePixelRatio, LEVE ? 1.25 : 1.75));
    r.shadowMap.enabled = true;
    r.shadowMap.type = LEVE ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.05;
    host.appendChild(r.domElement);

    this.scene.add(this.hemi);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(LEVE ? 1024 : 2048, LEVE ? 1024 : 2048);
    Object.assign(this.sun.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, near: 1, far: 80 });
    this.sun.shadow.bias = -0.0006;
    this.scene.add(this.sun, this.sun.target);
    for (let i = 0; i < 6; i++) {
      const l = new THREE.PointLight(0xff9a3c, 0, 11, 1.6);
      this.scene.add(l);
      this.lightPool.push(l);
      this.lightSlots.push({ spot: null, w: 0, color: 0xff9a3c });
    }
    this.scene.add(this.side, this.side.target);
    this.ambient = new Ambient(this.scene);
    if (matchMedia('(pointer: coarse)').matches) this.ambient.density = 0.6; // celular: menos partículas
    this.particles = new Particles(this.scene);
    this.rings = new Rings(this.scene);
    this.spellFx = new SpellFx(this.scene);
    this.particles.setFx(this.spellFx);
    ui.onRelicPick(r => { if (this.state?.training) this.toggleEquip(r); });
    initWater(this.scene);
    this.roots = new RootFx(this.scene, this.spellFx);
    this.broomFx = new BroomFx(this.scene, this.spellFx);
    this.demoFx = new DemoFx(this.scene, this.camera, this.spellFx, k => this.shake(k));
    this.meleeFx = new MeleeFx(this.scene, this.spellFx, k => this.shake(k), t => { this.hitStop = Math.max(this.hitStop, t); });
    this.veil = new VeilFx(this.scene, this.spellFx);
    this.frost = new FrostFx(this.scene, this.spellFx);

    this.composer = new EffectComposer(r);
    this.renderPass = new RenderPass(this.scene, this.camera);
    this.composer.addPass(this.renderPass);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.55, 0.6, 0.85);
    if (LEVE) { const set = this.bloom.setSize.bind(this.bloom); this.bloom.setSize = (w: number, h: number) => set(w / 2, h / 2); } // bloom em 1/4 dos pixels
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());

    this.shield = new THREE.Mesh(new THREE.SphereGeometry(1.5, 24, 16), new THREE.MeshBasicMaterial({ color: 0xffd36b, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.shield.visible = false;
    this.gears = new THREE.Group();
    for (let i = 0; i < 3; i++) { const sw = sawMesh(0xffb450, 0.7, 10, 0.8); const a = (i / 3) * Math.PI * 2; sw.position.set(Math.cos(a) * 2, 0, Math.sin(a) * 2); this.gears.add(sw); }
    this.gears.visible = false;
    this.scene.add(this.gears);
    this.scene.add(this.shield);

    this.resize();
    window.addEventListener('resize', () => this.resize());
    this.bindInput();
    this.setTheme(themeOf(0));
    const tick = perfPanel();
    this.renderer.setAnimationLoop(() => { tick(); this.frame(); });
  }

  // ---------------- configuração ----------------
  // tamanho da tela guardado: ler clientWidth a cada quadro obriga o navegador a refazer o layout na hora
  private hostW = 1;
  private hostH = 1;
  private resize() {
    const w = this.hostW = this.host.clientWidth || 1, h = this.hostH = this.host.clientHeight || 1, a = w / h;
    const v = a < 1 ? Math.max(VIEW, 14 / a) : Math.max(VIEW, 24 / a);
    Object.assign(this.camera, { left: -v * a / 2, right: v * a / 2, top: v / 2, bottom: -v / 2 });
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    this.composer.setSize(w, h);
    this.bloom.resolution.set(w / 2, h / 2);
    this.spellFx.setScale(this.renderer.getDrawingBufferSize(new THREE.Vector2()).y / (this.camera.top - this.camera.bottom));
    this.ambient?.setScale(this.renderer.getDrawingBufferSize(new THREE.Vector2()).y / (this.camera.top - this.camera.bottom));
  }

  private bindInput() {
    setHoverSound(() => uiSfx.hover());
    window.addEventListener('keydown', e => {
      const k = e.code;
      if (!this.keys.has(k)) { this.pressed.add(k); if (k === 'Space' && !e.repeat) this.dodgeReq = true; }
      this.keys.add(k);
      if (k === 'KeyB' && this.mode === 'play' && this.state?.training) this.setTrainLevel((this.state.training.level + 1) % TRAIN_LEVELS.length);
      if (k === 'Escape') { if (this.mode === 'choice' && document.getElementById('grim')) this.closeGrimoire(); else this.togglePause(); }
      if (k === 'Tab' || k === 'KeyG') this.toggleGrimoire();
      if (k === 'Enter' && this.mode === 'dead' && !nav.focusedControl()) this.newRun();
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(k)) e.preventDefault();
    });
    window.addEventListener('keyup', e => this.keys.delete(e.code));
    // setas nas telas: o mesmo caminho do controle (o mais próximo naquela direção), com foco de verdade
    // (o menu inicial e o mapa têm setas próprias)
    window.addEventListener('keydown', e => {
      const d = ({ ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] } as Record<string, [number, number]>)[e.code];
      const scr = document.querySelector('#screen.on');
      if (!d || !scr || scr.querySelector('.hub-home, .wm') || e.altKey) return;
      const t = e.target as HTMLElement;
      if (t.matches('input, textarea, select')) return;
      e.preventDefault();
      if (!scr.contains(document.activeElement)) { nav.focusFirst(); return; }
      this.padMenu.moveFocus(d[0], d[1], document.activeElement as HTMLElement);
      scr.querySelector<HTMLElement>('.pad-foco')?.focus({ preventScroll: false });
    });
    // voltar do navegador / gesto de voltar do celular sem tela aberta: na fase, pausa (não sai do jogo)
    nav.setFallback(() => { if (this.mode !== 'play') return false; this.togglePause(); return true; });
    // convidado esperando o anfitrião pode sair da sala a qualquer momento
    coopui.onLeave(() => { this.leaveCoop(); ui.centerMsg(''); ui.hideScreen(); this.clearWorld(); this.showMenu(); });
    window.addEventListener('blur', () => { this.keys.clear(); this.mouseL = false; if (this.mode === 'play') this.togglePause(); });
    const el = this.renderer.domElement;
    // mira pelo mouse só quando o último ponteiro foi um mouse (no celular os golpes miram sozinhos)
    window.addEventListener('pointerdown', e => { this.mouseAim = e.pointerType === 'mouse'; }, true);
    el.addEventListener('pointermove', e => {
      if (e.pointerType === 'mouse') this.mouseAim = true;
      const r = el.getBoundingClientRect();
      this.mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    });
    el.addEventListener('pointerdown', e => { sfx.unlock(); if (e.pointerType === 'touch') return; if (e.button === 0) this.mouseL = true; if (e.button === 2) this.dodgeReq = true; });
    window.addEventListener('pointerup', e => { if (e.pointerType === 'touch') return; if (e.button === 0) this.mouseL = false; });
    el.addEventListener('contextmenu', e => e.preventDefault());
    // vitrine do menu: arrastar gira o mago
    el.addEventListener('pointerdown', e => { if (this.showcase?.group.parent) { this.dragX = e.clientX; this.dragMoved = 0; } });
    window.addEventListener('pointermove', e => {
      if (this.dragX === null || !this.showcase) return;
      this.showcase.spin += (e.clientX - this.dragX) * 0.012; this.dragMoved += Math.abs(e.clientX - this.dragX); this.dragX = e.clientX;
    });
    window.addEventListener('pointerup', e => {
      // toque rápido no mago (sem arrastar): ele reage
      if (this.dragX !== null && this.dragMoved < 6 && this.showcase && this.mode === 'menu' && this.hitsMage(e)) { this.showcase.react(); uiSfx.swap(); }
      this.dragX = null;
    });
    // salva ao sair da aba / fechar o navegador
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.persist(); this.bgTick(); });
    window.addEventListener('pagehide', () => this.persist());
    document.getElementById('btn-grim')!.addEventListener('pointerdown', e => { e.stopPropagation(); this.toggleGrimoire(); });
    this.bindTouch();
  }

  /** Controles de toque: joystick à esquerda, ataque e poderes à direita. */
  private bindTouch() {
    this.isTouch = matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
    setLiveCap(this.isTouch ? 12 : 18); // celular: menos inimigos vivos ao mesmo tempo
    if (!this.isTouch) return;
    document.body.classList.add('touch');
    const zone = document.getElementById('joy-zone')!;
    const base = document.getElementById('joy-base')!;
    const knob = document.getElementById('joy-knob')!;
    const R = 55;
    let id = -1, ox = 0, oy = 0;
    zone.addEventListener('pointerdown', e => {
      sfx.unlock();
      // a base fica sempre no mesmo lugar: o centro dela é a origem, onde quer que o dedo encoste
      const r = base.getBoundingClientRect();
      id = e.pointerId; ox = r.left + r.width / 2; oy = r.top + r.height / 2;
      zone.setPointerCapture(id);
      base.classList.add('on');
      move(e);
    });
    const move = (e: PointerEvent) => {
      let dx = e.clientX - ox, dy = e.clientY - oy;
      const d = Math.hypot(dx, dy);
      if (d > R) { dx *= R / d; dy *= R / d; }
      knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
      if (d < 8) this.touchMove.set(0, 0); else this.touchMove.set(dx / R, dy / R);
    };
    zone.addEventListener('pointermove', e => {
      if (e.pointerId === id) move(e);
    });
    const end = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      id = -1; this.touchMove.set(0, 0); base.classList.remove('on'); knob.style.transform = 'translate(-50%, -50%)';
    };
    zone.addEventListener('pointerup', end);
    zone.addEventListener('pointercancel', end);

    const fire = document.getElementById('btn-fire')!;
    fire.addEventListener('pointerdown', e => { sfx.unlock(); fire.setPointerCapture(e.pointerId); this.touchFire = true; fire.classList.add('down'); });
    const fireEnd = () => { this.touchFire = false; fire.classList.remove('down'); };
    fire.addEventListener('pointerup', fireEnd);
    fire.addEventListener('pointercancel', fireEnd);

    document.getElementById('btn-pause')!.addEventListener('pointerdown', () => this.togglePause());

    const bar = document.getElementById('hotbar')!;
    bar.addEventListener('pointerdown', e => {
      const slot = (e.target as HTMLElement).closest('.slot') as HTMLElement | null;
      if (!slot) return;
      const code = slot.dataset.code!;
      this.keys.add(code); this.pressed.add(code);
      if (code === 'Space') this.dodgeReq = true;
      const up = () => { this.keys.delete(code); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); };
      window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
    });
  }

  /** Mira automática (toque): inimigo mais próximo, ou cristal-alvo do puzzle. */
  private autoAim(): { x: number; y: number } {
    const s = this.state, p = s.player;
    let best: { x: number; y: number } | null = null, bd = 11;
    for (const m of s.monsters) {
      if (m.deadT > 0 || m.spawnT > 0 || (m.floor !== p.floor && m.floor !== p.floor + 1)) continue;
      const d = Math.hypot(m.x - p.x, m.y - p.y);
      if (d < bd) { bd = d; best = m; }
    }
    if (!best) {
      const f = getFloor(p.floor), pz = s.puzzles[p.floor];
      if ((f.puzzle?.kind === 'targets' || (f.puzzle?.kind === 'braseiros' && !pz?.solved)) && pz) f.puzzle.cells.forEach((c, i) => {
        const d = Math.hypot(c.x + 0.5 - p.x, c.y + 0.5 - p.y);
        if (!pz.active[i] && d < bd) { bd = d; best = { x: c.x + 0.5, y: c.y + 0.5 }; }
      });
    }
    return best ?? { x: p.x + Math.cos(p.face) * 3, y: p.y + Math.sin(p.face) * 3 };
  }

  private setTheme(t: Theme) {
    this.theme = t;
    // direção de luz da fase (iluminacao.json) por cima do ambiente do etapas.json
    const md = moodOf(t);
    this.mood = md;
    const sky = md.sky ?? t.sky;
    const c = document.createElement('canvas'); c.width = 2; c.height = 256;
    const g = c.getContext('2d')!;
    const gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, sky[0]); gr.addColorStop(1, sky[1]);
    g.fillStyle = gr; g.fillRect(0, 0, 2, 256);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.scene.background = tex;
    this.scene.fog = new THREE.Fog(md.fog ?? t.fog, md.fogNear ?? t.fogNear, md.fogFar ?? t.fogFar);
    this.hemi.intensity = md.hemiIntensity ?? t.hemiIntensity;
    this.sun.intensity = md.sunIntensity ?? t.sunIntensity;
    this.bloom.strength = md.bloom ?? t.bloom;
    this.hemi.color.setHex(md.hemiSky ?? t.hemiSky);
    this.hemi.groundColor.setHex(md.hemiGround ?? t.hemiGround);
    this.sun.color.setHex(md.sun ?? t.sun);
    this.side.color.setHex(md.side.color); this.side.intensity = md.side.intensity;
    for (const l of this.lightPool) l.color.setHex(t.lightColor);
    setFloorEnv(mirrorEnv(this.renderer, md, t.name));
    this.ambient.set(md.particles);
    // mar ou lago em volta do andar (fases com água)
    if (this.sea) { this.sea.removeFromParent(); this.sea.geometry.dispose(); this.sea = null; }
    if (t.water) { this.sea = makeSea(t.water.color, t.water.lava); this.sea.position.y = t.water.y; this.scene.add(this.sea); }
    if (this.sea) this.sea.visible = true;
  }
  private sea: THREE.Mesh | null = null;

  // ---------------- fluxo do jogo ----------------
  showMenu() {
    dicas.clearHints();
    this.stopPreview();
    this.mode = 'menu';
    this.focus = 'home';
    setMood('menu');
    ui.showHud(false);
    this.clearWorld();
    const pr = save.getProfile();
    this.openShowcase(pr.school);
    const run = save.loadRun();
    const saved = run ? {
      where: `${themeOf(run.state.stage).name} · ${run.at === 'map' ? `etapa ${run.state.stage + 1}` : `andar ${run.state.player.floor + 1}`}`,
      when: SCHOOLS[run.state.player.school].name,
    } : null;
    const basic = save.equippedBasic(pr.school);
    ui.hub({ school: pr.school, basic, basicLv: save.basicLv(basic), mastery: save.mastery(pr.school), saved }, {
      cont: () => this.continueRun(),
      play: () => this.newRun(),
      school: () => this.openSchool('browse'),
      help: () => ui.help(pr.school, this.isTouch, () => this.showMenu(), this.padKind(), 'Menu'),
      train: () => this.startTraining(),
      menu: () => this.showMenu(),
    });
    coopui.partnerHud(null);
    coopui.addMenuButtons(() => this.createRoom(), () => this.joinRoom(''));
    contaui.addMenuButton(() => contaui.open(() => this.showMenu()));
    const sala = new URLSearchParams(location.search).get('sala');
    if (sala && !this.autoJoined) { this.autoJoined = true; this.joinRoom(sala); }
  }
  private autoJoined = false;

  /** Só o cenário do menu (herói 3D), sem os botões: fundo da tela de entrada. */
  menuBackdrop() {
    this.mode = 'menu';
    this.focus = 'home';
    ui.showHud(false);
    this.clearWorld();
    this.openShowcase(save.getProfile().school);
  }

  /** Começa uma jornada nova: primeiro escolhe a escola (com o mago trocando de roupa). */
  newRun() {
    if (this.isGuest) { coopui.waitHost('Esperando o outro mago recomeçar'); return; }
    this.clearWorld();
    this.mode = 'menu';
    ui.showHud(false);
    this.openShowcase(save.getProfile().school);
    this.openSchool('start');
  }

  /** Tela da escola: no menu mostra o mago 3D; durante a jornada abre por cima do jogo. */
  private openSchool(mode: 'start' | 'browse' | 'run', coop?: { host: true } | { code: string }) {
    const inRun = mode === 'run';
    if (!inRun) this.focus = 'school';
    const p = inRun ? this.state.player : null;
    ui.schoolScreen({
      mode, school: p?.school ?? save.getProfile().school,
      mastery: save.mastery, equipped: s => (p && s === p.school ? p.basic : save.equippedBasic(s)),
      unlocked: save.isUnlocked, level: save.basicLv, testUnlock: !!save.getProfile().testUnlock,
      up: p?.up,
      onPreview: id => { this.showcase?.setSchool(id); uiSfx.swap(); if (mode === 'browse') save.setSchool(id); },
      onEquip: (sc, id) => {
        save.equipBasic(sc, id);
        uiSfx.equip(); this.showcase?.castNow();
        if (p && sc === p.school) { p.basic = id; p.basicLv = save.basicLv(id); this.history = []; if (this.isGuest) this.net!.send({ t: 'basic', id, lv: p.basicLv }); }
      },
      onTestUnlock: on => save.setTestUnlock(on),
      skill: inRun ? undefined : this.skillPreview(),
      relics: save.loadRun()?.state.relics ?? ['tempo'],
      cls: p?.cls ?? save.getClass(),
      kit: c => (p ? (p.kitSlots ?? save.kitSlots(c)) : save.kitSlots(c)),
      onClass: c => { save.setClass(c); save.seeHero(c); this.showcaseClass(c); },
      heroOpen: save.isHeroOpen, heroNew: save.isHeroNew,
      onPeek: c => this.showcaseClass(c ?? save.getClass()),
      onKit: (c, slots) => { save.setKitSlots(c, slots); if (p && (p.cls ?? 'mago') === c) { p.kitSlots = slots; p.act = undefined; } },
      onConfirm: id => { if (!coop) this.startRun(id); else { save.setSchool(id); if ('code' in coop) this.connectRoom(coop.code); else this.openRoom(); } },
      onBack: () => { if (inRun) this.togglePauseBack(); else this.showMenu(); },
      okLabel: coop ? ('code' in coop ? 'Entrar na sala' : 'Abrir sala') : undefined,
      heading: coop ? ('code' in coop ? `Jogo em dupla · sala ${cleanCode(coop.code)}` : 'Jogo em dupla · escolha seu herói') : undefined,
    });
  }

  /** Prévia das habilidades na tela do herói (o herói do pedestal solta o golpe num boneco de treino). */
  private skillPreview(): ui.SkillCtl {
    const sc = () => this.showcase;
    const pv = () => (this.preview ??= new SkillPreview({
      scene: this.scene, hall: this.showcase!.group, demo: this.demoFx, melee: this.meleeFx, fx: this.spellFx,
      shake: k => this.shake(k), hero: () => this.showHero,
      rewind: on => { ui.fx('rewind', on ? 1 : 0); if (on) sfx.rewind(); },
      form: wolf => this.showcaseForm(wolf),
    }));
    return {
      play: ref => { if (!sc()?.ready) return false; sc()!.setHold(true); void pv().play(ref); return true; },
      again: () => this.preview?.again(),
      loop: on => { if (this.preview) this.preview.loop = on; if (on) this.preview?.again(); },
      stop: () => this.stopPreview(),
    };
  }

  private stopPreview() {
    if (!this.preview?.on) return;
    this.preview.stop();
    this.showcase?.setHold(false);
    if (this.showHero?.form) this.showcaseForm(false); // fechou a prévia: o Licantropo volta a humano
  }

  /** Licantropo no pedestal troca de forma (mesmo Hero do jogo, com a fumaça e as brasas da transformação). */
  private showcaseForm(wolf: boolean) {
    const h = this.showHero;
    if (!h || !this.showcase || !CLASSES[h.cls].formModel || !heroReady(h.cls)) return h;
    this.showcaseClass(h.cls, wolf);
    const g = new THREE.Vector3();
    smokeBig(this.spellFx, g, 6, 1, 2); vEmbers(this.spellFx, g.clone().add(new THREE.Vector3(0, 0.8, 0)), 10, 0.6, 1.4);
    return this.showHero;
  }

  private togglePauseBack() { this.mode = 'play'; this.togglePause(); }

  private startRun(school: SchoolId) {
    save.setSchool(school);
    save.clearRun();
    save.progressRunStarted();
    const basic = save.equippedBasic(school);
    const cls = save.getClass();
    this.state = createRun((Math.random() * 1e9) | 0, school, basic, save.basicLv(basic), cls, save.kitSlots(cls));
    this.hostSchool = school;
    if (this.isHost) { this.state.ally = newPlayer(this.guestSchool, this.guestBasic.id, this.guestBasic.lv, this.guestCls, this.guestKit); placeAlly(this.state); }
    this.chestQueue = [];
    ui.setSchool(school);
    this.timeCd = 0;
    this.playerCastId = 0;
    if (!save.getProfile().seenHelp) { save.setSeenHelp(); ui.help(school, this.isTouch, () => this.showMap(), this.padKind()); } else this.showMap();
  }

  /** Sala de treinamento: arena livre, sem morte, com todas as relíquias e bots que você liga. */
  private startTraining() {
    const pr = save.getProfile(), school = pr.school, basic = save.equippedBasic(school), cls = save.getClass();
    const s = createRun((Math.random() * 1e9) | 0, school, basic, save.basicLv(basic), cls, save.kitSlots(cls));
    s.training = { level: 0, t: 0 };
    s.relics = Object.keys(RELICS) as RelicId[];
    s.player.crystals = 300;
    startStage(s, 0);
    this.state = s;
    this.chestQueue = [];
    ui.setSchool(school);
    this.timeCd = 0;
    this.playerCastId = 0;
    this.enterStage();
  }

  private setTrainLevel(i: number) {
    const T = this.state?.training;
    if (!T) return;
    T.level = i; T.t = 0.4;
    for (const m of this.state.monsters) if (m.deadT <= 0) { m.hp = 0; m.deadT = 0.01; }
    ui.trainPanel(TRAIN_LEVELS.map(l => l.name), i, k => this.setTrainLevel(k), this.trainStages());
  }

  private trainStages() {
    return { names: THEMES.map(t => t.name), cur: this.state.stage % THEMES.length, onPick: (i: number) => this.setTrainStage(i) };
  }

  /** Troca o cenário da sala de treinamento (mantém relíquias, cristais e o nível dos bots). */
  private setTrainStage(i: number) {
    const s = this.state, T = s?.training;
    if (!T) return;
    const keep = { relics: s.relics, equip: s.equip, level: T.level };
    startStage(s, i);
    s.training = { level: keep.level, t: 0.4 }; s.relics = keep.relics; s.equip = keep.equip;
    this.enterStage();
  }

  /** Volta para a jornada salva neste navegador, do ponto onde parou. */
  private continueRun() {
    const r = save.loadRun();
    if (!r) { this.showMenu(); return; }
    const st = r.state, p = st.player;
    p.basic ||= save.equippedBasic(p.school);
    p.basicLv = save.basicLv(p.basic);
    this.state = st;
    setStage(st.stage, st.seed);
    this.chestQueue = [];
    this.timeCd = r.timeCd || 0;
    this.playerCastId = p.castId;
    ui.setSchool(p.school);
    if (r.at === 'map') this.showMap(); else this.enterStage();
  }

  /** Salva a jornada (posição, vida, aprimoramentos, relíquias) para continuar depois. */
  private persist(at: 'map' | 'play' = 'play') {
    if (!this.state || this.state.player.dead || this.isGuest || this.state.training) return;
    if (at === 'play' && this.mode !== 'play' && this.mode !== 'paused' && this.mode !== 'choice') return;
    save.saveRun(this.state.ally ? { ...this.state, ally: null } : this.state, at, this.timeCd); // em dupla salva só o seu mago
  }

  private hitsMage(e: PointerEvent) {
    const r = this.renderer.domElement.getBoundingClientRect();
    const m = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    this.raycaster.setFromCamera(m, this.showCam);
    return this.raycaster.intersectObject(this.showcase!.mage.root, true).length > 0;
  }

  /**
   * Sonda dos testes (só no modo de desenvolvimento): o herói do pedestal do menu está com o motor de
   * partículas do jogo e com as cores certas? Usada por test/menu-aura.mjs.
   */
  private probeMenu() {
    if (!import.meta.env.DEV) return;
    (window as unknown as { __menuAura: unknown }).__menuAura = {
      hero: () => { const h = this.showHero; return h && { cls: h.cls, school: h.school, form: h.form, fx: h.fx === this.spellFx, blood: fxState.blood, necro: fxState.necro }; },
      count: (on: boolean) => { const t = this.spellFx.tally; this.spellFx.tally = on ? {} : null; return t; },
    };
  }

  private openShowcase(school: SchoolId) {
    this.probeMenu();
    if (!this.showcase) {
      this.showcase = new MageShowcase(this.spellFx);
      this.showcase.onCast = (hand, body) => castFx(this.spellFx, this.showcase!.school, 2, hand, body);
    }
    const opening = !this.showcase.group.parent;
    if (opening) {
      this.scene.add(this.showcase.group);
      this.setShowcaseLook();
      this.showcase.intro = 1;
    }
    this.showcase.setSchool(school, false);
    // o herói salvo já veio na abertura: entra no mesmo quadro, sem passar pelo mago genérico
    this.showcaseClass(save.getClass());
    if (opening) this.showcase.mage.play('Spellcast_Raise', { once: true, restart: true });
  }

  private pvK = 0;
  private pvFree = 1; // fração da largura livre à esquerda do painel do herói (prévia)
  private pvSpan = 0;
  private pvCenter = new THREE.Vector3(); // centro da prévia (a câmera desliza até ele)
  private showcaseToken = 0;
  /** Põe no pedestal o herói da classe escolhida (na hora, se os modelos já vieram). */
  private showcaseClass(cls: ClassId, form = false) {
    const tok = ++this.showcaseToken;
    const put = () => {
      if (tok !== this.showcaseToken || !this.showcase) return;
      const sc = this.showcase, fresh = !sc.ready;
      const h = showcaseHero(this.spellFx, cls, sc.school, form);
      this.showHero = h;
      sc.setActor(h.actor, { dress: id => { menuSchool(this.spellFx, h, id); h.setSchool(id); }, update: dt => { heroTime.value += dt; h.update(dt); }, hand: () => h.hand() });
      if (fresh && sc.group.parent) sc.mage.play('Spellcast_Raise', { once: true, restart: true });
    };
    if (heroReady(cls)) put();
    else loadHero(cls).then(put); // enquanto carrega, fica o herói anterior (ou o pedestal vazio)
  }

  private closeShowcase() {
    this.stopPreview();
    this.showcase?.group.removeFromParent();
    this.renderPass.camera = this.camera;
    this.resize();
  }

  private setShowcaseLook() {
    const c = document.createElement('canvas'); c.width = 2; c.height = 256;
    const g = c.getContext('2d')!;
    const gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, '#1d1830'); gr.addColorStop(0.6, '#110f1c'); gr.addColorStop(1, '#08070d');
    g.fillStyle = gr; g.fillRect(0, 0, 2, 256);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    this.scene.background = tex;
    this.scene.fog = new THREE.Fog(0x0b0910, 26, 48);
    this.hemi.color.setHex(0x8d86b8); this.hemi.groundColor.setHex(0x140e1a); this.hemi.intensity = 0.45;
    this.sun.color.setHex(0xffe2c0); this.sun.intensity = 0.9;
    this.bloom.strength = 0.6;
    for (const l of this.lightPool) l.intensity = 0;
    for (const sl of this.lightSlots) { sl.spot = null; sl.w = 0; }
    this.side.intensity = 0;
    this.ambient.clear();
  }

  /** Câmera da vitrine (em perspectiva): o mago grande no centro, com aproximação ao abrir. */
  private showcaseCam(dt = 1 / 60) {
    const w = this.hostW, h = this.hostH, a = w / h;
    const portrait = a < 0.9, short = !portrait && h < 520, home = this.focus === 'home';
    // altura visível na distância do mago e onde o centro dele fica na tela (fração a partir do topo)
    let vis: number, at: number;
    if (portrait) { vis = Math.max(6.4, 3.7 / a); at = home ? 0.31 : 0.33; }
    else if (short) { vis = 4.6; at = 0.55; }
    else { vis = home ? 5.2 : 4.8; at = home ? 0.6 : 0.52; }
    const k = this.showcase?.intro ?? 0;
    vis *= 1 + 0.7 * k * k; // começa mais longe e se aproxima
    // prévia de habilidade: herói e boneco inteiros no quadro (os painéis somem); a câmera desliza até lá
    const pv = this.preview?.on ? this.preview : null;
    const pdt = Math.min(0.1, dt);
    this.pvK += ((pv ? 1 : 0) - this.pvK) * Math.min(1, pdt * 4);
    if (pv) this.pvSpan = pv.span;
    // o painel do herói continua à direita: a cena se encaixa no espaço livre à esquerda dele
    if (pv) { const r = document.querySelector('.hero-panel')?.getBoundingClientRect(); this.pvFree = r && r.left > w * 0.3 ? r.left / w : 1; }
    let pk = 0;
    if (this.pvK > 0.001) { pk = this.pvK * this.pvK * (3 - 2 * this.pvK); vis += (Math.max(5.4, (this.pvSpan + 3.2) / (a * this.pvFree)) - vis) * pk; at += ((short ? 0.38 : 0.45) - at) * pk; }
    const cam = this.showCam;
    cam.aspect = a;
    const d = vis / (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)));
    const target = new THREE.Vector3(0, 1.25 + (at - 0.5) * vis, 0);
    target.add(this.pvCenter.lerp(pv ? pv.center : new THREE.Vector3(), Math.min(1, pdt * 4)));
    const sway = Math.sin(performance.now() / 4500) * 0.12;
    const dir = new THREE.Vector3(0.18 + sway, 0.2, 1).normalize();
    cam.position.copy(target).addScaledVector(dir, d);
    cam.lookAt(target);
    const off = (1 - this.pvFree) * w / 2 * pk;
    if (off > 0.5) cam.setViewOffset(w, h, off, 0, w, h); else cam.clearViewOffset();
    cam.updateProjectionMatrix();
    this.renderPass.camera = cam;
    const fog = this.scene.fog as THREE.Fog | null;
    if (fog) { fog.near = d + 3; fog.far = d + 20; }
    this.sun.position.set(5, 12, 10);
    this.sun.target.position.set(0, 0, 0);
    this.spellFx.setScale(this.renderer.getDrawingBufferSize(new THREE.Vector2()).y / vis);
  }



  showHelp(then: () => void, to?: string) { ui.help(this.state?.player.school ?? 'arcano', this.isTouch, then, this.padKind(), to); }
  private padKind() { return this.pad.active ? this.pad.kind : null; }

  private showMap() {
    dicas.clearHints();
    this.mode = 'map';
    this.openShowcase(this.state.player.school);
    this.persist('map');
    ui.showHud(false);
    this.drawMap();
    if (this.isHost) this.net!.send({ t: 'scene', scene: 'map', stage: this.state.stage, relics: this.state.relics, score: this.state.score });
  }

  /** Modo de teste: o botão "Ir para esta fase" do mapa pula direto para ela. */
  /**
   * Atalhos: antes de dar o primeiro passo numa jornada nova, dá para começar em qualquer fase
   * que já foi alcançada em alguma jornada (progresso salvo). Na prévia (?previa=1) todas ficam abertas para teste.
   */
  private canJump(i: number) {
    const s = this.state;
    if (PREVIEW) return true;
    return cycleOf(s.stage) === 0 && s.t === 0 && s.bossesDefeated === 0 && i <= save.getProgress().etapaMax;
  }

  private jumpTo(i: number) {
    const s = this.state;
    if (!this.canJump(i)) return;
    const target = cycleOf(s.stage) * THEMES.length + i;
    // ganha as relíquias dos chefões anteriores para a fase ficar jogável
    for (let k = 0; k < target; k++) { const r = themeOf(k).boss.relic; if (!s.relics.includes(r)) s.relics.push(r); }
    s.player.hp = s.player.maxHp;
    startStage(s, target);
    this.showMap();
  }

  private async enterStage() {
    // modelos da etapa são baixados só quando ela começa
    const th = themeOf(this.state.stage);
    await loadModels((d, t) => { if (d < t) ui.loading(d, t); }, th);
    await loadHero(this.state.player.cls ?? 'mago');
    if (this.state.ally) await loadHero(this.state.ally.cls ?? 'mago');
    loadModels(() => {}, themeOf(this.state.stage + 1)); // adianta a próxima etapa
    ui.hideScreen();
    this.clearWorld();
    this.closeShowcase();
    setMood('dungeon');
    this.setTheme(themeOf(this.state.stage));
    this.history = [];
    this.floorCp = null; this.cpFloor = -1;
    await this.prepare(this.state.training ? 'Sala de treinamento' : this.theme.name);
    this.mode = 'play';
    this.epoch++;
    if (this.isHost) { placeAlly(this.state); this.net!.send({ t: 'scene', scene: 'play', stage: this.state.stage, seed: this.state.seed, cls: [this.state.player.cls ?? 'mago', this.state.ally?.cls ?? 'mago'] }); this.sendSnap(); }
    ui.showHud(true);
    const p = this.state.player;
    this.camTarget.set(wx(p.x), heightAt(p.floor, p.x, p.y), wz(p.y));
    const tr = this.state.training;
    ui.trainPanel(tr ? TRAIN_LEVELS.map(l => l.name) : null, tr?.level ?? 0, k => this.setTrainLevel(k), tr ? this.trainStages() : undefined);
    if (tr) ui.banner('Arena de treino', this.theme.name, 2600);
    else ui.banner(this.theme.name, `Etapa ${this.state.stage + 1}`, 2400);
    // primeira vez na fase: cards de dica (puláveis). Em dupla o mundo não para, então só as dicas na hora certa.
    if (!tr && !this.net && dicas.hasStageTips(this.theme.name)) {
      this.mode = 'choice';
      this.keys.clear(); this.mouseL = false;
      dicas.stageIntro(this.theme.name, () => { if (this.mode === 'choice') this.mode = 'play'; });
    }
  }

  private warmed = new WeakSet<THREE.Material>();
  private markWarm(root: THREE.Object3D) { root.traverse(o => { const m = (o as THREE.Mesh).material; if (m) for (const x of ([] as THREE.Material[]).concat(m)) this.warmed.add(x); }); }
  /**
   * Boneco que entra no meio da luta com material ainda não compilado (bot, invocação, chefão):
   * compila em paralelo numa camada escondida e só aparece quando o shader está pronto, sem travar o quadro.
   */
  private warmIn(root: THREE.Object3D) {
    let fresh = false;
    root.traverse(o => { const m = (o as THREE.Mesh).material; if (m) for (const x of ([] as THREE.Material[]).concat(m)) if (!this.warmed.has(x)) fresh = true; });
    if (!fresh) return;
    this.markWarm(root);
    const objs: THREE.Object3D[] = [];
    root.traverse(o => { objs.push(o); o.layers.set(31); });
    let back = false;
    const show = () => { if (back) return; back = true; for (const o of objs) o.layers.set(0); };
    setTimeout(show, 1200);
    this.renderer.compileAsync(root, this.camera, this.scene).then(show, show);
  }

  /**
   * Aquecimento da fase, atrás de um véu: sobe as texturas para a GPU, compila os shaders da fase,
   * dos inimigos, do chefão e dos efeitos, e desenha dois quadros escondidos.
   * Assim o primeiro golpe e o primeiro inimigo não travam o jogo.
   */
  private async prepare(title: string) {
    const ov = prepOverlay(title);
    const r = this.renderer;
    const keep = this.mode;
    this.mode = 'paused'; // monta o andar (sync) sem o tempo andar
    await nextFrame();
    // 1. texturas
    const texs = new Set<THREE.Texture>();
    const grab = (o: THREE.Object3D) => o.traverse(x => {
      const m = (x as THREE.Mesh).material;
      if (m) for (const mm of ([] as THREE.Material[]).concat(m)) for (const v of Object.values(mm)) if ((v as THREE.Texture | null)?.isTexture) texs.add(v as THREE.Texture);
    });
    grab(this.scene);
    for (const g of Object.values(models)) grab(g.scene);
    for (const t of Object.values(fxTex)) texs.add(t);
    let i = 0;
    for (const t of texs) {
      if (t.image) r.initTexture(t);
      if (++i % 12 === 0) { ov.set(0.05 + 0.4 * i / texs.size, 'Carregando texturas…'); await nextFrame(); }
    }
    // 2. efeitos: cada tipo de partícula, marca, raio e cristal uma vez, longe da câmera
    ov.set(0.5, 'Preparando as magias…');
    const far = new THREE.Vector3(this.camTarget.x, -60, this.camTarget.z);
    for (const stretch of [false, true]) for (const add of [false, true]) QS({ p: far, n: 1, life: [0.05, 0.05], stretch, add });
    this.spellFx.P({ tex: 'spark_05', p: far, life: 0.05 }, true);
    this.spellFx.P({ tex: 'drop', p: far, life: 0.05, norm: true }, true);
    this.spellFx.D({ tex: 'circle_05', p: far, life: 0.05 });
    this.spellFx.D({ tex: 'circle_05', p: far, life: 0.05, norm: true });
    this.spellFx.bolt(far, far.clone().add(new THREE.Vector3(1, 0, 0)), 0xffffff, 0.05, 0.05);
    this.spellFx.spike(far, 0.1, 0.1, 0.05);
    updateWater(0.001);
    // 3. inimigos e chefão desta fase, com as cores da fase
    const th = themeOf(this.state.stage);
    // cada vaga com o seu modelo e a sua pintura: a pintura lê a textura pixel a pixel (300 ms ou mais no
    // celular) e só fica guardada depois da primeira vez; sem isso, cada tipo novo travava o jogo ao surgir
    const pairs = new Map<string, Monster>();
    for (const n of ['skel_minion', 'skel_warrior', 'skel_rogue', 'skel_mage']) pairs.set(n, { model: n, boss: false, scale: 1, kind: 'minion' } as unknown as Monster);
    for (const [kind, n] of Object.entries(th.monsterModels)) pairs.set(`${kind}:${n}`, { model: n, boss: false, scale: 1, kind, pk: kind } as unknown as Monster);
    const probes = [...pairs.values()].filter(m => models[m.model]).map(m => this.makeMonsterActor(m));
    if (models[th.boss.model]) probes.push(this.makeMonsterActor({ model: th.boss.model, boss: true, scale: 1, kind: 'minion' } as unknown as Monster));
    // projéteis e cristais usam materiais próprios
    const extra = new THREE.Group();
    for (const m of Object.values(this.mat)) extra.add(new THREE.Mesh(this.geo.shot, m));
    ov.set(0.6, 'Preparando os inimigos…');
    await Promise.all([
      r.compileAsync(this.scene, this.camera),
      r.compileAsync(extra, this.camera, this.scene),
      ...probes.map(a => r.compileAsync(a.root, this.camera, this.scene)),
      ...Object.values(models).map(g => r.compileAsync(g.scene, this.camera, this.scene)),
    ]).catch(() => {});
    for (const a of probes) { this.markWarm(a.root); a.dispose(); }
    this.markWarm(this.scene);
    // 4. dois quadros de verdade escondidos (sombra, bloom e buffers sobem para a GPU)
    ov.set(0.9, 'Quase lá…');
    for (let k = 0; k < 3; k++) await nextFrame();
    this.mode = keep;
    ov.set(1);
    ov.done();
  }

  private clearWorld() {
    for (const ch of this.chains) ch.c.dispose();
    this.chains = [];
    if (this.bossChain) { this.bossChain.dispose(); this.bossChain = null; }
    for (const v of this.floors.values()) disposeFloor(v);
    this.floors.clear();
    for (const a of this.actors.values()) a.dispose();
    this.actors.clear();
    for (const r of this.bossRigs.values()) r.dispose();
    this.bossRigs.clear();
    this.hero?.dispose(); this.hero = null; this.player = null;
    this.allyHero?.dispose(); this.allyActor?.dispose(); this.allyActor = null; this.allyHero = null; this.allyHand = null;
    for (const m of this.shotMeshes.values()) m.removeFromParent();
    this.shotMeshes.clear();
    for (const m of this.teleMeshes.values()) m.removeFromParent();
    this.teleMeshes.clear();
    for (const m of this.hazMeshes.values()) m.removeFromParent();
    this.hazMeshes.clear();
    for (const m of this.pzMeshes.values()) m.removeFromParent();
    this.pzMeshes.clear();
    for (const d of this.hazDrops) d.o.removeFromParent();
    this.hazDrops = [];
    for (const m of this.ambMeshes.values()) m.g.removeFromParent();
    this.ambMeshes.clear();
    for (const m of this.gemMeshes.values()) m.removeFromParent();
    this.gemMeshes.clear();
    this.bossRelic?.removeFromParent(); this.bossRelic = null;
    this.dropRelic?.removeFromParent(); this.dropRelic = null;
    for (const v of this.spellViews.values()) v.obj.removeFromParent();
    this.spellViews.clear();
    this.zoneSeen.clear();
    this.ghosted.clear();
    if (this.sea) this.sea.visible = false;
    for (const o of this.orbViews) o.removeFromParent();
    this.orbViews = [];
    for (const c of this.chestViews.values()) { c.obj.removeFromParent(); c.beam.removeFromParent(); }
    this.chestViews.clear();
    this.spellFx.clear();
    this.roots.clear();
    this.broomFx.clear();
    this.frost.clear();
    this.hand = null;
  }

  private togglePause() {
    if (this.mode === 'play') {
      this.mode = 'paused';
      this.persist();
      ui.pause(() => this.togglePause(), () => {
        ui.hideScreen();
        if (this.isGuest) { this.leaveCoop(); ui.centerMsg(''); this.showMenu(); return; }
        if (this.state.training) { this.clearWorld(); this.showMenu(); return; }
        this.mode = 'dead'; this.gameOver();
      }, () => this.showHelp(() => { this.mode = 'play'; this.togglePause(); }, 'Pausa'),
        () => this.openSchool('run'), () => { this.persist(); ui.hideScreen(); if (this.net) { this.leaveCoop(); ui.centerMsg(''); } this.clearWorld(); this.showMenu(); }, !!this.state.training,
        this.state.training ? {
          levels: TRAIN_LEVELS.map(l => l.name), level: () => this.state.training?.level ?? 0, onLevel: i => this.setTrainLevel(i),
          stages: THEMES.map(t => t.name), stage: () => this.state.stage % THEMES.length, onStage: i => { ui.hideScreen(); this.mode = 'play'; this.setTrainStage(i); }, // troca o cenário e volta ao jogo
          relics: this.state.relics, equipped: () => equippedRelics(this.state), onEquip: r => this.toggleEquip(r),
        } : undefined);
    } else if (this.mode === 'paused') {
      ui.hideScreen();
      this.mode = 'play';
      this.clock.getDelta();
    }
  }

  private offerUpgrade(title: string, then: () => void, schoolFirst = false) {
    this.mode = 'choice';
    this.keys.clear(); this.mouseL = false;
    const p = this.state.player;
    const all = this.upgrades(p.school);
    const own = all.filter(u => u.school);
    const pool = all.slice();
    const opts: Upgrade[] = [];
    // sempre pelo menos um aprimoramento da escola (no baú, dois)
    for (let k = 0; k < (schoolFirst ? 2 : 1); k++) { const u = own.splice(Math.floor(Math.random() * own.length), 1)[0]; if (u) { opts.push(u); pool.splice(pool.indexOf(u), 1); } }
    while (opts.length < 3 && pool.length) opts.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
    ui.upgradeChoice(opts, title, p.up, p.school, u => {
      this.applyUpgrade(u.id);
      sfx2.upgrade();
      ui.hideScreen();
      then();
    });
  }

  /** Grimório: gasta cristais em qualquer aprimoramento, a qualquer momento, sem limite. */
  private toggleGrimoire() {
    if (this.mode === 'choice' && document.getElementById('grim')) { this.closeGrimoire(); return; }
    if (this.mode !== 'play') return;
    this.mode = 'choice';
    this.keys.clear(); this.mouseL = false; this.touchFire = false;
    this.renderGrimoire();
  }

  private renderGrimoire() {
    const p = this.state.player;
    ui.grimoire(this.upgrades(p.school), p.up, p.crystals, p.school, upgradeCost, u => {
      const cost = upgradeCost(p.up[u.id] ?? 0);
      if (p.crystals < cost) return;
      p.crystals -= cost;
      this.applyUpgrade(u.id, p, true);
      sfx2.upgrade();
      this.renderGrimoire();
    }, () => this.closeGrimoire());
  }

  private closeGrimoire() {
    ui.hideScreen();
    this.mode = 'play';
    this.clock.getDelta();
  }

  /** Maestria da escola: abates liberam e fortalecem os ataques básicos (fica salvo). */
  private gainMastery(pts: number) {
    const p = this.state.player;
    const fresh = save.addMastery(p.school, p.basic, pts);
    const lv = save.basicLv(p.basic);
    if (lv > p.basicLv) { p.basicLv = lv; ui.banner(`${BASIC_BY_ID[p.basic].name} Nv ${lv + 1}`, 'Ataque básico mais forte', 1800); }
    for (const id of fresh) ui.banner(`Novo ataque: ${BASIC_BY_ID[id].name}`, '', 2600);
  }

  private applyUpgrade(id: string, p: Player = this.state.player, bought = false) {
    if (this.isGuest && p === this.state.player) this.net!.send({ t: bought ? 'buy' : 'up', id });
    const st = p.stats;
    p.up[id] = (p.up[id] ?? 0) + 1;
    switch (id) {
      case 'dmg': st.dmgMul *= 1.25; break;
      case 'rate': st.rateMul *= 0.85; break;
      case 'multi': st.multi += 1; break;
      case 'pierce': st.pierce += 1; break;
      case 'vigor': p.maxHp += 25; p.hp = p.maxHp; break;
      case 'nova': st.novaMul *= 1.3; break;
      case 'speed': st.speedMul *= 1.1; break;
      case 'leech': st.leech += 3; break;
      case 'na_heal': st.leech += 2; break;
      case 'magnet': st.magnetMul *= 1.6; st.gemScoreMul *= 1.5; break;
      case 'te_rewind': st.timeCdMul *= 0.8; break;
    }
    this.history = []; // não dá para voltar para antes de uma escolha
    // quem cair depois refaz o andar, mas não perde o aprimoramento que já escolheu
    const c = p === this.state.player ? this.floorCp?.player : this.floorCp?.ally;
    if (c && !this.isGuest) { c.up = structuredClone(p.up); c.stats = structuredClone(p.stats); c.maxHp = p.maxHp; c.crystals = p.crystals; }
    this.persist();
  }

  private onRelic(id: RelicId, e?: { had?: boolean }) {
    const s = this.state;
    dicas.seen(`rel-${id}`); // a carta da relíquia já explica o poder
    if (!s.training) dicas.trigger('evento:reliquia');
    if (this.isGuest) {
      // o anfitrião já guardou a relíquia: aqui só a festa e a carta do convidado
      save.progressBossBeaten(s.stage % THEMES.length); save.progressStageReached(s.stage + 1);
      sfx2.relic();
      this.mode = 'choice';
      this.keys.clear(); this.mouseL = false;
      const heroes = s.training ? [] : save.beatBoss(s.stage);
      ui.relicGained(id, !!e?.had, () => this.showNewHeroes(heroes, () => this.offerUpgrade('Etapa concluída!', () => { this.mode = 'map'; coopui.waitHost('Esperando o outro mago'); })));
      return;
    }
    const had = s.relics.includes(id);
    if (e) e.had = had;
    s.lives = Math.min(LIVES, livesOf(s) + 1); // vencer o chefão devolve uma vida
    if (!s.training) { save.progressBossBeaten(s.stage % THEMES.length); save.progressStageReached(s.stage + 1); }
    if (had && s.ally) s.ally.stats.relicCdMul[id] = (s.ally.stats.relicCdMul[id] ?? 1) * 0.75;
    if (id === 'ampulheta' && s.ally) s.ally.stats.timeCdMul *= 0.5;
    if (had) s.player.stats.relicCdMul[id] = (s.player.stats.relicCdMul[id] ?? 1) * 0.75;
    else { s.relics.push(id); if (s.equip && !isPassiveRelic(id) && s.equip.length < RELIC_SLOTS) s.equip.push(id); }
    if (id === 'ampulheta') s.player.stats.timeCdMul *= 0.5;
    sfx2.relic();
    this.mode = 'choice';
    this.keys.clear(); this.mouseL = false;
    const heroes = s.training ? [] : save.beatBoss(s.stage);
    ui.relicGained(id, had, () => this.showNewHeroes(heroes, () => {
      this.offerUpgrade('Etapa concluída!', () => {
        s.player.hp = s.player.maxHp;
        if (s.ally) { s.ally.hp = s.ally.maxHp; s.ally.dead = false; }
        startStage(s, s.stage + 1);
        this.clearWorld();
        this.showMap();
      });
    }));
  }

  /** Um aviso por herói liberado, em sequência. */
  private tipScan = 0;
  /** Primeira vez que um tipo de inimigo, horda, baú ou cristais aparece perto do herói: dica na hora certa. */
  /** Aprimoramentos à venda: os da Nova só depois de ganhar o Núcleo Estelar. */
  private upgrades(school: SchoolId) {
    const has = this.state?.relics.includes('estelar');
    return upgradesFor(school).filter(u => has || u.id !== 'nova');
  }

  private scanTips() {
    const s = this.state, p = s.player;
    for (const m of s.monsters) {
      if (m.floor !== p.floor || m.deadT > 0 || m.kind === 'boss' || m.mini) continue;
      if ((m.x - p.x) ** 2 + (m.y - p.y) ** 2 > 81) continue;
      dicas.trigger(`inimigo:${m.kind}`);
      if (m.patrol) dicas.trigger('horda:patrulha');
      if (m.nest) dicas.trigger('horda:ninho');
      if (m.elite) dicas.trigger('horda:elite');
    }
    if (s.chests.some(c => !c.open && c.floor === p.floor)) dicas.trigger('evento:bau');
    if (p.crystals >= 15) dicas.trigger('evento:cristais');
    // aviso de perigo no chão perto do herói: hora de ensinar a esquiva
    if (s.teles.some(t => t.floor === p.floor && !t.kind.startsWith('player') && t.dmg > 0 && (t.x - p.x) ** 2 + (t.y - p.y) ** 2 < (t.r + 2.5) ** 2)) dicas.trigger('evento:aviso');
  }

  private showNewHeroes(list: ClassId[], then: () => void) {
    if (!list.length) { then(); return; }
    dicas.trigger('evento:heroi');
    sfx2.relic();
    ui.heroUnlocked(list[0], () => this.showNewHeroes(list.slice(1), then));
  }

  /** Caiu de vez (sem voltar no tempo): gasta uma vida e refaz o andar, ou acaba a jornada se era a última. */
  private fall() {
    const s = this.state;
    if (s.training || livesOf(s) <= 1 || !this.floorCp) { this.gameOver(); return; }
    this.mode = 'falling';
    this.fallT = 1.8;
    sfx.death();
    save.progressLifeLost();
    ui.fx('dying', 0);
    const left = livesOf(s) - 1;
    s.lives = left; // o HUD já mostra a vida a menos
    ui.centerMsg(`${s.ally ? 'Vocês caíram' : 'Você caiu'}\n${left === 1 ? 'Última vida' : `Restam ${left} vidas`}`, '#ffb0bd');
  }

  /** Volta ao começo do andar com a vida cheia: monstros do andar de volta, aprimoramentos e relíquias mantidos. */
  private respawn() {
    const left = livesOf(this.state);
    const s = cloneState(this.floorCp!);
    s.lives = left;
    for (const p of [s.player, s.ally]) if (p) { p.dead = false; p.hp = p.maxHp; p.reviveT = 0; p.invT = 2; }
    this.state = s;
    this.history = [];
    this.epoch++;
    this.mode = 'play';
    ui.fx('rewind', 0); ui.centerMsg('');
    ui.banner(left === 1 ? 'Última vida' : `${left} vidas`, '', 1600);
    dicas.trigger('evento:queda');
    if (left === 1) dicas.trigger('evento:ultimaVida');
    this.persist();
  }

  private gameOver() {
    this.mode = 'dead';
    sfx.death();
    ui.fx('dying', 0); ui.centerMsg('');
    const s = this.state;
    const rec = submitScore(s.score, s.stage, s.player.floor);
    save.clearRun(); // morreu: volta do zero
    if (!s.training) save.progressRunLost();
    this.best = Math.max(this.best, s.score);
    if (this.isHost) this.net!.send({ t: 'scene', scene: 'over', score: s.score, stage: s.stage, floor: s.player.floor, kills: s.kills, gems: s.gems_ });
    setTimeout(() => {
      ui.showHud(false);
      ui.gameOver(s.score, s.stage, s.player.floor, s.kills, s.gems_, rec, () => this.newRun(), () => { this.leaveCoop(); this.showMenu(); });
    }, 1400);
  }

  // ---------------- relíquia do tempo ----------------
  private timeCooldown() { return this.isGuest ? this.timeCdMax || RELIC_TIME.cooldown : RELIC_TIME.cooldown * this.state.player.stats.timeCdMul; }

  private tryRewind() {
    if (this.isGuest) { this.net!.send({ t: 'rewind' }); return; }
    if (this.timeCd > 0 || this.history.length < 4) return;
    if (this.mode !== 'play' && this.mode !== 'dying') return;
    this.mode = 'rewinding';
    this.rewindFrames = this.history.slice();
    this.history = [];
    this.rewindT = 0;
    sfx.rewind();
    ui.fx('rewind', 1); ui.fx('dying', 0);
    ui.centerMsg('Voltando no tempo…', '#bfe6ff');
  }

  private updateRewind(dt: number) {
    this.rewindT += dt;
    const k = Math.min(1, this.rewindT / RELIC_TIME.rewindDuration);
    const e = 1 - Math.pow(1 - k, 2);
    const idx = Math.max(0, Math.round((this.rewindFrames.length - 1) * (1 - e)));
    this.state = cloneState(this.rewindFrames[idx]);
    if (k >= 1) {
      this.state = cloneState(this.rewindFrames[0]);
      this.state.player.invT = 1;
      if (this.state.ally) this.state.ally.invT = 1;
      this.epoch++;
      this.rewindFrames = [];
      this.timeCd = this.timeCooldown();
      this.mode = 'play';
      ui.fx('rewind', 0); ui.centerMsg('');
    }
  }

  // ---------------- entrada ----------------
  /** Lê o controle: na fase os botões viram as teclas do jogo; com uma tela aberta, navegam nela. */
  private padTick() {
    const c = this.pad;
    c.poll();
    const tips = dicas.introOpen();
    const menu = tips || !!document.querySelector('#screen.on');
    if (menu || !c.cur) { for (const k of this.padKeys) { this.keys.delete(k); sendKey(k, false); } this.padKeys.clear(); }
    // cards do começo da fase (fora do #screen): ✕/A segue, ○/B pula, direcional e L1/R1 trocam de card
    if (tips) {
      if (c.pressed.has('a')) tapKey('Enter');
      if (c.pressed.has('b')) tapKey('Escape');
      if (c.pressed.has('left') || c.pressed.has('lb')) tapKey('ArrowLeft');
      if (c.pressed.has('right') || c.pressed.has('rb')) tapKey('ArrowRight');
      return;
    }
    if (menu) { this.padMenu.tick(this.mode === 'paused'); return; }
    if (!c.pressed.size && !c.released.size) return;
    for (const b of c.pressed) {
      const k = PLAY_KEYS[b];
      if (!k) continue;
      if (k === 'Escape' || k === 'KeyG') { tapKey(k); continue; }
      this.padKeys.add(k);
      sendKey(k, true);
    }
    for (const b of c.released) {
      const k = PLAY_KEYS[b];
      if (k && this.padKeys.delete(k)) sendKey(k, false);
    }
  }

  private readInput(): Input {
    const k = this.keys;
    let sx = 0, sy = 0;
    if (k.has('KeyA') || k.has('ArrowLeft')) sx -= 1;
    if (k.has('KeyD') || k.has('ArrowRight')) sx += 1;
    if (k.has('KeyW') || k.has('ArrowUp')) sy -= 1;
    if (k.has('KeyS') || k.has('ArrowDown')) sy += 1;
    if (this.touchMove.lengthSq() > 0.03) { sx = this.touchMove.x; sy = this.touchMove.y; }
    const g = this.pad.cur;
    if (g) {
      if (g.down.has('left')) sx -= 1;
      if (g.down.has('right')) sx += 1;
      if (g.down.has('up')) sy -= 1;
      if (g.down.has('down')) sy += 1;
      if (g.lx * g.lx + g.ly * g.ly > 0.01) { sx = g.lx; sy = g.ly; }
    }
    // o analógico anda devagar quando inclinado pouco; teclado e direcional andam sempre no máximo
    const analog = Math.min(1, Math.hypot(sx, sy));
    let mx = sx + sy, my = sy - sx;
    const len = Math.hypot(mx, my);
    if (len) { mx /= len; my /= len; }
    if (g && analog < 1) { mx *= Math.max(0.35, analog); my *= Math.max(0.35, analog); }
    const p = this.state.player;
    const ph = heightAt(p.floor, p.x, p.y) + 1.35;
    this.raycaster.setFromCamera(this.mouse, this.camera);
    const hit = new THREE.Vector3();
    this.raycaster.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -ph), hit);
    // toque: o dedo está no botão do golpe, não no alvo; mira no inimigo mais próximo como na demo
    const auto = this.touchFire || (this.isTouch && !this.mouseAim) || this.pad.active;
    let aim = auto ? this.autoAim() : { x: hit.x / 2, y: hit.z / 2 };
    // analógico direito: mira para onde aponta (mesma rotação da tela para o mapa que o andar); solto, mira sozinho
    if (g && this.pad.active && g.rx * g.rx + g.ry * g.ry > 0.12) {
      const ax = g.rx + g.ry, ay = g.ry - g.rx, al = Math.hypot(ax, ay);
      aim = { x: p.x + (ax / al) * 5, y: p.y + (ay / al) * 5 };
    }
    // analógico direito empurrado = ataca para onde aponta (R3 também ataca, mirando sozinho)
    const padFire = !!g && this.pad.active && (g.rx * g.rx + g.ry * g.ry > 0.3 || g.down.has('r3'));
    return {
      moveX: mx, moveY: my, fire: this.mouseL || this.touchFire || padFire, aimX: aim.x, aimY: aim.y,
      dodge: this.dodgeReq,
      moves: ['Digit1', 'Digit2', 'Digit3', 'Digit4'].map(c => this.pressed.has(c)),
      relic: this.relicInput(),
    };
  }

  private drawMap() {
    const s = this.state;
    // mapa: volta ao menu com a jornada salva neste ponto (Continuar a retoma); em dupla, sai da sala
    ui.worldMap(s.stage, s.relics, s.score, () => this.enterStage(), equippedRelics(s), r => { this.toggleEquip(r); this.drawMap(); }, i => this.jumpTo(i), i => this.canJump(i),
      { to: 'Menu', go: () => { this.persist('map'); if (this.net) this.leaveCoop(); this.showMenu(); } });
  }

  private ghosted = new Map<THREE.Object3D, Map<THREE.Mesh, THREE.Material | THREE.Material[]>>();
  /** Deixa um personagem com cara de fantasma (translúcido e esverdeado) ou devolve os materiais. */
  private setGhost(root: THREE.Object3D, on: boolean) {
    const had = this.ghosted.get(root);
    if (on && !had) {
      const keep = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();
      const mk = (x: THREE.Material) => {
        const c = x.clone() as THREE.MeshStandardMaterial;
        c.transparent = true; c.opacity = Math.min(c.opacity, 0.42); c.depthWrite = false;
        if (c.emissive) { c.emissive = new THREE.Color(0x7fe8d8); c.emissiveIntensity = 0.55; }
        return c;
      };
      root.traverse(o => { const me = o as THREE.Mesh; if (!me.isMesh) return; keep.set(me, me.material); me.material = Array.isArray(me.material) ? me.material.map(mk) : mk(me.material); });
      this.ghosted.set(root, keep);
    } else if (!on && had) {
      for (const [me, mat] of had) { for (const c of ([] as THREE.Material[]).concat(me.material)) c.dispose(); me.material = mat; }
      this.ghosted.delete(root);
    }
  }

  /** Teclas Q, E, R acionam as 3 relíquias equipadas, na ordem. */
  private relicInput() {
    const out: Partial<Record<RelicId, boolean>> = {};
    if (!this.state) return out;
    equippedRelics(this.state).forEach((r, i) => {
      const c = 'Key' + RELIC_KEYS[i];
      if (r !== 'tempo') out[r] = r === 'passo' || r === 'raizes' || r === 'fantasma' || r === 'ancora' || r === 'engrenagem' || r === 'estelar' ? this.pressed.has(c) : this.keys.has(c);
    });
    return out;
  }
  private timeKey() { const i = this.state ? equippedRelics(this.state).indexOf('tempo') : -1; return i < 0 ? '' : 'Key' + RELIC_KEYS[i]; }

  /** Equipa ou tira uma relíquia (no mapa ou na sala de treinamento). */
  private toggleEquip(r: RelicId) {
    const s = this.state;
    if (!s || isPassiveRelic(r) || !s.relics.includes(r)) return;
    const eq = equippedRelics(s);
    if (eq.includes(r)) s.equip = eq.filter(x => x !== r);
    else if (eq.length < RELIC_SLOTS) s.equip = [...eq, r];
    else return;
    sfx.cast();
  }

  // ---------------- laço principal ----------------
  private frame() {
    const dt = Math.min(this.clock.getDelta(), 0.1);
    this.padTick();
    const tk = this.timeKey();
    if (tk && this.pressed.has(tk)) this.tryRewind();
    if (this.state?.player) setListener(this.state.player.x, this.state.player.y);

    // em dupla o mundo não para: quem está num menu fica protegido
    const coopBusy = this.isHost && (this.mode === 'choice' || this.mode === 'paused');
    if (this.mode === 'play' && this.state && (this.tipScan -= dt) <= 0) { this.tipScan = 0.5; this.scanTips(); }
    if (this.isGuest) {
      if (this.pendingScene && this.mode !== 'choice' && this.mode !== 'paused') this.guestScene(this.pendingScene);
      this.guestFrame(dt);
    } else if (this.mode === 'play' || coopBusy) {
      this.timeCd = Math.max(0, this.timeCd - dt);
      // passos fixos: o jogo anda na mesma velocidade mesmo em máquinas lentas
      const n = Math.ceil(dt / (1 / 40));
      const input = coopBusy ? idleInput(true) : this.readInput();
      this.dodgeReq = false;
      const startMode = this.mode;
      for (let i = 0; i < n && this.mode === startMode; i++) {
        const ally = this.state.ally ? this.allyIn : null;
        this.handle(step(this.state, input, dt / n, ally));
        input.relic = { escudo: input.relic.escudo, brasa: input.relic.brasa, gelo: input.relic.gelo };
        input.dodge = false; // só no aperto: um passo e pronto
        if (ally) { ally.relic = { escudo: ally.relic.escudo, brasa: ally.relic.brasa, gelo: ally.relic.gelo }; ally.moves = undefined; ally.dodge = false; }
      }
      this.snapAcc += dt;
      if (this.snapAcc >= 1 / RELIC_TIME.snapshotHz && (this.mode === 'play' || coopBusy)) {
        this.snapAcc = 0;
        this.history.push(cloneState(this.state));
        if (this.history.length > RELIC_TIME.seconds * RELIC_TIME.snapshotHz) this.history.shift();
      }
      // guarda o começo de cada andar (é para onde se volta ao perder uma vida)
      const pf = this.state.player.floor;
      if (this.mode === 'play' && pf !== this.cpFloor && !this.state.player.dead && !this.state.training) { this.cpFloor = pf; this.floorCp = cloneState(this.state); }
      this.saveAcc += dt;
      if (this.saveAcc > 4) { this.saveAcc = 0; this.persist(); }
    } else if (this.mode === 'rewinding') {
      this.updateRewind(dt);
    } else if (this.mode === 'dying') {
      const before = Math.ceil(this.dyingT);
      this.dyingT -= dt;
      if (Math.ceil(this.dyingT) !== before) sfx.heartbeat();
      ui.centerMsg(`${this.rewindHint()} para voltar no tempo  ${Math.max(0, Math.ceil(this.dyingT))}`, '#ffe9a8');
      if (this.dyingT <= 0) this.fall();
    } else if (this.mode === 'falling') {
      this.fallT -= dt;
      if (this.fallT <= 0) this.respawn();
    }
    const q = this.chestQueue[0];
    if (q && this.mode === 'play' && (q.t -= dt) <= 0) {
      this.chestQueue.shift();
      this.offerUpgrade(`Baú de poder · +${q.bonus} cristais`, () => { this.mode = 'play'; }, true);
    }
    if (this.isHost) {
      this.sendAcc += dt;
      if (this.sendAcc >= 1 / 20 && ['play', 'rewinding', 'dying', 'falling', 'choice', 'paused'].includes(this.mode)) { this.sendAcc = 0; this.sendSnap(); }
    }
    this.pressed.clear();

    const frozen = !this.net && (this.mode === 'paused' || this.mode === 'choice');
    let animDt = frozen ? 0 : this.mode === 'dying' ? dt * 0.25 : dt;
    if (this.hitStop > 0) { this.hitStop -= dt; animDt *= 0.05; }
    this.meleeFx.update(animDt);
    this.demoFx.update(animDt); // antes de posicionar os bonecos: o jogo manda na posição
    if (this.state && this.mode !== 'menu' && this.mode !== 'map' && !(this.isGuest && !this.guestReady)) { this.sync(animDt); this.demoFx.afterSync(animDt); }
    else if (this.showcase?.group.parent) { this.showcase.update(dt); this.preview?.update(dt); this.showcaseCam(dt); }
    this.particles.update(animDt);
    this.rings.update(animDt);
    // no menu manda o herói do pedestal (a jornada anterior pode ter deixado outra escola/classe no motor)
    const menuHero = this.showcase?.group.parent ? this.showHero : null;
    if (menuHero) menuSchool(this.spellFx, menuHero, menuHero.school);
    else if (this.state?.player) useSchool(this.spellFx, this.state.player.school, this.state.player.cls === 'vampiro', this.state.player.cls === 'necromante');
    this.spellFx.update(animDt);
    this.broomFx.update(animDt, performance.now() / 1000);
    updateWater(animDt);
    const inWorld = !!this.state && this.mode !== 'menu' && this.mode !== 'map';
    this.ambient.update(animDt, new THREE.Vector3(this.camTarget.x + 0.8, this.camTarget.y - 1, this.camTarget.z + 0.8), inWorld);
    waterTime.value += animDt;
    if (this.sea) this.sea.position.set(this.camTarget.x, this.sea.position.y, this.camTarget.z);
    this.hurtFx = Math.max(0, this.hurtFx - dt * 2.5);
    ui.fx('hurt', this.hurtFx);
    if (document.hidden) return; // aba em segundo plano (jogo em dupla): só a simulação
    if (this.state && (this.mode === 'play' || this.mode === 'rewinding' || this.mode === 'dying' || this.mode === 'falling') && !(this.isGuest && !this.guestReady)) this.hud();
    this.composer.render();
  }

  // ---------------- jogo em dupla ----------------
  private hostSchool: SchoolId = 'arcano';
  private guestReady = false; // convidado já tem o mundo carregado
  private hostMode = 'play';
  private hostDying = 0;

  /**
   * Em dupla, o anfitrião é quem roda o mundo. Com a aba dele em segundo plano (por exemplo,
   * dois navegadores no mesmo computador e a pessoa clicando na janela do convidado), o navegador
   * para de desenhar e o mundo congelava: o convidado só andava (o passo é previsto na tela dele),
   * sem golpes, Nova nem relíquias. Um relógio num worker (que o navegador não freia) segue
   * rodando a simulação, sem desenhar, até a aba voltar.
   */
  private bgWorker: Worker | null = null;
  private bgTick() {
    const need = document.hidden && !!this.net;
    if (need && !this.bgWorker) {
      const src = 'setInterval(() => postMessage(0), 1000 / 30);';
      this.bgWorker = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
      this.bgWorker.onmessage = () => { if (document.hidden && this.net) this.frame(); else this.bgTick(); };
    } else if (!need && this.bgWorker) {
      this.bgWorker.terminate();
      this.bgWorker = null;
    }
  }

  private hookNet(net: Coop) {
    this.net = net;
    net.onMsg = m => { if (this.net === net) this.onNet(m); };
    net.onClose = why => { if (this.net === net) this.netLost(why); };
    this.bgTick();
  }

  /** Anfitrião: escolhe o herói (classe e escola), abre a sala e espera o segundo mago. */
  private createRoom() {
    this.focus = 'school';
    this.openSchool('start', { host: true });
  }

  private openRoom() {
    const school = save.getProfile().school; // escola e ataque escolhidos na tela do herói
    this.hostSchool = school;
    this.focus = 'home';
    coopui.waiting(null, school, () => this.cancelRoom());
    const net = Coop.host(code => { if (this.net === net && this.mode === 'menu') coopui.waiting(code, school, () => this.cancelRoom()); },
      why => { if (this.net === net) { this.leaveCoop(); coopui.failed(why, () => this.showMenu()); } });
    this.hookNet(net);
  }

  private cancelRoom() { this.leaveCoop(); this.showMenu(); }

  /**
   * Convidado: código da sala (digitado ou vindo do convite) e depois a tela do herói,
   * para escolher classe, escola e golpes antes de entrar. Sem isso, quem abria o convite
   * num navegador novo entrava sempre como Mago de Arcano.
   */
  private joinRoom(prefill: string) {
    const pick = (code: string) => { this.focus = 'school'; this.openSchool('start', { code }); };
    if (cleanCode(prefill).length >= 4) { pick(prefill); return; }
    coopui.joinPrompt(prefill, pick, () => this.showMenu());
  }

  private connectRoom(code: string) {
    const school = save.getProfile().school, basic = save.equippedBasic(school);
    this.guestSchool = school;
    this.focus = 'home';
    coopui.connecting(cleanCode(code), () => this.cancelRoom());
    const net = Coop.join(code, why => { if (this.net === net) { this.leaveCoop(); coopui.failed(why, () => this.showMenu()); } });
    net.onOpen = () => { coopui.status('Conectado! Esperando o outro mago…'); const cls = save.getClass(); net.send({ t: 'hello', school, basic, lv: save.basicLv(basic), cls, kit: save.kitSlots(cls), nick: save.getNick(), v: 1 }); };
    this.hookNet(net);
  }

  private leaveCoop() {
    const net = this.net;
    this.net = null;
    net?.close();
    if (this.state) this.state.ally = null;
    this.allyHero?.dispose(); this.allyActor?.dispose(); this.allyActor = null; this.allyHero = null;
    this.allyIn = null;
    this.partnerNick = '';
    this.guestReady = false;
    this.pendingScene = null;
    coopui.partnerHud(null);
  }

  private netLost(why: string) {
    const guest = this.isGuest;
    const inRun = !!this.state && this.mode !== 'menu';
    this.leaveCoop();
    if (guest) {
      this.clearWorld();
      this.mode = 'menu';
      ui.showHud(false);
      ui.centerMsg(''); ui.fx('dying', 0); ui.fx('rewind', 0);
      coopui.failed(`${why} A partida ficou com o anfitrião.`, () => this.showMenu());
    } else if (inRun) {
      ui.banner('O outro mago saiu', 'Você segue sozinho', 2600);
    } else {
      coopui.failed(why, () => this.showMenu());
    }
  }

  private onNet(m: Msg) {
    if (m.t === 'bye') { this.netLost(this.isGuest ? 'O anfitrião saiu da sala.' : 'O outro mago saiu da sala.'); return; }
    if (this.net?.role === 'host') {
      const s = this.state;
      switch (m.t) {
        case 'hello':
          this.guestSchool = (m.school as SchoolId) ?? 'arcano';
          this.guestBasic = { id: (m.basic as string) ?? '', lv: (m.lv as number) ?? 0 };
          this.guestCls = isClass(m.cls) ? m.cls : 'mago';
          this.guestKit = Array.isArray(m.kit) ? (m.kit as number[]) : undefined;
          this.partnerNick = save.cleanNick(m.nick);
          this.net.send({ t: 'welcome', school: this.hostSchool, nick: save.getNick() });
          if (this.mode === 'menu') this.startRun(this.hostSchool);
          break;
        case 'in': {
          const i = m.i as Input;
          if (m.ep !== this.epoch) delete i.at; // posição de antes da volta no tempo / outra etapa
          const prev = this.allyIn;
          if (prev?.relic.passo) i.relic.passo = true;
          if (prev?.relic.raizes) i.relic.raizes = true;
          if (prev?.moves && i.moves) i.moves = i.moves.map((v, k) => v || !!prev.moves![k]); else if (prev?.moves) i.moves = prev.moves;
          this.allyIn = i;
          break;
        }
        case 'up': if (s?.ally) this.applyUpgrade(m.id as string, s.ally); break;
        case 'buy': {
          const a = s?.ally;
          if (!a) break;
          const cost = upgradeCost(a.up[m.id as string] ?? 0);
          if (a.crystals < cost) break;
          a.crystals -= cost;
          this.applyUpgrade(m.id as string, a);
          break;
        }
        case 'rewind': this.tryRewind(); break;
        case 'basic': if (s?.ally) { s.ally.basic = m.id as string; s.ally.basicLv = m.lv as number; } break;
      }
      return;
    }
    switch (m.t) {
      case 'full': this.leaveCoop(); coopui.failed('Essa sala já está cheia (2 magos).', () => this.showMenu()); break;
      case 'welcome':
        this.hostSchool = m.school as SchoolId;
        this.partnerNick = save.cleanNick(m.nick);
        this.mode = 'choice';
        ui.setSchool(this.guestSchool);
        this.showHelp(() => { this.mode = 'menu'; coopui.waitHost('O outro mago está se preparando'); });
        break;
      case 'scene':
        if (m.scene === 'over' || (this.mode !== 'choice' && this.mode !== 'paused')) this.guestScene(m);
        else this.pendingScene = m;
        break;
      case 'snap': this.applySnap(m); break;
    }
  }

  private async guestScene(m: Msg) {
    this.pendingScene = null;
    switch (m.scene) {
      case 'map':
        this.mode = 'map';
        this.guestReady = false;
        ui.showHud(false);
        this.openShowcase(this.guestSchool);
        ui.worldMap(m.stage as number, m.relics as RelicId[], m.score as number, () => {});
        coopui.waitHost('Esperando o outro mago entrar');
        break;
      case 'play': {
        const stage = m.stage as number;
        this.guestReady = false;
        setStage(stage, m.seed as number);
        this.mode = 'map';
        const th = themeOf(stage);
        await loadModels((d, t) => { if (d < t) ui.loading(d, t); }, th);
        for (const c of (m.cls as ClassId[] | undefined) ?? []) if (isClass(c)) await loadHero(c); // heróis dos dois
        loadModels(() => {}, themeOf(stage + 1));
        if (!this.net) return;
        ui.hideScreen();
        this.clearWorld();
        this.closeShowcase();
        this.setTheme(th);
        this.guestReady = true;
        await this.prepare(this.theme.name);
        this.mode = 'play';
        ui.showHud(true);
        if (this.state) { const p = this.state.player; this.camTarget.set(wx(p.x), heightAt(p.floor, p.x, p.y), wz(p.y)); }
        ui.banner(this.theme.name, `Etapa ${stage + 1}`, 2400);
        break;
      }
      case 'over':
        this.mode = 'dead';
        this.guestReady = false;
        sfx.death();
        ui.fx('dying', 0); ui.fx('rewind', 0); ui.centerMsg('');
        setTimeout(() => {
          ui.showHud(false);
          coopui.partnerHud(null);
          ui.gameOver(m.score as number, m.stage as number, m.floor as number, m.kills as number, m.gems as number, false,
            () => coopui.waitHost('Esperando o outro mago recomeçar'), () => { this.leaveCoop(); this.clearWorld(); this.showMenu(); });
        }, 1200);
        break;
    }
  }

  /** Anfitrião: manda o mundo para o convidado (com os dois magos trocados de lugar). */
  private sendSnap() {
    const s = this.state;
    if (!s || !s.ally || !this.net?.open) return;
    const flip = this.netEv.map(e => ({ ...e, who: (e.who ?? 0) === 0 ? 1 : 0 }));
    this.netEv = [];
    this.net.send({
      t: 'snap', s: { ...s, player: s.ally, ally: s.player }, ev: flip, hm: this.mode === 'choice' || this.mode === 'paused' ? 'play' : this.mode,
      ep: this.epoch, tcd: this.timeCd, tmax: this.timeCooldown(), dy: this.dyingT,
    });
  }

  /** Convidado: recebe o mundo do anfitrião e mantém a própria posição (já prevista aqui). */
  private applySnap(m: Msg) {
    const ns = m.s as GameState;
    const old = this.state;
    const jump = m.ep !== this.seenEpoch || m.hm === 'rewinding' || !old || old.stage !== ns.stage;
    this.seenEpoch = m.ep as number;
    this.hostMode = m.hm as string;
    this.hostDying = m.dy as number;
    this.timeCd = m.tcd as number;
    this.timeCdMax = m.tmax as number;
    const smooth = new Map<number, { x: number; y: number }>();
    if (old && !jump) {
      const me = old.player;
      Object.assign(ns.player, { x: me.x, y: me.y, face: me.face, moving: me.moving, floor: me.floor });
      if (me.cds.passo && !ns.player.cds.passo) ns.player.cds.passo = me.cds.passo;
      // monstros e o outro mago deslizam até a posição nova (sem tranco)
      const prev = new Map(old.monsters.map(o => [o.id, o]));
      for (const mo of ns.monsters) {
        const o = prev.get(mo.id);
        smooth.set(mo.id, { x: mo.x, y: mo.y });
        if (o && Math.hypot(o.x - mo.x, o.y - mo.y) < 2.5) { mo.x = o.x; mo.y = o.y; }
      }
      if (ns.ally && old.ally && ns.ally.floor === old.ally.floor && Math.hypot(ns.ally.x - old.ally.x, ns.ally.y - old.ally.y) < 3) {
        smooth.set(-1, { x: ns.ally.x, y: ns.ally.y });
        ns.ally.x = old.ally.x; ns.ally.y = old.ally.y;
      }
      // projéteis seguem andando em linha reta aqui
      const shots = new Map(old.shots.map(o => [o.id, o]));
      for (const sh of ns.shots) { const o = shots.get(sh.id); if (o && !sh.enemy && sh.school !== 'arcano') { sh.x = o.x; sh.y = o.y; } }
    }
    this.smooth = smooth;
    this.state = ns;
    if (this.guestReady) this.handle(m.ev as GameEvent[]);
  }

  private guestFrame(dt: number) {
    const s = this.state;
    if (!s || !this.net || !this.guestReady) return;
    const playing = this.mode === 'play' && this.hostMode === 'play';
    const input = playing ? this.readInput() : idleInput(this.mode !== 'play');
    this.dodgeReq = false;
    if (input.dodge) this.outDodge = true;
    const p = s.player;
    if (playing) {
      const ev: GameEvent[] = [];
      movePlayer(s, input, dt, ev, true);
      predictDodge(s, input);
      if (input.fire && !p.dead) p.face = Math.atan2(input.aimY - p.y, input.aimX - p.x);
      this.handle(ev);
      if (input.relic.passo) this.outEdges.passo = true;
      if (input.relic.raizes) this.outEdges.raizes = true;
      if (input.relic.estelar) this.outEdges.estelar = true;
      if (input.moves?.some(Boolean)) this.outMoves = input.moves.map((v, k) => v || !!this.outMoves?.[k]);
    }
    // o resto do mundo desliza até o último retrato do anfitrião
    const k = 1 - Math.exp(-dt * 14);
    for (const m of s.monsters) { const t = this.smooth.get(m.id); if (t) { m.x += (t.x - m.x) * k; m.y += (t.y - m.y) * k; } }
    const at = this.smooth.get(-1);
    if (at && s.ally) { s.ally.x += (at.x - s.ally.x) * k; s.ally.y += (at.y - s.ally.y) * k; }
    for (const sh of s.shots) if (!sh.enemy && sh.school !== 'arcano') { sh.x += sh.vx * dt; sh.y += sh.vy * dt; }
    for (const t of s.teles) t.t = Math.max(0.01, t.t - dt);
    s.t += dt;

    this.sendAcc += dt;
    if (this.sendAcc >= 1 / 30) {
      this.sendAcc = 0;
      this.net.send({ t: 'in', ep: this.seenEpoch, i: { ...input, dodge: input.dodge || this.outDodge, moves: this.outMoves ?? input.moves, relic: { ...input.relic, ...this.outEdges }, at: { x: p.x, y: p.y, face: p.face, moving: p.moving }, busy: this.mode !== 'play' } });
      this.outEdges = {}; this.outDodge = false;
      this.outMoves = undefined;
    }

    // todos caíram: qualquer um dos dois pode voltar no tempo
    if (this.hostMode === 'dying') {
      ui.fx('dying', 1);
      ui.centerMsg(`${this.rewindHint()} para voltar no tempo  ${Math.max(0, Math.ceil(this.hostDying))}`, '#ffe9a8');
    } else if (this.hostMode === 'rewinding') {
      ui.fx('dying', 0); ui.fx('rewind', 1); ui.centerMsg('Voltando no tempo…', '#bfe6ff');
    } else if (this.hostMode === 'falling') {
      const left = livesOf(this.state);
      ui.fx('dying', 0); ui.centerMsg(`Vocês caíram\n${left === 1 ? 'Última vida' : `Restam ${left} vidas`}`, '#ffb0bd');
    } else if (this.lastHostMode === 'rewinding' || this.lastHostMode === 'dying' || this.lastHostMode === 'falling') {
      ui.fx('dying', 0); ui.fx('rewind', 0); ui.centerMsg('');
    }
    this.lastHostMode = this.hostMode;
  }
  private lastHostMode = 'play';

  private handle(events: GameEvent[]) {
    const s = this.state;
    if (this.isHost && s.ally) this.netEv.push(...events);
    for (const e of events) {
      const mine = (e.who ?? 0) === 0;
      switch (e.type) {
        case 'cast': {
          spellSfx.cast(e.school, e.tier, e);
          const pa = mine ? this.player : this.allyActor;
          if (pa) {
            let h = mine ? this.hand : this.allyHand;
            if (!h) pa.rig.root.traverse(o => { if (!h && /handslot.?r/i.test(o.name)) h = o; });
            if (mine) this.hand = h; else this.allyHand = h;
            const body = pa.root.position.clone();
            const hand = h ? h.getWorldPosition(new THREE.Vector3()).add(V3(0, 0.6, 0)) : body.clone().add(V3(0, 1.4, 0));
            castFx(this.spellFx, e.school, e.tier, hand, body);
          }
          break;
        }
        case 'spellHit': hitFx(this.spellFx, e.school, this.v(e.x, e.y, e.h), this.v(e.x, e.y, getFloor(s.player.floor).h), e.tier, e.size, e); spellSfx.hit(e.school, e.tier, e.size, e, !!e.small); if (!e.small) this.shake(0.06 + e.tier * 0.03); break;
        case 'chain': chainFx(this.spellFx, e.school, e.pts.map(q => this.v(q.x, q.y, q.h)), e.tier); spellSfx.chain(e.school, e.pts[0]); break;
        case 'explode': explodeFx(this.spellFx, this.v(e.x, e.y, e.h + 1), this.v(e.x, e.y, e.h), e.r, e.tier); sfx2.meteor(e); this.shake(0.15 + e.r * 0.05); break;
        case 'burn': {
          const g = this.v(e.x, e.y, e.h);
          if (e.leaf) { leafCut(this.spellFx, g); break; }
          for (let i = 0; i < 4; i++) this.spellFx.P({ tex: 'flame_03', p: g.clone().add(V3((Math.random() - 0.5) * 0.7, Math.random() * 0.5, (Math.random() - 0.5) * 0.7)), v: V3((Math.random() - 0.5) * 0.8, 1.6 + Math.random(), (Math.random() - 0.5) * 0.8), c: Math.random() < 0.5 ? 0xff7a1e : 0xffc040, s0: 0.45, s1: 0.1, a0: 0.9, a1: 0, life: 0.5 });
          break;
        }
        case 'echo': echoFx(this.spellFx, this.v(e.x, e.y, e.h)); spellSfx.cast('tempo', 0, e); break;
        case 'chestOpen': {
          sfx2.chest(e);
          const bonus = 6 + this.state.stage * 2;
          const opener = mine ? s.player : s.ally;
          if (!this.isGuest && opener) opener.crystals += bonus;
          this.spellFx.burst(this.v(e.x, e.y, e.h + 0.8), 40, 0xffd36b, 'star_04', 5, 0.9, 0.4, 0.05, 3);
          this.spellFx.flash(0xffd36b, 40, this.v(e.x, e.y, e.h + 1.2), 0.6, 10);
          if (mine) this.chestQueue.push({ bonus, t: 0.45 });
          break;
        }
        case 'hit': this.particles.burst(this.v(e.x, e.y, e.h), 10, e.enemy ? [0xff7be0, 0xc23dff] : [0x9be8ff, 0x4fb4ff, 0xffffff], 4, 0.4); sfx.hit(e); break;
        case 'block': this.particles.burst(this.v(e.x, e.y, e.h), 8, 0xffd36b, 5, 0.3); sfx2.block(e); break;
        case 'kill': {
          const big = e.kind === 'boss';
          this.particles.burst(this.v(e.x, e.y, e.h + 1), big ? 120 : 30, big ? [0xffd36b, 0xffffff, 0xff8a3c] : [0xd8d0c0, 0x9be8ff], big ? 9 : 5, big ? 1.4 : 0.7);
          sfx.kill(e.kind, e); this.shake(big ? 0.6 : 0.15);
          if (this.mode === 'play') this.gainMastery(big ? 25 : 1);
          break;
        }
        case 'afflict': {
          if (e.who === 0) dicas.trigger(`efeito:${e.fx === 'gelo' ? 'lento' : e.fx}`);
          const c = AFFLICT_COLOR[e.fx] ?? 0xffffff;
          this.particles.burst(this.v(e.x, e.y, e.h), 16, [c, 0xffffff], 4, 0.5);
          if ((e.fx === 'empurrao' || e.fx === 'encharcado') && e.who === 0) this.shake(0.18);
          if ((e.fx === 'choque' || e.fx === 'gelo') && e.who === 0) this.shake(0.12);
          break;
        }
        case 'drain': {
          // dreno: fio pálido do herói até o inimigo que recuperou vida
          const a0 = this.v(e.x, e.y, e.h), b0 = this.v(e.tx, e.ty, e.h);
          this.spellFx.bolt(a0, b0, AFFLICT_COLOR.dreno, 0.05, 0.3, 0.5);
          for (let i = 0; i < 8; i++) this.spellFx.P({ tex: 'circle_05', p: b0.clone().add(V3((Math.random() - 0.5) * 0.7, Math.random() - 0.5, (Math.random() - 0.5) * 0.7)), v: V3(0, 1.2, 0), c: AFFLICT_COLOR.dreno, s0: 0.18, s1: 0, a0: 0.9, a1: 0, life: 0.6 });
          break;
        }
        case 'enemyHeal': {
          // suporte inimigo cura um aliado: fio verde até ele e brilho verde subindo
          const a0 = this.v(e.x, e.y, e.h + 0.3), b0 = this.v(e.tx, e.ty, e.h);
          this.spellFx.bolt(a0, b0, 0x6aff9a, 0.06, 0.35, 0.6);
          for (let i = 0; i < 10; i++) this.spellFx.P({ tex: 'circle_05', p: b0.clone().add(V3((Math.random() - 0.5) * 0.8, Math.random() * 1.2 - 0.6, (Math.random() - 0.5) * 0.8)), v: V3(0, 1.4, 0), c: 0x6aff9a, s0: 0.2, s1: 0, a0: 0.9, a1: 0, life: 0.7 });
          break;
        }
        case 'bonk': this.particles.burst(this.v(e.x, e.y, e.h - 1), 22, [0xd8c8a8, 0xffffff], 5, 0.5); this.shake(0.1); sfx.hit(e); break;
        case 'fuse': this.spellFx.flash(0xfff06a, 6, this.v(e.x, e.y, e.h), 0.25, 4); break;
        case 'hurt': this.particles.burst(this.v(e.x, e.y, e.h), 14, [0xff4a4a, 0xff9a6a], 4, 0.5); if (mine) { sfx.hurt(); this.hurtFx = 0.9; this.shake(0.25); if (this.pad.active) this.pad.rumble(0.6, 0.4, 160); } break;
        case 'nova': novaBlast(this.spellFx, this.v(e.x, e.y, e.h), Math.max(5, e.r * 2.4), () => this.shake(0.45)); spellSfx.nova(e.school, e); break;
        case 'pickup': this.particles.burst(this.v(e.x, e.y, e.h), 8, [0xfff2a0, 0x5fe0ff], 3, 0.35); sfx.pickup(e); break;
        case 'enemyCast': sfx.enemyCast(e); break;
        case 'stairOpen': sfx.stair(); ui.banner('Escada aberta', '', 1600); dicas.trigger('evento:escada'); break;
        case 'newFloor':
          if (e.boss) { sfx2.boss(); setMood('boss'); ui.banner(this.theme.boss.name, this.theme.boss.title, 3200); this.shake(0.5); dicas.trigger('evento:chefao'); }
          else if (getFloor(e.floor).puzzle) { ui.banner(this.puzzleHint(getFloor(e.floor).puzzle!.kind), '', 2200); dicas.trigger(`puzzle:${getFloor(e.floor).puzzle!.kind}`); }
          break;
        case 'checkpoint': if (mine) dicas.trigger('evento:checkpoint'); if (mine) this.offerUpgrade('Checkpoint!', () => { this.mode = 'play'; }); break;
        case 'puzzleStep': sfx2.plate(); break;
        case 'puzzleFail': { sfx2.fail(); const k = getFloor(s.player.floor).puzzle?.kind; ui.banner(k === 'braseiros' ? 'Os braseiros apagam' : k === 'dupla' ? 'A placa solta' : k === 'bloco' ? 'O bloco volta ao lugar' : 'A sequência se desfaz', '', 1500); break; }
        case 'mimic': this.particles.burst(this.v(e.x, e.y, e.h + 0.8), 30, [0xffd36b, 0x7a4a1c, 0xff5a3c], 7, 0.6); this.shake(0.3); sfx2.fail(); ui.banner('Era um mímico!', '', 1500); dicas.trigger('puzzle:mimico'); break;
        case 'puzzleSolved': sfx2.solved(); ui.banner('As runas respondem', '', 1500); break;
        case 'ambush': if (e.on) { ui.banner('Emboscada', '', 1600); this.shake(0.3); dicas.trigger('horda:emboscada'); } else { sfx2.solved(); ui.banner('Emboscada vencida', '', 1500); } break;
        case 'reinforce': ui.banner('Reforços', '', 1400); dicas.trigger('horda:reforco'); break;
        case 'hazard': {
          if (e.kind === 'star' && e.t < 0) {
            // estrela cadente da Cratera: cai do alto em diagonal até o aviso
            const o = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), new THREE.MeshBasicMaterial({ color: 0xe8e0ff }));
            o.position.copy(this.v(e.x, e.y, e.h + 14));
            this.scene.add(o); this.hazDrops.push({ o, t: 0, T: -e.t, y: e.h });
            break;
          }
          if (e.kind === 'star') { this.particles.burst(this.v(e.x, e.y, e.h + 2), 16, [0xb08cff, 0x8fd8ff], 3, 0.6); break; }
          if (e.kind === 'wave') { this.spellFx.flash(0xb08cff, 18, this.v(e.x, e.y, e.h + 1.5), 0.3, 8); spellSfx.nova('arcano', e); this.shake(0.12); break; }
          if (e.kind === 'shard') { this.particles.burst(this.v(e.x, e.y, e.h + 0.7), 24, [0xe0d8ff, 0x9a7bff, 0x8fd8ff], 5, 0.6); sfx2.plate(); break; }
          if (e.kind === 'rock' || e.kind === 'ice' || e.kind === 'ball') {
            // pedra ou estalactite caindo do alto até o aviso no chão
            const ice = e.kind === 'ice';
            const o = new THREE.Mesh(ice ? new THREE.ConeGeometry(0.45, 1.8, 6) : e.kind === 'ball' ? new THREE.SphereGeometry(0.5, 10, 8) : new THREE.IcosahedronGeometry(0.7, 0),
              new THREE.MeshStandardMaterial({ color: ice ? 0xbfe8ff : e.kind === 'ball' ? 0x1a1c22 : 0x6b5a4c, emissive: ice ? 0x3a6a9a : 0x000000, roughness: ice ? 0.2 : 0.9, flatShading: true }));
            if (ice) o.rotation.x = Math.PI;
            o.position.copy(this.v(e.x, e.y, e.h + 14));
            this.scene.add(o); this.hazDrops.push({ o, t: 0, T: e.t, y: e.h });
          } else if (e.kind === 'cart') { this.particles.burst(this.v(e.x, e.y, e.h + 0.6), 14, [0xffc860, 0xffffff], 5, 0.4); this.shake(0.15); }
          else if (e.kind === 'pend') { this.particles.burst(this.v(e.x, e.y, e.h + 0.9), 12, [0xd8dde6, 0xffffff], 5, 0.35); this.shake(0.15); }
          else if (e.kind === 'sarc') { this.particles.burst(this.v(e.x, e.y, e.h + 0.8), 22, [0x8a8f98, 0xcfc4a8], 4, 0.6); this.shake(0.12); }
          else if (e.kind === 'bell') { this.particles.burst(this.v(e.x, e.y, e.h + 1.8), 30, [0xffd27a, 0xbfe8ff], 8, 0.7); this.shake(0.25); sfx2.solved(); ui.banner('O sino chama os mortos', '', 1600); }
          else if (e.kind === 'root') this.particles.burst(this.v(e.x, e.y, e.h + 0.3), 18, [0x3fbf6a, 0x5a3a1c], 4, 0.5);
          else if (e.kind === 'beam') { this.particles.burst(this.v(e.x, e.y, e.h + 0.9), 14, [0xff5ad0, 0xffffff], 5, 0.4); this.shake(0.1); }
          else if (e.kind === 'rune') this.particles.burst(this.v(e.x, e.y, e.h + 0.4), 20, e.t > 0 ? [0xffd27a, 0xffffff] : [0x9a5cff, 0x4a2a9a], 5, 0.6);
          else if (e.kind === 'portal') { this.particles.burst(this.v(e.x, e.y, e.h + 0.9), 26, [0x7de8ff, 0xffffff], 6, 0.6); if (e.t === 1) { this.epoch++; sfx2.plate(); } }
          else if (e.kind === 'flicker') ui.banner('As luzes piscam', '', 1200);
          else if (e.kind === 'bloom') this.particles.burst(this.v(e.x, e.y, e.h + 0.8), 26, [0x7dffa0, 0xdff6ff], 4, 0.8);
          break;
        }
        case 'targetBroken': this.particles.burst(this.v(e.x, e.y, e.h), 30, [0x9ff6ff, 0xffffff], 6, 0.6); sfx2.plate(); break;
        case 'move': {
          const p = mine ? s.player : s.ally;
          if (!p) break;
          if (!this.demoMove(p, mine, e)) moveStartFx(this.moveCtx(mine), e.mtype, e.dur, this.moveSides(p));
          moveSfx.start(e.mtype, p.school, e);
          break;
        }
        case 'melee': {
          const p = mine ? s.player : s.ally, hero = mine ? this.hero : this.allyHero;
          if (!p || !hero) break;
          this.meleeFx.hit(e, hero, p.school, this.v(e.x, e.y, e.h), this.v(e.tx, e.ty, e.th));
          if (e.n > 0) moveSfx.hit(e.fin || e.hk === 'kick' || e.hk === 'fissure' ? 'slam' : 'slash', p.school, { x: e.tx, y: e.ty });
          break;
        }
        case 'wquake': this.meleeFx.quake(this.v(e.x, e.y, e.h), e.r, e.school); moveSfx.hit('slam', e.school, e); break;
        case 'wdrop': { const p = mine ? s.player : s.ally; if (p) this.meleeFx.drop(this.v(e.x, e.y, e.h), e.face, p.school, 'cw_sword_1handed'); sfx2.block(e); break; }
        case 'wpickup': { const p = mine ? s.player : s.ally; if (p) this.meleeFx.pickup(this.v(e.x, e.y, e.h), p.school); break; }
        case 'moveHit': {
          const p = mine ? s.player : s.ally;
          if (!p) break;
          const g = this.v(e.tx, e.ty, e.th), from = this.v(e.x, e.y, e.h);
          if (this.demoFx.handles(e.kind ?? e.mtype)) { moveSfx.hit(e.mtype, p.school, { x: e.tx, y: e.ty }); break; } // a demo já desenhou
          if (e.kind) {
            const k = p.school, pts = (e.pts ?? []).map(q => this.v(q.x, q.y, e.th)), hero = mine ? this.hero : this.allyHero;
            const own = kindHitFx({ fx: this.spellFx, school: k, hand: () => hero?.hand() ?? from.clone().setY(from.y + 1.2), pane: glassPane, shake: x => this.shake(x) }, e.kind, from, g, e.r, pts);
            if (!own) moveHitFx(this.moveCtx(mine), e.mtype, from, g, e.r * 2, e.face, this.moveSides(p));
            moveSfx.hit(e.mtype, k, { x: e.tx, y: e.ty });
            break;
          }
          moveHitFx(this.moveCtx(mine), e.mtype, from, g, e.r * 2, e.face, this.moveSides(p));
          moveSfx.hit(e.mtype, p.school, { x: e.tx, y: e.ty });
          break;
        }
        case 'form': {
          // transformação: fumaça da escola e um estouro de brasas no herói
          const g = this.v(e.x, e.y, heightAt(s.player.floor, e.x, e.y));
          smokeBig(this.spellFx, g, 6, 1, 2); vEmbers(this.spellFx, g.clone().add(new THREE.Vector3(0, 0.8, 0)), 10, 0.6, 1.4); this.shake(0.12);
          break;
        }
        case 'heal': {
          const ctx = this.moveCtx(mine);
          healFx(ctx, e.amount, e.fromX !== undefined ? this.v(e.fromX, e.fromY!, e.h) : undefined);
          sfx2.heal(e);
          break;
        }
        case 'potion': {
          // poção da Bruxa caindo da vassoura (o estouro vem com o 'impact' da área)
          this.broomFx.potion(e.school, this.v(e.fx, e.fy, e.fh), this.v(e.tx, e.ty, e.th + 0.2), e.dur);
          break;
        }
        case 'impact': {
          if (this.byDemo(e.mv)) { if (e.kind === 'playerRune' && !e.quiet) spellSfx.hit(e.school ?? s.player.school, 1, e.r, e); break; }
          if (e.kind === 'playerRune' && (e.jail || e.drop)) {
            const sc = e.school ?? s.player.school, g = this.v(e.x, e.y, e.h);
            if (e.jail) prisonFx(this.spellFx, sc, g);
            else if (!e.quiet) { hitFx(this.spellFx, sc, g.clone().add(new THREE.Vector3(0, 0.5, 0)), g, 2, 1.2, { r: e.r }); spellSfx.hit(sc, 1, e.r, e); }
            break;
          }
          if (e.kind === 'playerRune') { runeImpactFx(this.spellFx, e.school ?? s.player.school, this.v(e.x, e.y, e.h), e.r * 2, !!e.arrow, !!e.quiet, !!e.bomb); if (e.bomb) { sfx2.meteor(e); this.shake(0.15); } else if (!e.quiet) { if (e.arrow) sfx.hit(e); else spellSfx.hit(e.school ?? s.player.school, 1, e.r, e); } break; }
          if (e.kind === 'turretShot') { this.spellFx.flash(SCHOOLS[e.school ?? 'raio'].color, 6, this.v(e.x, e.y, e.h + 1), 0.12, 4); spellSfx.cast(e.school ?? 'raio', 0, e); break; }
          if (e.kind === 'roots' || e.kind === 'playerRoots') {
            this.roots.erupt(this.v(e.x, e.y, e.h), e.r, e.kind === 'roots');
            sfx2.roots(e); if (e.kind === 'roots') this.shake(0.12);
            break;
          }
          if (e.kind === 'frost') { this.frost.strike(this.v(e.x, e.y, e.h), e.r); spellSfx.hit('gelo', 1, e.r, e); this.shake(0.1); break; }
          if (e.kind === 'blast' && e.quiet) break;
          if (e.kind === 'nova') { novaBlast(this.spellFx, this.v(e.x, e.y, e.h), Math.max(5, e.r * 2.2), () => this.shake(e.r > 6 ? 0.6 : 0.3)); spellSfx.nova('arcano', e); break; }
          if (e.kind === 'blast') { this.spellFx.flash(0xffd040, 30, this.v(e.x, e.y, e.h + 1), 0.3, 8); smokeBig(this.spellFx, this.v(e.x, e.y, e.h), 5, 1, 1.6); this.shake(0.3); }
          if (e.kind === 'leap') this.shake(0.12);
          const color = e.kind === 'frost' ? 0x9fdcff : e.kind === 'slam' ? 0xffd36b : e.kind === 'blast' ? 0xffc040 : e.kind === 'leap' ? 0xff8a3a : 0xff6a2a;
          this.rings.spawn(this.v(e.x, e.y, e.h), color, 0.2, e.r, 0.35, 0.5);
          this.particles.burst(this.v(e.x, e.y, e.h + 0.2), e.kind === 'slam' ? 25 : 40, e.kind === 'frost' ? [0x9fdcff, 0xffffff] : [color, 0xffe0a0], 6, 0.6, -6, 2);
          if (e.kind === 'storm') { const g = this.v(e.x, e.y, e.h); this.spellFx.bolt(g.clone().add(V3(-2, 14, -2)), g, 0xbfe6ff, 0.12, 0.3, 0.8); this.spellFx.flash(0xbfe6ff, 40, g.clone().add(V3(0, 1, 0)), 0.3, 10); spellSfx.nova('raio', e); }
          else if (e.kind === 'meteor' || e.kind === 'playerMeteor' || e.kind === 'ember') { sfx2.meteor(e); this.shake(e.kind === 'ember' ? 0.08 : 0.25); } else if (e.kind === 'slam') moveSfx.hit('slam', 'arcano', e); else sfx.hit(e);
          break;
        }
        case 'ghost': {
          const g = this.v(e.x, e.y, e.h);
          for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.28; this.spellFx.P({ tex: 'smoke_04', norm: true, p: g.clone().add(V3(Math.cos(a) * 0.5, 0.3 + Math.random() * 1.6, Math.sin(a) * 0.5)), v: V3(Math.cos(a) * (e.on ? 1.6 : -0.4), 0.8, Math.sin(a) * (e.on ? 1.6 : -0.4)), c: 0xb8f4e8, s0: 0.5, s1: 1.4, a0: 0.55, a1: 0, life: 0.9 }); }
          this.spellFx.D({ tex: 'circle_05', p: g, c: 0x8fe8d8, s0: e.on ? 0.5 : 3, s1: e.on ? 3.4 : 0.5, a0: 0.9, a1: 0, life: 0.6 });
          this.spellFx.flash(0x8fe8d8, 12, g.clone().add(V3(0, 1.2, 0)), 0.4, 8);
          sfx2.ghost(e);
          if (e.enemy && e.on) ui.banner(`${this.bossShort} some no véu`, '', 1800);
          break;
        }
        case 'anchor': {
          const g = this.v(e.x, e.y, e.h), up = V3(0, 1.1, 0);
          for (const q of e.pts) {
            const at = this.v(q.x, q.y, q.h);
            if (!e.enemy && q.id !== undefined && this.chains.length < 12) {
              const c = new Chain(); c.set(g.clone().add(up), at.clone().add(up), 0.05); this.scene.add(c.root);
              this.chains.push({ c, t: 0, id: q.id });
            }
            if (!e.enemy) splash(this.spellFx, at, 0.7);
          }
          if (!e.enemy) {
            this.spellFx.D({ tex: 'circle_05', p: g, c: 0x58c8e8, s0: e.r * 2, s1: 1.2, a0: 0.15, a1: 0.9, life: 0.35 });
            this.spellFx.D({ tex: 'twirl_02', p: g, c: 0x8fe0f0, s0: e.r * 1.4, s1: 1, a0: 0.7, a1: 0, life: 0.45, vr: 9 });
            splash(this.spellFx, g, 1.3);
          } else ui.banner(`${this.bossShort} lança a âncora`, '', 1900);
          this.spellFx.flash(0x58c8e8, 14, g.clone().add(up), 0.35, 9);
          sfx2.anchor(e); this.shake(0.15);
          break;
        }
        case 'gear': {
          const g = this.v(e.x, e.y, e.h);
          this.spellFx.D({ tex: 'circle_05', p: g, c: 0xffb450, s0: 0.6, s1: e.enemy ? 7 : 4.8, a0: 0.9, a1: 0, life: 0.5 });
          this.spellFx.burst(g.clone().add(V3(0, 1, 0)), 26, 0xffc060, 'spark_05', 6, 0.5);
          this.spellFx.flash(0xffb450, 14, g.clone().add(V3(0, 1.2, 0)), 0.35, 9);
          sfx2.gear(e);
          if (e.enemy) ui.banner(`${this.bossShort} começa a girar`, '', 1800);
          break;
        }
        case 'blink':
          this.particles.burst(this.v(e.fx, e.fy, e.h + 1), 25, e.enemy ? [0x8dff9a, 0x2a6a3a] : [0x8dff9a, 0xffffff], 4, 0.5, 0);
          this.particles.burst(this.v(e.tx, e.ty, e.h + 1), 25, [0x8dff9a, 0xffffff], 4, 0.5, 0);
          sfx2.blink({ x: e.fx, y: e.fy });
          break;
        case 'shield': if (e.on) sfx2.block(); break;
        case 'relic': this.demoRelic(e, mine); break;
        case 'freeze': sfx2.freeze(); this.shake(0.15); break; // a pedra de gelo é da demo (evento 'relic')
        case 'bossRewind': ui.banner(`${this.bossShort} volta no tempo`, '', 2200); sfx.rewind(); break;
        case 'bossDefeated': ui.banner(`${this.bossShort} foi derrotado`, '', 2600); break;
        case 'relicGet': this.onRelic(e.id, e); return;
        case 'revive': ui.banner(mine ? 'De pé de novo!' : 'Parceiro de pé!', '', 1600); sfx2.upgrade(); break;
        case 'death':
          if (s.ally && (!s.player.dead || !s.ally.dead)) {
            // em dupla: quem cai espera o parceiro reerguer
            if (mine) sfx.death(); else ui.banner('Seu parceiro caiu', 'Fique ao lado para reerguer', 3000);
            break;
          }
          if (this.isGuest) break; // quem decide o fim é o anfitrião
          if (this.timeCd <= 0 && this.history.length > 4) {
            this.mode = 'dying'; this.dyingT = RELIC_TIME.lastChanceWindow; ui.fx('dying', 1);
          } else this.fall();
          return;
      }
    }
  }

  /** Nome curto do chefão para os avisos ("Demônio da Forja" vira "Demônio"). */
  private get bossShort() { return this.theme.boss.name.split(',')[0]; }

  private puzzleHint(kind: string) {
    return kind === 'plates' ? 'Pise em todas as placas para liberar a escada'
      : kind === 'timed' ? 'Ative todas as placas antes do tempo acabar'
        : kind === 'sequence' ? 'Pise nas runas na ordem em que elas acendem'
          : kind === 'alavanca' ? 'Ache a alavanca: ela abre a grade do baú'
            : kind === 'braseiros' ? 'Acenda todos os braseiros antes que o primeiro apague'
              : kind === 'bloco' ? 'Empurre o bloco até a placa'
                : kind === 'dupla' ? 'Duas placas longe uma da outra: aperte as duas a tempo'
                  : kind === 'parede' ? 'Leve o barril até o entulho para explodir'
                    : 'Destrua os cristais com sua magia';
  }

  private shakeT = 0;
  private shakeA = 0;
  // movimento reduzido (opção do sistema): a tela treme bem menos
  private calm = matchMedia('(prefers-reduced-motion: reduce)');
  private shake(a: number) { if (this.calm.matches) a *= 0.25; this.shakeA = Math.max(this.shakeA, a); this.shakeT = 0.25; }

  /** Lacaios, lobos, drone, morteiro, minas e isca invocados pelos golpes de classe. */
  private summonView(z: Zone, g: THREE.Vector3, dt: number) {
    const col = SCHOOLS[(z.school ?? 'arcano') as SchoolId].color;
    let sv = this.summonViews.get(z.id);
    if (!sv) {
      let obj: THREE.Object3D; let actor: Actor | undefined;
      if (z.kind === 'minion') {
        const wolf = z.look === 'wolf';
        actor = new Actor(wolf ? 'ky048_Werewolf_Wolf' : 'skel_minion', { scale: wolf ? 0.7 : 0.8, tint: wolf ? 0x8a8a96 : 0xc8d8c0, emissive: col, weapons: wolf ? [] : [['w_blade', 'r']] });
        actor.play('Spawn_Ground_Skeletons', { once: true, speed: 1.5 });
        this.warmIn(actor.root);
        obj = actor.root;
      } else if (z.kind === 'drone') {
        obj = new THREE.Group();
        const body = propClone('cw_turret_base', 0xffffff, col); body.scale.setScalar(0.75); obj.add(body);
        const rotor = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.04, 6, 24), new THREE.MeshStandardMaterial({ color: 0x3a3a44, emissive: col, emissiveIntensity: 0.6, metalness: 0.7, roughness: 0.3 }));
        rotor.rotation.x = Math.PI / 2; rotor.position.y = 0.55; rotor.name = 'rotor'; obj.add(rotor);
      } else if (z.kind === 'mortar') {
        obj = propClone('cw_turret_base', 0x8a7a66, col); obj.scale.setScalar(2.1);
      } else if (z.kind === 'mine') {
        obj = new THREE.Group();
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.12, 14), new THREE.MeshStandardMaterial({ color: 0x3b3b40, metalness: 0.8, roughness: 0.35 }));
        base.position.y = 0.06; obj.add(base);
        const led = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), new THREE.MeshBasicMaterial({ color: col }));
        led.position.y = 0.15; led.name = 'led'; obj.add(led);
      } else {
        obj = new THREE.Group();
        const pane = glassPane(col, 0.9, 1.8); pane.position.y = 0.95; pane.name = 'pane'; obj.add(pane);
        const hero = this.hero?.actor.rig.root;
        if (hero) {
          const ghost = SkeletonUtils.clone(hero);
          ghost.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) m.material = new THREE.MeshPhysicalMaterial({ color: 0xdff4ff, emissive: col, emissiveIntensity: 0.35, transparent: true, opacity: 0.4, roughness: 0.05, clearcoat: 1, depthWrite: false }); });
          ghost.position.set(0, 0, 0); ghost.rotation.set(0, 0, 0); obj.add(ghost); pane.visible = false;
        }
      }
      this.scene.add(obj);
      sv = { obj, actor, px: z.x, py: z.y, col, hits: 0 };
      this.summonViews.set(z.id, sv);
      this.spellFx.flash(col, 3, g.clone().add(V3(0, 0.5, 0)), 0.2, 2);
    }
    const o = sv.obj;
    const ry = (a: number) => Math.atan2(Math.cos(a), Math.sin(a));
    const life = Math.min(1, (z.total - z.t) * 5) * Math.min(1, z.t * 3);
    o.position.copy(g);
    if (z.kind === 'minion' && sv.actor) {
      const moved = Math.hypot(z.x - sv.px, z.y - sv.py);
      if (dt > 0) {
        if (z.face !== undefined) o.rotation.y = lerpAngle(o.rotation.y, ry(z.face), Math.min(1, dt * 12));
        const busy = sv.actor.isPlaying('Spawn_Ground_Skeletons') || sv.actor.isPlaying('1H_Melee_Attack_Chop');
        if ((z.hit ?? 0) > sv.hits) { sv.hits = z.hit!; sv.actor.play('1H_Melee_Attack_Chop', { once: true, restart: true, speed: 1.6 }); }
        else if (!busy) sv.actor.play(moved / dt > 0.5 ? 'Running_A' : 'Idle', { speed: moved / dt > 0.5 ? 1.4 : 1 });
        sv.actor.update(dt);
      }
      o.scale.setScalar(Math.max(0.01, life));
    } else if (z.kind === 'drone') {
      o.position.y += 1.5 + Math.sin(performance.now() / 260 + z.id) * 0.15;
      const r = o.getObjectByName('rotor'); if (r) r.rotation.z += dt * 18;
      if (z.face !== undefined) o.rotation.y = lerpAngle(o.rotation.y, ry(z.face), Math.min(1, dt * 8));
      o.scale.setScalar(Math.max(0.01, life));
      if (dt > 0 && Math.random() < 0.3) this.spellFx.P({ tex: 'spark_05', p: o.position.clone().add(V3(0, -0.2, 0)), v: V3(0, -0.6, 0), c: col, s0: 0.18, s1: 0, life: 0.35 });
    } else if (z.kind === 'mortar') {
      o.position.y += 0.6;
      if (z.face !== undefined) { const gun = o.getObjectByName('turret_gun'); if (gun) gun.rotation.y = ry(z.face); }
      o.scale.setScalar(2.1 * Math.max(0.01, life));
      if (dt > 0 && Math.random() < 0.15) this.spellFx.P({ tex: 'smoke_04', p: o.position.clone().add(V3(0, 0.9, 0)), v: V3(0, 0.8, 0), c: 0x55504a, norm: true, s0: 0.3, s1: 0.9, a0: 0.5, a1: 0, life: 0.8 });
    } else if (z.kind === 'mine') {
      const led = o.getObjectByName('led') as THREE.Mesh | undefined;
      if (led) led.visible = Math.floor(performance.now() / 300 + z.id) % 2 === 0;
      o.scale.setScalar(Math.max(0.01, Math.min(1, (z.total - z.t) * 5)));
    } else {
      if (z.face !== undefined) o.rotation.y = ry(z.face);
      o.position.y += Math.sin(performance.now() / 300) * 0.05;
      o.scale.setScalar(Math.max(0.01, life));
      if (dt > 0 && Math.random() < 0.25) this.spellFx.P({ tex: 'star_06', p: o.position.clone().add(V3(Math.random() * 0.8 - 0.4, 0.3 + Math.random() * 1.5, Math.random() * 0.8 - 0.4)), c: col, s0: 0.2, s1: 0, life: 0.4 });
    }
    sv.px = z.x; sv.py = z.y;
  }

  private v(x: number, y: number, h: number) { return new THREE.Vector3(wx(x), h, wz(y)); }

  // ---------------- desenho: sincroniza o 3D com o estado ----------------
  private frustum = new THREE.Frustum();
  private animSphere = new THREE.Sphere(new THREE.Vector3(), 2.2);
  private animFrame = 0;
  /**
   * Animação dos monstros sem gastar à toa: fora da tela o esqueleto fica parado (o tempo fica guardado,
   * até meio segundo) e longe do herói anda a cada 2 quadros com o tempo dos dois. Medido em 17/12:
   * os animadores eram ~21% da CPU do jogo no celular.
   */
  private animStep(a: Actor, m: Monster, mdt: number, ph: THREE.Vector3) {
    const u = a.root.userData;
    u.adt = Math.min(0.5, (u.adt ?? 0) + mdt);
    this.animSphere.center.copy(a.root.position).setY(a.root.position.y + 1);
    this.animSphere.radius = 2.2 * Math.max(1, m.scale);
    if (!m.boss && !this.frustum.intersectsSphere(this.animSphere)) return;
    const far = !m.boss && m.deadT <= 0 && m.atkT <= 0 && a.root.position.distanceToSquared(ph) > 196;
    if (far && (this.animFrame + m.id) % 2) return;
    a.update(u.adt); u.adt = 0;
  }

  private sync(dt: number) {
    const s = this.state;
    const p = s.player;
    const t = s.t;

    // andares visíveis (os dois magos, no co-op)
    const lo = Math.min(p.floor, s.ally?.floor ?? p.floor), hi = Math.max(p.floor, s.ally?.floor ?? p.floor);
    for (let i = Math.max(0, lo - 1); i <= (s.training ? 0 : Math.min(hi + 1, levelsInStage(s.stage))); i++) {
      if (!this.floors.has(i)) {
        const v = buildFloor(getFloor(i), this.theme);
        this.scene.add(v.group);
        this.floors.set(i, v);
      }
    }
    for (const [i, v] of this.floors) if (i < lo - 2) { disposeFloor(v); this.floors.delete(i); }

    // peças altas na frente do mago ficam translúcidas
    {
      const pp = new THREE.Vector3(wx(p.x), heightAt(p.floor, p.x, p.y) + 1.1, wz(p.y));
      for (const v of this.floors.values()) for (const o of v.occluders) {
        if (Math.abs(o.x - pp.x) > 16 || Math.abs(o.z - pp.z) > 16) { if (o.fade > 0) setFade(o, 0); continue; }
        const want = hides(o, pp) ? 1 : 0;
        if (want !== o.fade) setFade(o, want ? Math.min(1, o.fade + dt * 6) : Math.max(0, o.fade - dt * 4));
      }
    }
    const lightSpots: THREE.Vector3[] = [];
    for (const [i, v] of this.floors) {
      const f = getFloor(i);
      if (v.stair) {
        const open = i < s.openStairs;
        v.stair.visible = open || v.stair.position.y > -3.9;
        const target = open ? 0 : -4;
        v.stair.position.y += (target - v.stair.position.y) * Math.min(1, dt * 5);
      }
      for (const sp of v.spikes) {
        const up = ((t + sp.phase) % 3) < 1.1;
        const warn = ((t + sp.phase) % 3) > 2.6;
        const ty = f.h + (up ? -0.05 : warn ? -0.75 : -1.1);
        sp.obj.position.y += (ty - sp.obj.position.y) * Math.min(1, dt * 18);
      }
      const pz = s.puzzles[i];
      if (f.puzzle && pz) {
        v.plates.forEach((pl, k) => {
          const mat = pl.material as THREE.MeshStandardMaterial;
          let on = pz.active[k] ? 1 : 0;
          if (pz.kind === 'sequence' && pz.showT > 0) {
            const n = f.puzzle!.cells.length;
            const step = Math.floor((1 + n * 0.8 - pz.showT) / 0.8);
            on = step === k ? 1 : 0;
          }
          mat.emissiveIntensity = 0.2 + on * 2.2 + (pz.solved ? 0.6 : 0) + Math.sin(t * 4 + k) * 0.08;
          const sprite = pl.children[0] as THREE.Sprite | undefined;
          if (sprite) sprite.visible = pz.showT > 0 ? on === 1 : pz.active[k];
        });
        v.targets.forEach((tg, k) => {
          tg.visible = !pz.active[k];
          tg.children[0].rotation.y = t * 1.5 + k;
          tg.children[0].position.y = Math.sin(t * 2 + k) * 0.12;
        });
      }
      if (Math.abs(i - p.floor) <= 1) lightSpots.push(...v.lights);
    }

    // mago (o Licantropo troca de modelo ao virar lobo)
    if (this.hero && !!p.wolf !== this.hero.form) { this.hero.dispose(); this.hero = null; this.player = null; }
    if (!this.player) {
      this.hero = new Hero(p.cls ?? 'mago', p.school, !!p.wolf);
      this.hero.fx = this.spellFx;
      this.player = this.hero.actor;
      this.scene.add(this.player.root);
      this.playerCastId = p.castId;
    }
    const ph = heightAt(p.floor, p.x, p.y);
    const pa = this.player;
    pa.root.position.set(wx(p.x), ph, wz(p.y));
    const targetRot = Math.atan2(Math.cos(p.face), Math.sin(p.face));
    pa.root.rotation.y = lerpAngle(pa.root.rotation.y, targetRot, Math.min(1, dt * 18));
    const moveClip = this.heroClip(p);
    if (this.broomFx.ride(p, pa, ph, dt)) { /* no ar, na vassoura */ }
    else if (p.dead) pa.play('Death_A', { once: true });
    else if (moveClip) pa.play(moveClip.name, { once: true, speed: moveClip.speed, restart: moveClip.restart, fade: 0.08 });
    else if (p.dashT > 0) pa.play('Dodge_Forward', { once: true, speed: 1.6 });
    else if (this.actClip && !p.moving && pa.currentName === this.actClip && pa.current?.isRunning()) { /* termina o golpe */ }
    else if (p.castT > 0 && (!p.moving || isMelee(p.cls))) pa.play(basicClip(p), { once: true, speed: basicSpeed(p), restart: p.castId !== this.playerCastId, fade: 0.08 });
    else if (p.moving) pa.play('Running_A', { speed: 1.35 * p.stats.speedMul * (p.slowT > 0 ? 0.55 : 1) });
    else pa.play('Idle');
    if ((p.reflectT ?? 0) > 0 && dt > 0 && this.domeT <= 0) {
      // Espelho que rebate: placas de vidro girando em volta do herói
      if (!this.reflectView) {
        this.reflectView = new THREE.Group();
        for (let i = 0; i < 5; i++) { const g = glassPane(SCHOOLS[p.school].color, 0.55, 0.95); const a = i / 5 * Math.PI * 2; g.position.set(Math.cos(a) * 1.05, 0.95, Math.sin(a) * 1.05); g.lookAt(0, 0.95, 0); this.reflectView.add(g); }
        this.scene.add(this.reflectView);
      }
      this.reflectView.visible = true;
      this.reflectView.position.copy(pa.root.position);
      this.reflectView.rotation.y += dt * 2.4;
      this.reflectView.scale.setScalar(Math.min(1, p.reflectT! * 4));
    } else if (this.reflectView) { this.reflectView.removeFromParent(); this.reflectView = null; }
    this.playerCastId = p.castId;
    // Estrela Sombria: some na fumaça e só aparece no instante de cada corte (mesmo ritmo do efeito da demo)
    const sh = p.shade;
    let shadeHide = false;
    if (sh) {
      const k = sh.t, n = sh.pts.length, i = Math.floor((k - 0.75) / 0.5);
      shadeHide = k >= 0.36 && k < 0.75 + n * 0.5 + 0.14 && !(k >= 0.75 && i < n && k - (0.75 + i * 0.5) < 0.38);
    }
    if (sh || this.wasShade) pa.root.visible = true; // quem esconde é o shadeHide, não o procurador da demo
    this.wasShade = !!sh;
    pa.rig.root.visible = !shadeHide && !(p.invT > 0 && !p.dead && Math.floor(t * 20) % 2 === 0 && p.hurtT > 0);
    heroTime.value += dt;
    if (this.hero) { this.hero.idle = !p.moving; this.hero.hideWeapon('r', !!p.wDrop || (p.wOut ?? 0) > 0); this.hero.update(dt); } else pa.update(dt);
    if ((p.chi ?? 0) > 0 && dt > 0) {
      // orbes de chi girando em volta do Monge
      for (let k = 0; k < p.chi!; k++) {
        const a = t * 2.4 + (k / p.chi!) * Math.PI * 2;
        this.spellFx.P({ tex: 'ember', p: V3(wx(p.x) + Math.cos(a) * 0.75, ph + 1.1 + Math.sin(t * 3 + k) * 0.12, wz(p.y) + Math.sin(a) * 0.75), c: 0xffd27a, s0: 0.32, s1: 0.28, a0: 1, a1: 0.6, life: 0.05 }, true);
      }
    }
    const ghost = (p.ghostT ?? 0) > 0;
    this.setGhost(pa.rig.root, ghost);
    this.veil?.update(dt, ghost && !p.dead, pa.root.position, pa.root.rotation.y); // casca e rastro do Véu (demo)
    this.domeT = Math.max(0, this.domeT - dt);
    this.shield.visible = p.shieldT > 0 && this.domeT <= 0;
    if (this.shield.visible) {
      this.shield.position.set(wx(p.x), ph + 1.3, wz(p.y));
      this.shield.scale.setScalar(1 + Math.sin(t * 10) * 0.03);
    }
    // correntes da Âncora: saem da mão, fisgam e ficam esticadas enquanto o inimigo é arrastado
    for (const ch of this.chains) {
      ch.t += dt;
      const m = s.monsters.find(x => x.id === ch.id);
      if (!m || ch.t > 0.75) { ch.c.dispose(); ch.t = 99; continue; }
      const from = V3(wx(p.x), ph + 1.15, wz(p.y)), to = V3(wx(m.x), heightAt(m.floor, m.x, m.y) + 0.9 * m.scale, wz(m.y));
      ch.c.set(from, to, ch.t / 0.12, 0.2);
    }
    if (this.chains.length) this.chains = this.chains.filter(ch => ch.t < 99);
    const gearT = p.gearT ?? 0;
    this.gears.visible = gearT > 0 && !p.dead;
    if (this.gears.visible) {
      this.gears.position.set(wx(p.x), ph + 1.05, wz(p.y));
      this.gears.rotation.y = t * 5.5;
      this.gears.scale.setScalar(Math.min(1, gearT * 3, (5 - gearT) * 4 + 0.2));
      for (const c of this.gears.children) {
        c.rotation.y = -t * 14;
        if (dt > 0 && Math.random() < 0.35) this.spellFx.P({ tex: 'spark_05', p: c.getWorldPosition(V3()), v: V3((Math.random() - 0.5) * 3, 1 + Math.random() * 2, (Math.random() - 0.5) * 3), c: 0xffc060, s0: 0.3, s1: 0, life: 0.3 });
      }
    }
    for (const h of [p, s.ally]) {
      if (!h || h.dead || dt <= 0) continue;
      const hh = h === p ? ph : heightAt(h.floor, h.x, h.y);
      if (h.slowT > 0 && Math.random() < 0.3) this.particles.trail(new THREE.Vector3(wx(h.x), hh + Math.random() * 2, wz(h.y)), 0x9fdcff);
      // veneno (bolhas amarelo-ácido subindo) e queimadura (labaredas no corpo)
      if ((h.poisonT ?? 0) > 0 && Math.random() < 0.35) this.spellFx.P({ tex: 'circle_05', p: V3(wx(h.x) + (Math.random() - 0.5) * 0.6, hh + 0.3 + Math.random() * 1.2, wz(h.y) + (Math.random() - 0.5) * 0.6), v: V3(0, 0.9, 0), c: AFFLICT_COLOR.veneno, s0: 0.16, s1: 0.05, life: 0.6 });
      if ((h.burnT ?? 0) > 0 && Math.random() < 0.45) this.spellFx.P({ tex: 'flame_03', p: V3(wx(h.x) + (Math.random() - 0.5) * 0.5, hh + 0.2 + Math.random() * 1.3, wz(h.y) + (Math.random() - 0.5) * 0.5), v: V3(0, 1.6, 0), c: Math.random() < 0.5 ? 0xff7a1e : 0xffc040, s0: 0.35, s1: 0.08, life: 0.45 });
      const px = () => V3(wx(h.x) + (Math.random() - 0.5) * 0.7, hh + 0.3 + Math.random() * 1.5, wz(h.y) + (Math.random() - 0.5) * 0.7);
      if ((h.darkT ?? 0) > 0 && Math.random() < 0.4) this.spellFx.P({ tex: 'smoke_04', norm: true, p: px(), v: V3(0, 0.5, 0), c: AFFLICT_COLOR.escuro, s0: 0.3, s1: 0.7, a0: 0.55, a1: 0, life: 0.6 });
      if ((h.markT ?? 0) > 0 && Math.random() < 0.3) this.spellFx.P({ tex: 'star_06', p: V3(wx(h.x) + Math.cos(t * 5) * 0.5, hh + 2.6, wz(h.y) + Math.sin(t * 5) * 0.5), c: AFFLICT_COLOR.marca, s0: 0.28, s1: 0.05, life: 0.4 });
      if ((h.lagT ?? 0) > 0 && Math.random() < 0.3) this.spellFx.P({ tex: 'circle_05', p: px(), v: V3(0, -0.5, 0), c: AFFLICT_COLOR.atraso, s0: 0.14, s1: 0.04, life: 0.7 });
      if ((h.stunT ?? 0) > 0 && Math.random() < 0.7) this.spellFx.P({ tex: (h.iceT ?? 0) > 0 ? 'star_06' : 'spark_05', p: px(), v: V3((Math.random() - 0.5) * 2, 0.6, (Math.random() - 0.5) * 2), c: (h.iceT ?? 0) > 0 ? AFFLICT_COLOR.gelo : (h.holdT ?? 0) > 0 ? AFFLICT_COLOR.raiz : AFFLICT_COLOR.choque, s0: 0.3, s1: 0.04, life: 0.3 });
      if ((h.pushT ?? 0) > 0 && Math.random() < 0.8) this.spellFx.P({ tex: 'smoke_04', norm: true, p: V3(wx(h.x), hh + 0.15, wz(h.y)), v: V3((Math.random() - 0.5), 0.4, (Math.random() - 0.5)), c: AFFLICT_COLOR.empurrao, s0: 0.35, s1: 0.9, a0: 0.5, a1: 0, life: 0.5 });
    }
    this.syncAlly(dt);

    // monstros
    this.animFrame++;
    this.camera.updateMatrixWorld();
    this.frustum.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse));
    const heroPos = this.player ? this.player.root.position : new THREE.Vector3(wx(s.player.x), 0, wz(s.player.y));
    const seen = new Set<number>();
    let boss: Monster | null = null;
    for (const m of s.monsters) {
      seen.add(m.id);
      let a = this.actors.get(m.id);
      if (!a) {
        a = this.makeMonsterActor(m);
        const bth = themeOf(s.stage).boss;
        if (m.boss && bth.aura) {
          // aura da escola em volta do chefão, a mesma dos heróis (na cor da pintura, se houver)
          const rig = new ClassRig('mago', a.rig.root, bth.aura, 0xffffff);
          if (bth.auraColor != null) rig.tint(bth.auraColor, bth.auraColor2);
          rig.obj.scale.setScalar(m.scale);
          a.root.add(rig.obj);
          this.bossRigs.set(m.id, rig);
        }
        this.warmIn(a.root);
        this.actors.set(m.id, a);
        this.scene.add(a.root);
      }
      if (m.boss) boss = m;
      const mh = heightAt(m.floor, m.x, m.y);
      // névoa e mato alto escondem quem está dentro até o herói chegar perto
      const hid = !!s.haz?.length && !m.boss && m.deadT <= 0 && hiddenAt(s, m.floor, m.x, m.y);
      if (hid || a.root.userData.hid) { a.root.visible = !hid; a.root.userData.hid = hid; }
      a.root.position.set(wx(m.x), mh - (m.deadT > 0 && m.deadT < 0.6 && !m.boss ? (0.6 - m.deadT) * 2 : 0), wz(m.y));
      a.root.rotation.y = lerpAngle(a.root.rotation.y, Math.atan2(Math.cos(m.face), Math.sin(m.face)), Math.min(1, dt * 12));
      if (m.boss) this.setGhost(a.root, (m.boss.ghostT ?? 0) > 0 && m.deadT <= 0);
      if (dt > 0 && m.deadT <= 0 && ((m.confT ?? 0) > 0) && Math.random() < 0.35) {
        // confuso (Ilusionista): estrelinhas girando sobre a cabeça
        const a = performance.now() / 180 + m.id, top = mh + 1.9 * m.scale * 0.6;
        this.spellFx.P({ tex: 'star_06', p: V3(wx(m.x) + Math.cos(a) * 0.4, top, wz(m.y) + Math.sin(a) * 0.4), c: SCHOOLS[s.player.school].color, s0: 0.28, s1: 0.05, life: 0.35 });
      }
      if (m.boss && (m.boss.pullT ?? 0) > 0 && m.deadT <= 0 && dt > 0) {
        // corrente esticada entre o chefão e o mago, com a água sendo sugada
        const hp = s.player, a0 = V3(wx(m.x), mh + 1.6 * m.scale * 0.5, wz(m.y)), b0 = V3(wx(hp.x), heightAt(hp.floor, hp.x, hp.y) + 1, wz(hp.y));
        if (!this.bossChain) { this.bossChain = new Chain(120); this.scene.add(this.bossChain.root); }
        this.bossChain.root.visible = true; this.bossChain.set(a0, b0, 1, 0.5);
        if (Math.random() < 0.6) { const q = b0.clone().add(V3((Math.random() - 0.5) * 2.5, -0.8, (Math.random() - 0.5) * 2.5)); this.spellFx.P({ tex: 'drop', norm: true, p: q, v: a0.clone().sub(q).setY(0).normalize().multiplyScalar(5), c: 0x58c8e8, s0: 0.3, s1: 0.1, a0: 0.8, a1: 0, life: 0.5 }); }
      }
      else if (m.boss && this.bossChain) this.bossChain.root.visible = false;
      if (m.boss && (m.boss.spinT ?? 0) > 0 && m.deadT <= 0 && dt > 0 && Math.random() < 0.6) {
        const a = Math.random() * 6.28; this.spellFx.P({ tex: 'spark_05', p: V3(wx(m.x) + Math.cos(a) * 1.6, mh + 0.4 + Math.random() * 2, wz(m.y) + Math.sin(a) * 1.6), v: V3(-Math.sin(a) * 6, 1, Math.cos(a) * 6), c: 0xffb450, s0: 0.45, s1: 0, life: 0.35 });
      }
      const kind = m.kind;
      if (m.deadT > 0) a.play('Death_C_Skeletons', { once: true, fade: 0.1 });
      else if (m.spawnT > 0) a.play('Spawn_Ground_Skeletons', { once: true, speed: 1.4 });
      else if (m.boss && m.boss.intro > 0) a.play('Taunt', { once: true });
      else if (m.boss && (m.boss.ghostT ?? 0) > 0) a.play('Running_A', { speed: 1.4 });
      else if (m.boss && m.boss.shieldT > 0) a.play('Blocking');
      else if (m.leap) a.play('Dodge_Forward', { speed: 1.6 });
      else if (m.chg) a.play(m.chg.run ? 'Dodge_Forward' : 'Blocking', { speed: m.chg.run ? 1.9 : 1 });
      else if (m.fuse !== undefined) a.play('Taunt', { speed: 2 });
      else if (m.atkT > 0) a.play(m.boss && m.boss.relic !== 'escudo' && m.boss.relic !== 'brasa' && m.boss.relic !== 'gelo' && m.boss.relic !== 'raizes' ? 'Spellcast_Summon' : ATTACK_ANIM[kind], { once: true, speed: 1.3 });
      else if (m.lungeT > 0) a.play('Dodge_Forward', { once: true, speed: 1.5 });
      else if (m.hurtT > 0 && !m.boss) a.play('Hit_A', { once: true, speed: 1.4 });
      else if (m.moving) a.play('Running_A', { speed: kind === 'warrior' ? 0.85 : kind === 'boss' ? 0.9 : 1.15 });
      else a.play('Idle_Combat');
      this.animStep(a, m, m.frozenT > 0 || (m.stunT ?? 0) > 0 ? 0 : (m.rootT ?? 0) > 0 ? dt * 0.15 : dt, heroPos);
      this.roots.wrap(m.id, a.root, (m.rootT ?? 0) > 0 && m.deadT <= 0, m.scale);
      this.frost.encase(m.id, m.deadT <= 0 && m.frozenT > 0 ? new THREE.Vector3(wx(m.x), mh, wz(m.y)) : null, m.frozenT, m.scale * (m.boss ? 1.25 : 1), dt);
      a.setHp(m.hp / m.maxHp, !m.boss && m.hp < m.maxHp && m.deadT <= 0);
      let pop = m.hurtT > 0 && !m.boss ? 1.08 : 1;
      if (m.leap) a.root.position.y += Math.sin(Math.PI * Math.min(1, m.leap.t / m.leap.T)) * 2.4;
      if (m.kind === 'flyer') {
        // voador: fica no alto e desce no mergulho; morto, cai até o chão
        const want = m.deadT > 0 ? 0 : m.chg?.run ? 0.45 : 1.9;
        a.root.userData.alt = THREE.MathUtils.lerp(a.root.userData.alt ?? want, want, Math.min(1, dt * (m.chg?.run ? 10 : 4)));
        a.root.position.y += a.root.userData.alt;
      }
      if (m.fuse !== undefined && m.deadT <= 0) {
        // pavio aceso: incha e solta faíscas cada vez mais rápido
        const k = 1 - m.fuse / 0.8; pop = 1 + k * 0.35 + Math.sin(t * (14 + k * 30)) * 0.06;
        if (dt > 0 && Math.random() < 0.7) this.spellFx.P({ tex: 'spark_05', p: V3(wx(m.x), mh + 1.3 * m.scale, wz(m.y)), v: V3((Math.random() - 0.5) * 3, 2 + Math.random() * 2, (Math.random() - 0.5) * 3), c: 0xfff06a, s0: 0.3, s1: 0, life: 0.35 });
      }
      if (dt > 0 && m.deadT <= 0 && (m.stunT ?? 0) > 0 && m.kind === 'charger' && Math.random() < 0.4) {
        // bateu na parede: estrelinhas de tontura
        const an = t * 6 + m.id;
        this.spellFx.P({ tex: 'star_06', p: V3(wx(m.x) + Math.cos(an) * 0.45, mh + 1.9 * m.scale, wz(m.y) + Math.sin(an) * 0.45), c: 0xffe46a, s0: 0.3, s1: 0.05, life: 0.35 });
      }
      if (dt > 0 && m.deadT <= 0 && m.elite && Math.random() < 0.5) {
        // elite: anel de faíscas na cor do poder (veloz amarelo, blindado azul-aço, explosivo laranja)
        const an = t * 3 + Math.random() * 6.28, c = m.elite === 'veloz' ? 0xffe45a : m.elite === 'blindado' ? 0x9fc4ff : 0xff8a3c;
        this.spellFx.P({ tex: 'star_06', p: V3(wx(m.x) + Math.cos(an) * 0.8 * m.scale, mh + 0.2 + Math.random() * 0.4, wz(m.y) + Math.sin(an) * 0.8 * m.scale), v: V3(0, 1.4, 0), c, s0: 0.3, s1: 0.04, life: 0.6 });
      }
      if (dt > 0 && m.deadT <= 0 && m.nest && Math.random() < (m.aggro ? 0.5 : 0.15)) {
        // ninho: fumaça escura subindo; pulsa mais forte quando acordado
        this.spellFx.P({ tex: 'smoke_04', norm: true, p: V3(wx(m.x) + (Math.random() - 0.5) * 1.2, mh + 0.2, wz(m.y) + (Math.random() - 0.5) * 1.2), v: V3(0, 1.1, 0), c: 0xc8553d, s0: 0.4, s1: 1, a0: 0.5, a1: 0, life: 0.8 });
      }
      a.root.scale.setScalar(pop);
      const br = this.bossRigs.get(m.id);
      if (br) {
        br.obj.visible = m.deadT <= 0;
        if (m.deadT <= 0) br.update(t, dt, true, this.spellFx, V3(wx(m.x), mh, wz(m.y)), () => V3(wx(m.x), mh + 1.2 * m.scale, wz(m.y)));
      }
    }
    for (const [id, a] of this.actors) if (!seen.has(id)) { this.bossRigs.get(id)?.dispose(); this.bossRigs.delete(id); a.dispose(); this.actors.delete(id); }

    // relíquia flutuando sobre o chefão / caída no chão
    if (boss && boss.deadT <= 0) {
      if (!this.bossRelic) { this.bossRelic = relicMesh(boss.boss!.relic); this.bossRelic.scale.setScalar(0.45); this.scene.add(this.bossRelic); }
      const bh = heightAt(boss.floor, boss.x, boss.y);
      this.bossRelic.position.set(wx(boss.x), bh + 2.7 * boss.scale + 0.5 + Math.sin(t * 2) * 0.15, wz(boss.y));
      this.bossRelic.rotation.y = t * 1.5;
      lightSpots.push(this.bossRelic.position);
    } else if (this.bossRelic) { this.bossRelic.removeFromParent(); this.bossRelic = null; }
    if (s.relicDrop) {
      if (!this.dropRelic) { this.dropRelic = relicMesh(s.relicDrop.id); this.dropRelic.scale.setScalar(0.6); this.scene.add(this.dropRelic); }
      const dh = getFloor(p.floor).h;
      this.dropRelic.position.set(wx(s.relicDrop.x), dh + 1.4 + Math.sin(t * 2) * 0.2, wz(s.relicDrop.y));
      this.dropRelic.rotation.y = t;
      const ring = this.dropRelic.getObjectByName('ring');
      if (ring) ring.rotation.z = t * 2;
      if (Math.random() < 0.5) this.particles.trail(this.dropRelic.position.clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.5, -1, (Math.random() - 0.5) * 1.5)), new THREE.Color(RELICS[s.relicDrop.id].color).getHex());
      lightSpots.push(this.dropRelic.position);
    } else if (this.dropRelic) { this.dropRelic.removeFromParent(); this.dropRelic = null; }

    // projéteis
    const shotIds = new Set<number>();
    for (const sh of s.shots) {
      if (this.byDemo(sh.mv)) continue;
      if (!sh.enemy) {
        let v = this.spellViews.get(sh.id);
        if (!v) {
          // tiro do clique dos ranged: o projétil da escola da demo (o impacto continua o do jogo)
          const demo = !sh.look && sh.school ? new THREE.Object3D() : null;
          const obj = demo ?? makeShotView(sh, this.spellFx);
          this.scene.add(obj);
          const nv = { obj, sh, from: this.v(sh.ox ?? sh.x, sh.oy ?? sh.y, sh.h), demo: !!demo };
          v = nv;
          this.spellViews.set(sh.id, v);
          if (demo) {
            const p0 = this.v(sh.x, sh.y, sh.h), to = this.v(sh.x + sh.vx * sh.life, sh.y + sh.vy * sh.life, sh.h);
            demo.position.copy(p0);
            this.demoFx.shot(s.player.cls ?? 'mago', sh.school!, p0, to, sh.life, 0.7 * (sh.size ?? 1) * (sh.small ? 0.6 : 1), () => (this.spellViews.get(sh.id) === nv ? demo.position.clone() : null));
          }
        }
        v.sh = sh;
        v.obj.position.set(wx(sh.x), sh.h, wz(sh.y));
        if (dt > 0 && !v.demo) shotTrail(this.spellFx, sh, v.obj, t);
        continue;
      }
      shotIds.add(sh.id);
      let m = this.shotMeshes.get(sh.id);
      if (!m) {
        m = new THREE.Mesh(this.geo.shot, sh.enemy ? this.mat.orb : this.mat.bolt);
        const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: sh.enemy ? 0xff4ad0 : 0x3fd0ff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
        glow.scale.setScalar(1.3);
        m.add(glow);
        this.scene.add(m);
        this.shotMeshes.set(sh.id, m);
      }
      m.position.set(wx(sh.x), sh.h, wz(sh.y));
      if (dt > 0) this.particles.trail(m.position, sh.enemy ? 0xff6ad5 : 0x7fd8ff);
    }
    for (const [id, m] of this.shotMeshes) if (!shotIds.has(id)) { m.removeFromParent(); (m.children[0] as THREE.Sprite).material.dispose(); this.shotMeshes.delete(id); }
    const live = new Set(s.shots.map(x => x.id));
    for (const [id, v] of this.spellViews) if (!live.has(id)) {
      shotGone(this.spellFx, v.sh, v.from, v.obj.position.clone(), v.obj, this.mode === 'rewinding');
      v.obj.removeFromParent();
      v.obj.traverse(o => { const sp = o as THREE.Sprite; if (sp.isSprite) sp.material.dispose(); });
      this.spellViews.delete(id);
    }

    // áreas das magias no chão
    const turretIds = new Set<number>();
    for (const z of s.zones) {
      const g = this.v(z.x, z.y, getFloor(z.floor).h);
      if (z.kind === 'turret') {
        // torreta do Engenheiro: modelo no chão, gira para o inimigo mais perto
        turretIds.add(z.id);
        let tv = this.turretViews.get(z.id);
        if (!tv) { tv = propClone('cw_turret_base'); tv.scale.setScalar(1.7); this.scene.add(tv); this.turretViews.set(z.id, tv); }
        tv.position.copy(g).add(V3(0, 0.62, 0));
        const m = s.monsters.filter(o => o.deadT <= 0 && o.floor === z.floor).sort((a, b) => Math.hypot(a.x - z.x, a.y - z.y) - Math.hypot(b.x - z.x, b.y - z.y))[0];
        const gun = tv.getObjectByName('turret_gun');
        if (gun && m) gun.rotation.y = lerpAngle(gun.rotation.y, Math.atan2(m.x - z.x, m.y - z.y), Math.min(1, dt * 10));
        tv.scale.setScalar(1.7 * Math.min(1, (z.total - z.t) * 6) * Math.min(1, z.t * 4));
      }
      if (z.kind === 'minion' || z.kind === 'drone' || z.kind === 'mortar' || z.kind === 'mine' || z.kind === 'decoy') {
        turretIds.add(z.id);
        this.summonView(z, g, dt);
        continue;
      }
      if (!this.zoneSeen.has(z.id)) { this.zoneSeen.add(z.id); zoneStart(this.spellFx, z, g); }
      if (dt > 0) zoneTick(this.spellFx, z, g);
    }

    for (const [id, tv] of this.turretViews) if (!turretIds.has(id)) { tv.removeFromParent(); this.turretViews.delete(id); }
    for (const [id, sv] of this.summonViews) if (!turretIds.has(id)) {
      this.spellFx.flash(sv.col, 3, sv.obj.position.clone().add(V3(0, 0.6, 0)), 0.15, 2);
      sv.obj.removeFromParent(); this.summonViews.delete(id);
    }

    // orbes orbitais (Arcano)
    const nOrb = p.up.ar_orb ?? 0;
    while (this.orbViews.length < nOrb) {
      const o = makeShotView({ school: 'arcano', size: 0.8, tier: 0 } as Shot, this.spellFx);
      this.scene.add(o); this.orbViews.push(o);
    }
    this.orbViews.forEach((o, i) => {
      const a = orbitAngle(s, i, nOrb);
      o.visible = !p.dead;
      o.position.set(wx(p.x + Math.cos(a) * ORBIT_R), ph + 1.25 + Math.sin(t * 6 + i) * 0.12, wz(p.y + Math.sin(a) * ORBIT_R));
      if (dt > 0 && Math.random() < 0.6) this.spellFx.P({ tex: 'magic_02', p: o.position.clone(), c: 0x3fe0d0, s0: 0.35, s1: 0, life: 0.3 });
    });

    // baús de poder
    for (const c of s.chests) {
      let v = this.chestViews.get(c.id);
      if (!v) {
        const obj = propClone('chest_gold');
        obj.scale.setScalar(1.15);
        obj.rotation.y = Math.PI * 0.25;
        let lid: THREE.Object3D | null = null;
        obj.traverse(o => { if (!lid && /lid/i.test(o.name)) lid = o; });
        const beam = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffd36b, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
        beam.scale.set(1.2, 5, 1);
        this.scene.add(obj, beam);
        v = { obj, lid, beam, openT: 0 };
        this.chestViews.set(c.id, v);
      }
      const ch = getFloor(c.floor).h;
      v.obj.position.set(wx(c.x), ch, wz(c.y));
      v.beam.position.set(wx(c.x), ch + 2.4, wz(c.y));
      if (c.mimic) v.obj.rotation.z = t % 2.6 < 0.35 ? Math.sin(t * 45) * 0.06 : 0; // o mímico treme de leve de vez em quando
      v.beam.visible = !c.open && Math.abs(c.floor - p.floor) <= 1;
      (v.beam.material as THREE.SpriteMaterial).opacity = 0.35 + Math.sin(t * 3) * 0.15;
      if (c.open) v.openT = Math.min(1, v.openT + dt * 3);
      if (v.lid) v.lid.rotation.x = -v.openT * 1.6;
      if (!c.open && dt > 0 && Math.random() < 0.15) this.spellFx.P({ tex: 'star_04', p: this.v(c.x + (Math.random() - 0.5), c.y + (Math.random() - 0.5), ch + 0.4), v: V3(0, 1.2, 0), c: 0xffd36b, s0: 0.3, s1: 0, life: 0.8 });
    }
    for (const [id, v] of this.chestViews) if (!s.chests.some(c => c.id === id)) { v.obj.removeFromParent(); v.beam.removeFromParent(); this.chestViews.delete(id); }

    // áreas marcadas
    const teleIds = new Set<number>();
    for (const te of s.teles) {
      if (this.byDemo(te.mv)) continue;
      teleIds.add(te.id);
      let g = this.teleMeshes.get(te.id);
      const color = te.kind === 'playerRune' ? SCHOOLS[te.school ?? 'arcano'].color : te.kind === 'roots' ? 0x3fbf6a : te.kind === 'playerRoots' ? 0x8dffc0 : te.kind === 'frost' ? 0x6ad0ff : te.kind === 'storm' ? 0xbfe6ff : te.kind === 'nova' ? 0xb08cff : te.kind === 'playerMeteor' || te.kind === 'ember' ? 0xffa040 : te.kind === 'slam' ? 0xffc040 : te.kind === 'leap' ? 0xff8a3a : te.kind === 'blast' ? 0xffe14a : 0xff3a1a;
      if (!g) {
        g = new THREE.Group();
        const ring = new THREE.Mesh(this.geo.ring, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
        const fill = new THREE.Mesh(this.geo.disc, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.35, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
        // o aviso fica logo acima do topo real do piso (a neve do Abismo e alguns ladrilhos são mais altos que o andar)
        const cx = te.kind === 'lane' ? te.x + Math.cos(te.ang ?? 0) * (te.len ?? 7) / 2 : te.x, cy = te.kind === 'lane' ? te.y + Math.sin(te.ang ?? 0) * (te.len ?? 7) / 2 : te.y;
        g.userData.top = this.floors.get(te.floor)?.topAt(wx(cx), wz(cy)) ?? getFloor(te.floor).h;
        ring.rotation.x = fill.rotation.x = -Math.PI / 2;
        g.add(ring, fill);
        if (te.kind === 'playerRune') {
          // golpes das classes: marca suave da escola; na chuva, a flecha caindo
          (ring.material as THREE.MeshBasicMaterial).opacity = te.quiet || te.arrow ? 0 : 0.35;
          (fill.material as THREE.MeshBasicMaterial).opacity = te.quiet || te.arrow ? 0 : 0.12;
          (ring.material as THREE.MeshBasicMaterial).blending = (fill.material as THREE.MeshBasicMaterial).blending = THREE.AdditiveBlending;
          if (te.arrow) { const a = propClone('cw_arrow_bow'); a.scale.setScalar(1.8); a.rotation.x = Math.PI / 2; a.name = 'arrowfall'; g.add(a); }
        }
        if (te.kind === 'lane') {
          // faixa da investida: retângulo do monstro até o fim da corrida (anel e disco viram a borda e o enchimento)
          (ring as THREE.Mesh).geometry = (fill as THREE.Mesh).geometry = this.geo.plane;
          // borda clara + enchimento vermelho: aparece no chão escuro, na neve e na lava
          (ring.material as THREE.MeshBasicMaterial).color.set(0xfff2d0);
          (ring.material as THREE.MeshBasicMaterial).opacity = 0.3;
          (fill.material as THREE.MeshBasicMaterial).opacity = 0.55;
          g.rotation.y = -(te.ang ?? 0);
        }
        if (te.kind === 'meteor' || te.kind === 'playerMeteor' || te.kind === 'ember') {
          const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(te.kind === 'ember' ? 0.2 : 0.45), new THREE.MeshStandardMaterial({ color: 0x3a1a0a, emissive: 0xff5a10, emissiveIntensity: 2 }));
          rock.name = 'rock';
          g.add(rock);
        }
        this.scene.add(g);
        this.teleMeshes.set(te.id, g);
      }
      const fh = (g.userData.top as number | undefined) ?? getFloor(te.floor).h;
      g.position.set(wx(te.x), fh + 0.06, wz(te.y));
      const k = 1 - te.t / te.total;
      if (te.kind === 'roots' || te.kind === 'playerRoots') this.roots.warn(g.position, te.r, te.kind === 'roots');
      if (te.kind === 'lane') {
        // a faixa sai do monstro: o centro fica no meio do caminho e enche da ponta do monstro para frente
        const L = te.len ?? 7, W = te.r * 2 * CELL, a = te.ang ?? 0;
        g.position.set(wx(te.x + Math.cos(a) * L / 2), fh + 0.06, wz(te.y + Math.sin(a) * L / 2));
        g.children[0].scale.set(L * CELL, W, 1); g.children[0].position.set(0, 0, 0);
        g.children[1].scale.set(Math.max(0.01, L * CELL * k), W * 0.8, 1); g.children[1].position.set(-L * CELL * (1 - k) / 2, 0.01, 0);
      } else {
        g.children[0].scale.setScalar(te.r * 2);
        g.children[1].scale.setScalar(Math.max(0.01, te.r * 2 * k));
      }
      if (te.kind === 'blast') (g.children[1] as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>).material.opacity = 0.25 + 0.35 * (Math.sin(t * (12 + k * 30)) * 0.5 + 0.5);
      const fall = g.getObjectByName('arrowfall');
      if (fall) fall.position.set(-(1 - k) * 1.5, 0.6 + (1 - k) * 9, -(1 - k) * 1.5);
      const rock = g.getObjectByName('rock');
      if (rock) { rock.position.set(-(1 - k) * 6, (1 - k) * 14, -(1 - k) * 6); rock.rotation.x = t * 5; if (dt > 0) this.particles.trail(rock.getWorldPosition(new THREE.Vector3()), 0xff7a2a); }
    }
    for (const [id, g] of this.teleMeshes) if (!teleIds.has(id)) { g.removeFromParent(); this.teleMeshes.delete(id); }

    // objetos dos puzzles novos: braseiros, alavanca e grade, entulho e barril, bloco de empurrar
    {
      const pf = getFloor(p.floor), ppz = s.puzzles[p.floor], want = new Set<string>();
      if (pf.puzzle && ppz) {
        const kind = pf.puzzle.kind, cs = pf.puzzle.cells, ex = pf.puzzle.extra ?? [];
        const top = (x: number, y: number) => this.floors.get(p.floor)?.topAt(wx(x), wz(y)) ?? pf.h;
        const std = (color: number, em = 0) => new THREE.MeshStandardMaterial({ color, emissive: em, roughness: 0.8, flatShading: true });
        const put = (id: string, x: number, y: number, make: () => THREE.Object3D, lerp = 1) => {
          id = p.floor + ':' + id; want.add(id);
          let o = this.pzMeshes.get(id);
          const tx = wx(x), tz = wz(y);
          if (!o) { o = make(); o.position.set(tx, top(x, y), tz); this.scene.add(o); this.pzMeshes.set(id, o); }
          o.position.x += (tx - o.position.x) * lerp; o.position.z += (tz - o.position.z) * lerp; o.position.y = top(x, y);
          return o;
        };
        if (kind === 'braseiros') cs.forEach((c, k) => {
          const o = put('b' + k, c.x + 0.5, c.y + 0.5, () => {
            const g = new THREE.Group();
            const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.34, 0.9, 6), std(0x2a2620)); foot.position.y = 0.45;
            const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.3, 0.4, 8), std(0x4a3a2c)); bowl.position.y = 1.05;
            const fire = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.1, 6), new THREE.MeshBasicMaterial({ color: 0xffa030 })); fire.position.y = 1.75; fire.name = 'fire';
            const lamp = new THREE.PointLight(0xff8a30, 0, 9); lamp.position.y = 2; lamp.name = 'lamp';
            g.add(foot, bowl, fire, lamp); return g;
          });
          const on = ppz.active[k], fire = o.getObjectByName('fire')!;
          fire.visible = on; fire.scale.set(1, 0.85 + Math.sin(t * 13 + k) * 0.18, 1);
          (o.getObjectByName('lamp') as THREE.PointLight).intensity = on ? 14 : 0;
          if (dt > 0 && on && Math.random() < 0.4) this.spellFx.P({ tex: 'flame_03', p: V3(o.position.x + (Math.random() - 0.5) * 0.4, o.position.y + 1.5, o.position.z + (Math.random() - 0.5) * 0.4), v: V3(0, 1.6, 0), c: Math.random() < 0.5 ? 0xff7a1e : 0xffc040, s0: 0.4, s1: 0.05, life: 0.5 });
        });
        if (kind === 'alavanca') {
          const o = put('lever', cs[0].x + 0.5, cs[0].y + 0.5, () => {
            const g = new THREE.Group();
            const base = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.35, 0.6), std(0x4a4650)); base.position.y = 0.18;
            const arm = new THREE.Group(); arm.name = 'arm'; arm.position.y = 0.3;
            const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.3, 6), std(0x8a8f98)); stick.position.y = 0.65;
            const knob = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 6), new THREE.MeshStandardMaterial({ color: 0xff4a3c, emissive: 0xa01808 })); knob.position.y = 1.3; knob.name = 'knob';
            arm.add(stick, knob); g.add(base, arm); g.rotation.y = Math.PI / 4; return g;
          });
          const arm = o.getObjectByName('arm')!, tz = ppz.active[0] ? -0.75 : 0.75;
          arm.rotation.z += (tz - arm.rotation.z) * Math.min(1, dt * 10);
          ((o.getObjectByName('knob') as THREE.Mesh).material as THREE.MeshStandardMaterial).color.set(ppz.active[0] ? 0x4ae07a : 0xff4a3c);
          if (!ppz.solved && ex[0]) put('cage', ex[0].x + 0.5, ex[0].y + 0.5, () => {
            const g = new THREE.Group(), iron = new THREE.MeshStandardMaterial({ color: 0x3a3e48, metalness: 0.7, roughness: 0.4 });
            for (let n = 0; n < 12; n++) { const a = (n / 12) * Math.PI * 2, bar = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2, 5), iron); bar.position.set(Math.cos(a) * 0.85, 1, Math.sin(a) * 0.85); g.add(bar); }
            const ring = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.07, 5, 16), iron); ring.rotation.x = Math.PI / 2; ring.position.y = 2;
            const chest = propClone('chest_gold'); chest.scale.setScalar(0.95); chest.rotation.y = Math.PI * 0.25;
            g.add(ring, chest); return g;
          });
        }
        if (kind === 'parede') {
          if (!ppz.solved) put('rubble', cs[0].x + 0.5, cs[0].y + 0.5, () => {
            const g = new THREE.Group();
            for (let n = 0; n < 7; n++) { const r = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42 + (n % 3) * 0.14, 0), std(n % 2 ? 0x6a6258 : 0x54504a)); r.position.set(Math.cos(n * 2.1) * 0.5, 0.35 + (n % 4) * 0.33, Math.sin(n * 2.1) * 0.5); r.rotation.set(n, n * 2, n * 3); g.add(r); }
            const crack = new THREE.Mesh(new THREE.OctahedronGeometry(0.3, 0), new THREE.MeshBasicMaterial({ color: 0xffd36b, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false })); crack.position.y = 0.9; crack.name = 'crack';
            g.add(crack); return g;
          }).getObjectByName('crack')!.scale.setScalar(0.8 + Math.sin(t * 3) * 0.25);
          if (!ppz.solved && ex[0]) {
            const car = ppz.who == null ? null : ppz.who === 0 ? s.player : s.ally;
            const o = put('keg', car ? car.x : ex[0].x + 0.5, car ? car.y : ex[0].y + 0.5, () => {
              const g = new THREE.Group(), body = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.75, 10), std(0x7a4a2c)); body.position.y = 0.38; body.name = 'body';
              for (const y of [0.15, 0.6]) { const band = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.07, 10), std(0x1c1614)); band.position.y = y; body.add(band); band.position.y = y - 0.38; }
              const fuse = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 5), new THREE.MeshBasicMaterial({ color: 0xffc040 })); fuse.position.y = 0.45; body.add(fuse);
              g.add(body, flat2(0xffc040)); return g;
            }, car ? 1 : 1);
            const body = o.getObjectByName('body')!;
            body.position.y = car ? 2.5 + Math.sin(t * 6) * 0.05 : 0.38;
            o.children[1].visible = !car; o.children[1].scale.setScalar(1 + Math.sin(t * 4) * 0.12);
          }
        }
        if (kind === 'bloco' && ppz.bx != null) {
          const o = put('block', ppz.bx + 0.5, ppz.by! + 0.5, () => {
            const g = new THREE.Group(), box = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.5, 1.7), std(0x7a7f8c)); box.position.y = 0.76;
            const cap = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.08, 1.3), new THREE.MeshStandardMaterial({ color: 0x2a2a3a, emissive: 0x5fe8e0, emissiveIntensity: 0.8 })); cap.position.y = 1.54; cap.name = 'cap';
            g.add(box, cap); return g;
          }, Math.min(1, dt * 14));
          ((o.getObjectByName('cap') as THREE.Mesh).material as THREE.MeshStandardMaterial).emissiveIntensity = ppz.solved ? 2.6 : 0.6 + (ppz.pushT ?? 0) * 4;
        }
      }
      for (const [id, o] of this.pzMeshes) if (!want.has(id)) { o.removeFromParent(); this.pzMeshes.delete(id); }
    }
    // perigos próprios do mapa (jatos de lava, barris, gelo, carrinho)
    const hazIds = new Set<number>();
    for (const hz of s.haz ?? []) {
      if (hz.floor !== p.floor || hz.kind === 'fall' || hz.kind === 'dark') continue;
      hazIds.add(hz.id);
      let o = this.hazMeshes.get(hz.id);
      if (!o) {
        // topo real do piso (a neve do Abismo e alguns ladrilhos são mais altos que o andar)
        const hh = this.floors.get(hz.floor)?.topAt(wx(hz.x), wz(hz.y)) ?? heightAt(hz.floor, hz.x, hz.y);
        const flat = (geo: THREE.BufferGeometry, color: number, op: number, add = true) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); m.rotation.x = -Math.PI / 2; return m; };
        const g = new THREE.Group();
        if (hz.kind === 'vent') {
          g.add(flat(new THREE.CircleGeometry(0.75, 20), 0x140604, 0.85, false), flat(new THREE.RingGeometry(0.55, 0.8, 24), 0xff6a1e, 0.6));
          g.position.set(wx(hz.x), hh + 0.05, wz(hz.y));
        } else if (hz.kind === 'barrel') {
          const body = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.95, 10), new THREE.MeshStandardMaterial({ color: 0xb02a1c, emissive: 0x5a1206, roughness: 0.6, flatShading: true }));
          body.position.y = 0.48;
          for (const y of [0.2, 0.76]) { const band = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.09, 10), new THREE.MeshStandardMaterial({ color: 0x1c1614, roughness: 0.5 })); band.position.y = y; g.add(band); }
          const top = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.06, 8), new THREE.MeshBasicMaterial({ color: 0xffc040 })); top.position.y = 0.98;
          g.add(body, top); g.position.set(wx(hz.x), hh, wz(hz.y));
        } else if (hz.kind === 'ice') {
          // placa de gelo polido: azul fundo com riscos claros, para destacar da neve
          const cv = document.createElement('canvas'); cv.width = cv.height = 256;
          const c2 = cv.getContext('2d')!;
          c2.fillStyle = '#2f7fd0'; c2.fillRect(0, 0, 256, 256);
          c2.strokeStyle = 'rgba(225,245,255,0.75)'; c2.lineCap = 'round';
          for (let n = 0; n < 16; n++) { const x = (n * 67) % 256, y = (n * 113) % 256, l = 22 + (n * 37) % 50; c2.lineWidth = 2 + (n % 3) * 2; c2.beginPath(); c2.moveTo(x, y); c2.lineTo(x + l, y - l * 0.55); c2.stroke(); }
          c2.strokeStyle = 'rgba(235,250,255,0.95)'; c2.lineWidth = 10; c2.strokeRect(5, 5, 246, 246);
          const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
          const m = flat(new THREE.PlaneGeometry(Math.abs(wx(hz.x1!) - wx(hz.x0!)), Math.abs(wz(hz.y1!) - wz(hz.y0!))), 0xffffff, 0.62, false);
          m.material.map = tx;
          m.position.set(wx((hz.x0! + hz.x1!) / 2), hh + 0.07, wz((hz.y0! + hz.y1!) / 2)); g.add(m);
        } else if (hz.kind === 'thin') {
          // gelo fino: disco claro com rachaduras
          g.add(flat(new THREE.CircleGeometry(1.05, 7), 0x3f97e0, 0.7, false), flat(new THREE.RingGeometry(0.95, 1.08, 7), 0xffffff, 0.8, false));
          for (let n = 0; n < 5; n++) { const c = flat(new THREE.PlaneGeometry(0.07, 0.5 + (n % 3) * 0.2), 0xeaf8ff, 0.9, false); c.rotation.z = n * 1.3; c.position.set(Math.cos(n * 1.3 + 1.57) * 0.3, 0.01, -Math.sin(n * 1.3 + 1.57) * 0.3); g.add(c); }
          g.position.set(wx(hz.x), hh + 0.06, wz(hz.y));
        } else if (hz.kind === 'pend') {
          // faixa no chão por onde a lâmina passa e o pêndulo pendurado, que anda dentro do grupo
          const L = Math.hypot(wx(hz.x1!) - wx(hz.x0!), wz(hz.y1!) - wz(hz.y0!)) + 1.6, ang = Math.atan2(wz(hz.y1!) - wz(hz.y0!), wx(hz.x1!) - wx(hz.x0!));
          const path = flat(new THREE.PlaneGeometry(L, 0.5), 0xb01820, 0.35, false);
          path.position.set((wx(hz.x0!) + wx(hz.x1!)) / 2, hh + 0.06, (wz(hz.y0!) + wz(hz.y1!)) / 2); path.rotation.z = -ang;
          const pend = new THREE.Group(); pend.name = 'pend';
          const steel = new THREE.MeshStandardMaterial({ color: 0xc9d0da, metalness: 0.8, roughness: 0.3, emissive: 0x30343c });
          const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 6, 6), new THREE.MeshStandardMaterial({ color: 0x3a3028, roughness: 0.8 })); rod.position.y = 4.2;
          const blade = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.08, 18, 1, false, 0, Math.PI), steel); blade.rotation.set(Math.PI / 2, 0, Math.PI / 2); blade.position.y = 1.25;
          pend.add(rod, blade); pend.rotation.y = -ang; pend.userData.ang = ang;
          g.add(path, pend);
        } else if (hz.kind === 'sarc') {
          const stone = new THREE.MeshStandardMaterial({ color: 0x6a6e78, roughness: 0.9, flatShading: true });
          const box = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.7, 2.2), stone); box.position.y = 0.35;
          const lid = new THREE.Mesh(new THREE.BoxGeometry(1.34, 0.16, 2.34), new THREE.MeshStandardMaterial({ color: 0x8a8f9c, roughness: 0.8, flatShading: true })); lid.position.y = 0.78; lid.name = 'lid';
          const glow = flat(new THREE.PlaneGeometry(0.9, 1.9), 0x9a5cff, 0.0); glow.position.y = 0.72; glow.name = 'glow';
          g.add(box, lid, glow); g.position.set(wx(hz.x), hh, wz(hz.y));
        } else if (hz.kind === 'fog' || hz.kind === 'grass') {
          const R = hz.x0! * 2; // casas → unidades 3D
          if (hz.kind === 'fog') {
            // névoa: manchas macias em camadas baixas
            for (let n = 0; n < 7; n++) { const m = flat(new THREE.PlaneGeometry(R * 1.1, R * 1.1), 0xaebcc6, 0.27, false); m.material.map = this.softTex(); m.position.set(Math.cos(n * 2.4) * R * 0.38, 0.5 + n * 0.22, Math.sin(n * 2.4) * R * 0.38); m.name = 'puff'; g.add(m); }
          } else {
            // mato alto: tufos de folhas compridas
            const N = 150, im = new THREE.InstancedMesh(new THREE.ConeGeometry(0.13, 3.4, 4), new THREE.MeshStandardMaterial({ color: 0xc9b86a, emissive: 0x3a3214, roughness: 0.9, flatShading: true }), N), d = new THREE.Object3D();
            for (let n = 0; n < N; n++) { const a = n * 2.399, r = Math.sqrt((n + 0.5) / N) * R; d.position.set(Math.cos(a) * r, 1.6, Math.sin(a) * r); d.rotation.set(Math.sin(n * 7.1) * 0.16, n, Math.cos(n * 3.3) * 0.16); d.scale.setScalar(0.75 + ((n * 37) % 10) / 20); d.updateMatrix(); im.setMatrixAt(n, d.matrix); }
            g.add(im);
          }
          g.position.set(wx(hz.x), hh, wz(hz.y));
        } else if (hz.kind === 'bell') {
          const wood = new THREE.MeshStandardMaterial({ color: 0x4a3524, roughness: 0.9 });
          for (const x of [-0.8, 0.8]) { const post = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.6, 0.2), wood); post.position.set(x, 1.3, 0); g.add(post); }
          const beam = new THREE.Mesh(new THREE.BoxGeometry(2, 0.2, 0.26), wood); beam.position.y = 2.6;
          const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.6, 0.85, 12), new THREE.MeshStandardMaterial({ color: 0xc8963c, metalness: 0.7, roughness: 0.35, emissive: 0x3a2608 })); bell.position.y = 1.95; bell.name = 'bell';
          g.add(beam, bell); g.rotation.y = Math.PI / 4; g.position.set(wx(hz.x), hh, wz(hz.y));
        } else if (hz.kind === 'root') {
          g.add(flat(new THREE.CircleGeometry(1.05, 9), 0x2a1c10, 0.6, false), flat(new THREE.RingGeometry(0.9, 1.08, 9), 0x3fbf6a, 0.55, false));
          const rs = new THREE.Group(); rs.name = 'roots';
          for (let n = 0; n < 7; n++) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.16, 2.2, 5), new THREE.MeshStandardMaterial({ color: 0x8a3a2c, emissive: 0x4a1208, roughness: 0.9, flatShading: true })); c.position.set(Math.cos(n * 0.9) * 0.62, 1.05, Math.sin(n * 0.9) * 0.62); c.rotation.set(Math.sin(n) * 0.4, 0, Math.cos(n) * 0.4); rs.add(c); }
          const warn = flat(new THREE.RingGeometry(0.85, 1.1, 9), 0xff5a3c, 0.5); warn.position.y = 1.5; g.add(warn);
          g.add(rs); g.position.set(wx(hz.x), hh + 0.06, wz(hz.y));
        } else if (hz.kind === 'flower') {
          const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.9, 5), new THREE.MeshStandardMaterial({ color: 0x2f7a4a }));
          stem.position.y = 0.45;
          const bud = new THREE.Mesh(new THREE.IcosahedronGeometry(0.34, 0), new THREE.MeshStandardMaterial({ color: 0xdff6ff, emissive: 0x7dc8ff, emissiveIntensity: 1.6, flatShading: true })); bud.position.y = 1.05; bud.name = 'bud';
          const halo = flat(new THREE.RingGeometry(0.5, 0.95, 20), 0x9fdcff, 0.5); halo.position.y = 0.08; halo.name = 'halo';
          g.add(stem, bud, halo); g.position.set(wx(hz.x), hh, wz(hz.y));
        } else if (hz.kind === 'beam') {
          const L = hz.x0! * 2;
          const base = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.7, 0.5, 8), new THREE.MeshStandardMaterial({ color: 0xc9c2d8, metalness: 0.5, roughness: 0.4, flatShading: true })); base.position.y = 0.25;
          const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.5, 0), new THREE.MeshStandardMaterial({ color: 0xffd6f4, emissive: 0xff5ad0, emissiveIntensity: 2, flatShading: true })); gem.position.y = 1.3; gem.name = 'gem';
          const beam = new THREE.Group(); beam.name = 'beam';
          for (const [w, op] of [[0.9, 0.22], [0.35, 0.6]] as const) { const b = new THREE.Mesh(new THREE.BoxGeometry(L, w * 0.5, w), new THREE.MeshBasicMaterial({ color: 0xff7ae0, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending })); b.position.set(L / 2, 1.0, 0); beam.add(b); }
          const trail = flat(new THREE.PlaneGeometry(L, 0.9), 0xff5ad0, 0.3); trail.position.set(L / 2, 0.08, 0); beam.add(trail);
          g.add(base, gem, beam); g.position.set(wx(hz.x), hh, wz(hz.y));
        } else if (hz.kind === 'rune') {
          const c = hz.dir! > 0 ? 0xffd27a : 0x9a5cff;
          g.add(flat(new THREE.CircleGeometry(0.95, 6), c, 0.3), flat(new THREE.RingGeometry(0.8, 0.98, 6), c, 0.9), flat(new THREE.RingGeometry(0.3, 0.42, hz.dir! > 0 ? 3 : 4), c, 0.9));
          g.position.set(wx(hz.x), hh + 0.06, wz(hz.y));
        } else if (hz.kind === 'portal') {
          if (this.theme.name.startsWith('Solar')) {
            // porta solta no meio do cômodo, com o vão aceso
            const wood = new THREE.MeshStandardMaterial({ color: 0x3a2a3c, roughness: 0.8, flatShading: true });
            for (const x of [-0.75, 0.75]) { const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.7, 0.3), wood); post.position.set(x, 1.35, 0); g.add(post); }
            const top = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.25, 0.34), wood); top.position.y = 2.7;
            const veil = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 2.5), new THREE.MeshBasicMaterial({ color: 0xffb84a, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); veil.position.y = 1.3; veil.name = 'veil';
            g.add(top, veil); g.rotation.y = Math.PI / 4;
          } else {
            const ring = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.09, 6, 20), new THREE.MeshBasicMaterial({ color: 0x7de8ff })); ring.rotation.x = Math.PI / 2; ring.position.y = 0.25; ring.name = 'veil';
            g.add(ring, flat(new THREE.CircleGeometry(0.8, 20), 0x7de8ff, 0.4));
          }
          g.position.set(wx(hz.x), hh + 0.05, wz(hz.y));
        } else if (hz.kind === 'tide') {
          const m = flat(new THREE.PlaneGeometry(Math.abs(wx(hz.x1!) - wx(hz.x0!)), Math.abs(wz(hz.y1!) - wz(hz.y0!))), 0x2a9ad8, 0.1, false); m.name = 'water';
          m.position.set((wx(hz.x0!) + wx(hz.x1!)) / 2, hh + 0.07, (wz(hz.y0!) + wz(hz.y1!)) / 2); g.add(m);
        } else if (hz.kind === 'cannon') {
          const base = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.5, 1.1), new THREE.MeshStandardMaterial({ color: 0x4a3524, roughness: 0.9, flatShading: true })); base.position.y = 0.25;
          const gun = new THREE.Group(); gun.name = 'gun'; gun.position.y = 0.8;
          const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.34, 1.7, 10), new THREE.MeshStandardMaterial({ color: 0x23262c, metalness: 0.7, roughness: 0.4 })); barrel.rotation.z = -Math.PI / 2 + 0.35; barrel.position.set(0.5, 0.2, 0);
          gun.add(barrel); g.add(base, gun); g.position.set(wx(hz.x), hh, wz(hz.y));
        } else if (hz.kind === 'star') {
          // pilar de cristal da Cratera e o anel da Onda estelar (escala = raio do anel)
          const crys = new THREE.MeshStandardMaterial({ color: 0xc8b8ff, emissive: 0x7a4aff, emissiveIntensity: 0.8, roughness: 0.25, flatShading: true });
          const body = new THREE.Mesh(new THREE.OctahedronGeometry(0.7, 0), crys); body.scale.set(0.8, 2.6, 0.8); body.position.y = 1.8; body.name = 'gem';
          for (let n = 0; n < 3; n++) { const sm = new THREE.Mesh(new THREE.OctahedronGeometry(0.35, 0), crys); sm.scale.set(0.8, 2, 0.8); sm.position.set(Math.cos(n * 2.1) * 0.75, 0.6, Math.sin(n * 2.1) * 0.75); sm.rotation.set(Math.cos(n * 2.1) * 0.5, 0, -Math.sin(n * 2.1) * 0.5); g.add(sm); }
          const base = flat(new THREE.CircleGeometry(1.1, 16), 0x7a4aff, 0.35); base.position.y = 0.06; base.name = 'base';
          const warn = flat(new THREE.RingGeometry(WAVE_R * 2 - 0.25, WAVE_R * 2, 64), 0x9a7bff, 0); warn.position.y = 0.08; warn.name = 'warn';
          const wave = new THREE.Group(); wave.name = 'wave'; wave.position.y = 0.12;
          wave.add(flat(new THREE.RingGeometry(0.9, 1, 64), 0xb8a0ff, 0.9), flat(new THREE.RingGeometry(0.97, 1, 64), 0xffffff, 0.8));
          g.add(body, base, warn, wave); g.position.set(wx(hz.x), hh, wz(hz.y));
        } else if (hz.kind === 'shard') {
          const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.4, 0), new THREE.MeshStandardMaterial({ color: 0xe0d8ff, emissive: 0x9a7bff, emissiveIntensity: 1.8, flatShading: true }));
          shard.scale.set(0.8, 1.4, 0.8); shard.position.y = 0.7; shard.name = 'gem';
          const halo = flat(new THREE.RingGeometry(0.55, 0.95, 20), 0x9a7bff, 0.5); halo.position.y = 0.07;
          g.add(shard, halo); g.position.set(wx(hz.x), hh, wz(hz.y));
        } else if (hz.kind === 'cart') {
          // trilhos fixos no chão e o carrinho, que anda dentro do grupo
          const rails = new THREE.Group(), L = Math.hypot(wx(hz.x1!) - wx(hz.x0!), wz(hz.y1!) - wz(hz.y0!)) + 1.6, ang = Math.atan2(wz(hz.y1!) - wz(hz.y0!), wx(hz.x1!) - wx(hz.x0!));
          for (const off of [-0.38, 0.38]) { const r = new THREE.Mesh(new THREE.BoxGeometry(L, 0.07, 0.09), new THREE.MeshStandardMaterial({ color: 0x8a8f98, metalness: 0.6, roughness: 0.4 })); r.position.z = off; rails.add(r); }
          for (let x = -L / 2 + 0.4; x < L / 2; x += 0.9) { const tie = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.05, 1.1), new THREE.MeshStandardMaterial({ color: 0x4a3524, roughness: 0.9 })); tie.position.x = x; rails.add(tie); }
          rails.position.set((wx(hz.x0!) + wx(hz.x1!)) / 2, hh + 0.06, (wz(hz.y0!) + wz(hz.y1!)) / 2); rails.rotation.y = -ang;
          const cart = new THREE.Group(); cart.name = 'cart';
          const box = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.8, 1.05), new THREE.MeshStandardMaterial({ color: 0x5a4636, roughness: 0.8, flatShading: true })); box.position.y = 0.72;
          const load = new THREE.Mesh(new THREE.IcosahedronGeometry(0.5, 0), new THREE.MeshStandardMaterial({ color: 0xffc860, emissive: 0x8a5a10, flatShading: true })); load.position.y = 1.15;
          cart.add(box, load); cart.rotation.y = -ang;
          g.add(rails, cart);
        }
        this.scene.add(g); this.hazMeshes.set(hz.id, g); o = g;
      }
      if (hz.kind === 'vent') {
        // o anel acende no último segundo antes do jato
        const k = hz.t < 1.2 ? 1 - hz.t / 1.2 : 0, ring = o.children[1] as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
        ring.material.opacity = 0.25 + k * 0.75; ring.scale.setScalar(1 + k * 0.25);
        if (dt > 0 && Math.random() < 0.08 + k * 0.5) this.spellFx.P({ tex: 'flame_03', p: V3(wx(hz.x) + (Math.random() - 0.5) * 0.6, o.position.y + 0.1, wz(hz.y) + (Math.random() - 0.5) * 0.6), v: V3(0, 1.5 + k * 3, 0), c: Math.random() < 0.5 ? 0xff7a1e : 0xffc040, s0: 0.3 + k * 0.3, s1: 0.05, life: 0.5 });
      } else if (hz.kind === 'thin') {
        // some enquanto está quebrado e treme quando vai rachar
        o.visible = !(hz.k! > 0);
        o.scale.setScalar(hz.t > 0 ? 1 + Math.sin(t * 50) * 0.05 : 1);
      } else if (hz.kind === 'barrel') {
        if (hz.t > 0) o.scale.setScalar(1 + Math.sin(t * 40) * 0.08);
      } else if (hz.kind === 'pend') {
        const c = o.getObjectByName('pend')!, top = this.floors.get(hz.floor)?.topAt(wx(hz.x), wz(hz.y)) ?? heightAt(hz.floor, hz.x, hz.y);
        c.position.set(wx(hz.x), top, wz(hz.y));
        c.rotation.set(0, -c.userData.ang, 0); c.rotateZ(-Math.cos(hz.t * 1.6) * 0.45); // inclina no sentido do balanço
      } else if (hz.kind === 'sarc') {
        const lid = o.getObjectByName('lid')!, glow = o.getObjectByName('glow') as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
        if (hz.k) { lid.position.set(0.75, 0.42, 0.2); lid.rotation.z = -0.9; glow.material.opacity = 0.35; }
        else { lid.position.set(hz.t > 0 ? Math.sin(t * 60) * 0.06 : 0, 0.78, 0); lid.rotation.z = 0; glow.material.opacity = 0; }
      } else if (hz.kind === 'fog') {
        o.children.forEach((c, n) => { c.position.x += Math.sin(t * 0.3 + n * 1.7) * dt * 0.25; c.position.z += Math.cos(t * 0.26 + n * 2.3) * dt * 0.25; });
      } else if (hz.kind === 'bell') {
        o.getObjectByName('bell')!.rotation.z = hz.k! > 8.5 ? Math.sin(t * 14) * 0.5 * (hz.k! - 8.5) / 1.5 : 0;
      } else if (hz.kind === 'root') {
        const rs = o.getObjectByName('roots')!;
        // fora: baixinhas; ao brotar tremem; depois de prender ficam altas e vão baixando
        const up = hz.k! > 0 ? Math.min(1, hz.k! / 6) : 0;
        rs.scale.set(1, 0.7 + up * 0.7, 1); rs.position.x = hz.t > 0 ? Math.sin(t * 55) * 0.05 : 0;
      } else if (hz.kind === 'flower') {
        const on = !(hz.k! > 0), bud = o.getObjectByName('bud')!;
        bud.scale.setScalar(on ? 1 + Math.sin(t * 3) * 0.08 : 0.45); o.getObjectByName('halo')!.visible = on;
        if (dt > 0 && on && Math.random() < 0.12) this.spellFx.P({ tex: 'spark_05', p: V3(wx(hz.x) + (Math.random() - 0.5) * 0.8, o.position.y + 0.9, wz(hz.y) + (Math.random() - 0.5) * 0.8), v: V3(0, 0.8, 0), c: 0xbfe8ff, s0: 0.18, s1: 0, life: 0.7 });
      } else if (hz.kind === 'beam') {
        o.getObjectByName('beam')!.rotation.y = -hz.t; o.getObjectByName('gem')!.rotation.y = t * 2;
      } else if (hz.kind === 'rune') {
        const on = !(hz.k! > 0);
        o.children.forEach((c, n) => { ((c as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = (n ? 0.9 : 0.3) * (on ? 0.75 + Math.sin(t * 4) * 0.25 : 0.2); });
        o.children[2].rotation.z = t;
      } else if (hz.kind === 'portal') {
        const v = o.getObjectByName('veil') as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>, on = !(hz.k! > 0);
        v.material.opacity = on ? 0.45 + Math.sin(t * 3) * 0.15 : 0.12; v.material.transparent = true;
        if (dt > 0 && on && Math.random() < 0.2) this.spellFx.P({ tex: 'spark_05', p: V3(wx(hz.x) + (Math.random() - 0.5) * 1.2, o.position.y + 0.2, wz(hz.y) + (Math.random() - 0.5) * 1.2), v: V3(0, 1.4, 0), c: this.theme.name.startsWith('Solar') ? 0xffb84a : 0x7de8ff, s0: 0.2, s1: 0, life: 0.7 });
      } else if (hz.kind === 'tide') {
        // seco: quase some; subindo: pisca; cheio: azul forte
        const w = o.getObjectByName('water') as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
        w.material.opacity = hz.t < 5 ? 0.08 : hz.t < 6.5 ? 0.15 + ((hz.t - 5) / 1.5) * 0.25 + Math.sin(t * 12) * 0.08 : 0.6 + Math.sin(t * 2) * 0.05;
      } else if (hz.kind === 'cannon') {
        const gun = o.getObjectByName('gun')!;
        gun.rotation.y = lerpAngle(gun.rotation.y, -hz.dir!, Math.min(1, dt * 8));
      } else if (hz.kind === 'star') {
        const on = hz.k! >= 0, wave = o.getObjectByName('wave')!, warn = o.getObjectByName('warn') as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
        const charge = !on && hz.t < 1.2 ? 1 - hz.t / 1.2 : 0;
        wave.visible = on; if (on) { const R = Math.max(0.05, hz.k! * 2); wave.scale.set(R, R, 1); }
        warn.material.opacity = on ? 0.18 : charge * 0.4 * (0.6 + Math.sin(t * 20) * 0.4);
        const gem = o.getObjectByName('gem') as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
        gem.material.emissiveIntensity = 0.8 + charge * 3 + (on ? 1.5 : 0); gem.rotation.y = t * 0.6;
        if (dt > 0 && Math.random() < 0.05 + charge * 0.6) this.spellFx.P({ tex: 'spark_05', p: V3(wx(hz.x) + (Math.random() - 0.5) * 1.2, o.position.y + 0.5 + Math.random() * 2.5, wz(hz.y) + (Math.random() - 0.5) * 1.2), v: V3(0, 0.6 + charge * 2, 0), c: Math.random() < 0.5 ? 0xb08cff : 0x8fd8ff, s0: 0.22, s1: 0, life: 0.6 });
      } else if (hz.kind === 'shard') {
        o.visible = hz.t <= 0;
        const gem = o.getObjectByName('gem')!; gem.rotation.y = t * 2; gem.position.y = 0.7 + Math.sin(t * 3) * 0.12;
        if (hz.k! < 2) o.visible = o.visible && Math.sin(t * 18) > -0.3; // piscando antes de sumir
      } else if (hz.kind === 'cart') {
        const c = o.getObjectByName('cart')!;
        c.position.set(wx(hz.x), heightAt(hz.floor, hz.x, hz.y) + 0.06, wz(hz.y));
        if (dt > 0 && hz.t <= 0 && Math.random() < 0.5) this.spellFx.P({ tex: 'spark_05', p: c.position.clone().add(V3((Math.random() - 0.5) * 0.8, 0.15, (Math.random() - 0.5) * 0.8)), v: V3((Math.random() - 0.5) * 2, 1.2, (Math.random() - 0.5) * 2), c: 0xffc060, s0: 0.2, s1: 0, life: 0.3 });
      }
    }
    for (const [id, o] of this.hazMeshes) if (!hazIds.has(id)) { o.removeFromParent(); o.traverse(q => { const k = q as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; k.geometry?.dispose(); if (k.material?.map !== this.softTexC) k.material?.map?.dispose(); }); this.hazMeshes.delete(id); }
    for (const d of this.hazDrops) { d.t += dt; const k = Math.min(1, d.t / d.T); d.o.position.y = d.y + (1 - k * k) * 14 + 0.5; d.o.rotation.y += dt * 3; }
    this.hazDrops = this.hazDrops.filter(d => { if (d.t < d.T) return true; d.o.removeFromParent(); return false; });

    // emboscadas: marca fraca no chão enquanto armada; grades de luz em volta do cômodo durante a luta
    const ambIds = new Set<number>();
    for (const a of s.ambush ?? []) {
      if (a.st === 2 || Math.abs(a.floor - p.floor) > 0) continue;
      ambIds.add(a.id);
      let v = this.ambMeshes.get(a.id);
      if (!v) {
        const g = new THREE.Group(), h = heightAt(a.floor, a.cx, a.cy);
        const mat = new THREE.MeshBasicMaterial({ color: 0xffc860, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
        const ring = new THREE.Mesh(new THREE.RingGeometry(1.5, 1.72, 40), mat.clone());
        ring.rotation.x = -Math.PI / 2; ring.position.set(wx(a.cx), h + 0.06, wz(a.cy));
        const bars = new THREE.Group(), W = a.x1 - a.x0, D = a.y1 - a.y0, mx = wx((a.x0 + a.x1) / 2), mz = wz((a.y0 + a.y1) / 2);
        const sx = Math.abs(wx(a.x1) - wx(a.x0)) || W, sz = Math.abs(wz(a.y1) - wz(a.y0)) || D;
        for (const [px, pz, w, d] of [[mx, wz(a.y0), sx, 0.08], [mx, wz(a.y1), sx, 0.08], [wx(a.x0), mz, 0.08, sz], [wx(a.x1), mz, 0.08, sz]] as const)
          for (const y of [0.35, 0.9, 1.45]) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, 0.07, d), mat); b.position.set(px, h + y, pz); bars.add(b); }
        g.add(ring, bars); this.scene.add(g);
        v = { g, ring, bars }; this.ambMeshes.set(a.id, v);
      }
      v.bars.visible = a.st === 1;
      (v.ring.material as THREE.MeshBasicMaterial).opacity = a.st === 1 ? 0.7 : 0.16 + Math.sin(t * 2) * 0.06;
      v.ring.rotation.z = t * 0.4;
    }
    for (const [id, v] of this.ambMeshes) if (!ambIds.has(id)) { v.g.removeFromParent(); v.g.traverse(o => (o as THREE.Mesh).geometry?.dispose()); this.ambMeshes.delete(id); }

    // cristais
    const gemIds = new Set<number>();
    for (const gm of s.gems) {
      gemIds.add(gm.id);
      let m = this.gemMeshes.get(gm.id);
      if (!m) { m = new THREE.Mesh(this.geo.gem, this.mat.gem); m.scale.set(1, 1.5, 1); m.castShadow = true; this.scene.add(m); this.gemMeshes.set(gm.id, m); }
      m.position.set(wx(gm.x), heightAt(gm.floor, gm.x, gm.y) + 0.55 + Math.sin(gm.phase * 4) * 0.12, wz(gm.y));
      m.rotation.y = gm.phase * 3;
    }
    for (const [id, m] of this.gemMeshes) if (!gemIds.has(id)) { m.removeFromParent(); this.gemMeshes.delete(id); }

    // luzes: as mais próximas do mago. Cada luz fica presa à sua tocha enquanto ela continua entre as
    // mais próximas e acende/apaga devagar ao trocar; antes a lista era reordenada a cada quadro e as
    // luzes pulavam de tocha em tocha (o brilho no chão e o reflexo piscavam ao andar).
    const pp = new THREE.Vector3(wx(p.x), ph, wz(p.y));
    lightSpots.sort((a, b) => a.distanceToSquared(pp) - b.distanceToSquared(pp));
    const want = new Set(lightSpots.slice(0, this.lightPool.length));
    const fade = Math.min(1, (dt || 0.016) * 4);
    for (const sl of this.lightSlots) {
      if (sl.spot && want.has(sl.spot)) { sl.w = Math.min(1, sl.w + fade); want.delete(sl.spot); } else { sl.w = Math.max(0, sl.w - fade); if (sl.w === 0) sl.spot = null; }
    }
    for (const sp of want) {
      const sl = this.lightSlots.find(x => !x.spot);
      if (!sl) break;
      sl.spot = sp; sl.w = 0; sl.color = this.mood ? torchColorAt(this.mood, sp) : this.theme.lightColor;
    }
    this.lightPool.forEach((l, i) => {
      const sl = this.lightSlots[i];
      if (!sl.spot) { l.intensity = 0; return; }
      l.position.copy(sl.spot);
      l.color.setHex(sl.color);
      const w = sl.w * sl.w * (3 - 2 * sl.w);
      l.intensity = w * (16 + Math.sin(t * 9 + i * 2) * 2 + Math.sin(t * 23 + i) * 1.5) * (this.mood?.torchPower ?? 1);
    });

    // câmera e sol seguem o mago (com um pouco de antecipação para cima)
    const look = pp.clone().add(new THREE.Vector3(-0.8, 1, -0.8));
    this.camTarget.lerp(look, 1 - Math.pow(0.0015, dt || 0.016));
    const cam = this.camTarget.clone();
    if (this.shakeT > 0) {
      this.shakeT -= dt;
      const a = this.shakeA * (this.shakeT / 0.25);
      cam.add(new THREE.Vector3((Math.random() - 0.5) * a, (Math.random() - 0.5) * a, (Math.random() - 0.5) * a));
      if (this.shakeT <= 0) this.shakeA = 0;
    }
    this.camera.position.copy(cam).add(CAM_OFF);
    this.camera.lookAt(cam);
    this.sun.position.copy(this.camTarget).add(new THREE.Vector3(10, 22, 7));
    this.sun.target.position.copy(this.camTarget);
    this.side.position.copy(this.camTarget).add(new THREE.Vector3(-5, 7, 16));
    this.side.target.position.copy(this.camTarget);
  }

  private makeMonsterActor(m: Monster): Actor {
    const th = themeOf(this.state.stage);
    const sl = m.boss ? undefined : th.slots[m.pk ?? m.kind];
    // pintura do ateliê: cores da textura trocadas uma a uma (sem tinta multiplicada por cima)
    const paint = m.boss ? th.boss.paint : sl?.paint;
    const tint = paint ? undefined : m.boss ? th.boss.tint : sl?.tint ?? th.monsterTints[m.model] ?? th.monsterTint ?? (th.monsterGlow != null ? 0xffffff : undefined);
    const a = new Actor(m.model, {
      tint, emissive: paint ? undefined : m.boss ? new THREE.Color(tint).multiplyScalar(0.25).getHex() : th.monsterGlow ?? undefined,
      scale: m.scale, weapons: WEAPONS[m.model],
    });
    if (!m.boss && !m.mini) a.addHpBar(m.elite || m.nest ? 2 : 1.3, m.elite ? 0xffd36b : HPBAR[m.kind] ?? 0x7dff6a, (m.nest ? 2.1 : 2.9) * m.scale);
    if (paint) {
      const temOlhos = paintModel(a.rig.root, paint);
      if (paint.olhos && !temOlhos) glowEyes(a.rig.root, new THREE.Color(paint.olhos.cor).getHex());
    } else {
      if (sl?.glow) glowParts(a.rig.root, sl.glow.color, sl.glow.parts);
      if (sl?.eyes != null) glowEyes(a.rig.root, sl.eyes);
    }
    return a;
  }

  /** Segundo mago (co-op): mesmo boneco, barra de vida verde e brilho quando caído. */
  /** Clipe do golpe da classe que deve tocar agora (null = nenhum golpe). */
  private heroClip(p: Player, pa = this.player, lastCast = this.playerCastId): { name: string; speed: number; restart: boolean } | null {
    if (!p.act || p.dead || !pa) return null;
    const mv = allMoves(p)[p.act.i];
    const clips = mv.clips.filter(c => pa.rig.actions[c]);
    if (!clips.length) return null;
    const durs = clips.map(c => pa.rig.actions[c].getClip().duration);
    const total = durs.reduce((a, b) => a + b, 0);
    // rápido o bastante para o golpe acertar no tempo do jogo, sem ficar frenético
    const speed = Math.min(3.2, Math.max(1, total / (p.act.dur * 1.5)));
    let acc = 0, k = 0;
    const el = p.act.t * speed;
    for (; k < clips.length - 1; k++) { if (el < acc + durs[k]) break; acc += durs[k]; }
    const fresh = p.castId !== lastCast;
    const restart = fresh || (k > 0 && clips[k] === clips[k - 1] && el - acc < 0.06);
    if (pa === this.player) this.actClip = clips[k]; else this.allyActClip = clips[k];
    return { name: clips[k], speed, restart };
  }

  /**
   * Golpe com a animação de efeitos da demo de classes. Escolhe o inimigo atacado (o mais
   * perto da mira; senão o ponto da mira) e os vizinhos dele. false = a demo não tem este golpe.
   */
  private demoMove(p: Player, mine: boolean, e: { i: number; mtype: string; x: number; y: number; ax: number; ay: number; dur: number }) {
    const mv = allMoves(p)[e.i];
    const type = mv?.kind ?? e.mtype;
    (window as unknown as { __lastDemo?: string }).__lastDemo = `${type}:${this.demoFx.handles(type) ? 'demo' : 'jogo'}`;
    if (!mv || !this.demoFx.handles(type)) return false;
    const hero = mine ? this.hero : this.allyHero, actor = mine ? this.player : this.allyActor;
    if (!actor) return false;
    const s = this.state, alive = s.monsters.filter(m => m.floor === p.floor && m.deadT <= 0 && m.hp > 0);
    const near = (x: number, y: number, r: number) => alive.filter(m => Math.hypot(m.x - x, m.y - y) <= r).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y));
    const reach = isMelee(p.cls) && !['arrow', 'throw', 'proj', 'turret', 'bomb'].includes(mv.type) ? 3 : 9;
    const m = near(e.ax, e.ay, 3).find(q => Math.hypot(q.x - p.x, q.y - p.y) <= reach) ?? near(p.x, p.y, reach)[0];
    let tx = e.ax, ty = e.ay;
    if (m) { tx = m.x; ty = m.y; }
    else {
      // sem inimigo: o ponto da mira, a no máximo 5,4 m (distância da demo para magia) ou 1,7 m (corpo a corpo)
      const d = Math.hypot(tx - p.x, ty - p.y), max = isMelee(p.cls) ? 1.7 : 5.4;
      if (d > max || d < 0.5) { const a = d < 0.5 ? p.face : Math.atan2(ty - p.y, tx - p.x); tx = p.x + Math.cos(a) * max; ty = p.y + Math.sin(a) * max; }
    }
    let follow = m ? this.actors.get(m.id)?.root ?? null : null, start: THREE.Vector3 | undefined, end: THREE.Vector3 | undefined, home: THREE.Vector3 | undefined;
    // golpes que deslocam o herói: o caminho da demo termina onde o jogo vai pô-lo (ponto final F);
    // o alvo da demo fica a uma distância fixa de F, a mesma que a demo usa (spot(d) e afins)
    const c = DEMO_END[type], ground0 = heightAt(p.floor, p.x, p.y);
    if (c !== undefined) {
      const F = type === 'dash' ? { x: p.x, y: p.y } : moveEnd(s, p, e.i, e.ax, e.ay);
      const L = F ? Math.hypot(F.x - e.x, F.y - e.y) : 0;
      if (F && L > 0.1) {
        const ux = (F.x - e.x) / L, uy = (F.y - e.y) / L;
        // quem passa do alvo (Atravessar, Passo do vento): se o jogo encurtou o caminho (parede), o alvo fica no meio dele
        const k = c < 0 && type !== 'backthrow' ? -Math.min(-c / CELL, L * 0.6) : c / CELL;
        tx = F.x + ux * k; ty = F.y + uy * k; follow = null;
        start = this.v(e.x, e.y, heightAt(p.floor, e.x, e.y));
        end = this.v(F.x, F.y, heightAt(p.floor, F.x, F.y));
        // de onde a demo acha que o herói vem: o início, ou (no recuo, que começa no alvo) um passo para trás
        const away = Math.hypot(e.x - tx, e.y - ty) > 0.1;
        home = away ? start.clone() : this.v(tx + ux, ty + uy, ground0);
      }
    }
    const ground = heightAt(p.floor, p.x, p.y);
    const foes = (m ? near(m.x, m.y, 4.5).filter(q => q !== m) : near(tx, ty, 4.5)).slice(0, 3).map(q => ({ root: this.actors.get(q.id)?.root ?? new THREE.Object3D(), pos: this.v(q.x, q.y, ground) }));
    // mesma velocidade de clipe que o herói usa (heroClip): a demo cronometra pelos clipes
    const durs = mv.clips.map(c => actor.rig.actions[c]?.getClip().duration ?? 1);
    const total = durs.reduce((a, b) => a + b, 0), speed = Math.min(3.2, Math.max(1, total / (e.dur * 1.5)));
    const ok = this.demoFx.run({
      type, cls: p.cls ?? 'mago', school: p.school, wolf: !!p.wolf, total: total / speed, d0: durs[0] / speed,
      hero: actor.root, hand: side => hero ? hero.hand(side) : actor.root.position.clone().setY(actor.root.position.y + 1.2),
      ground, target: this.v(tx, ty, ground), follow, foes, chi: p.chi ?? 0, start, end, home,
    });
    if (ok) {
      // o acerto acontece depois, com o castId de agora
      this.demoCasts.add(p.castId * 2 + (p === s.player ? 0 : 1));
      if (this.demoCasts.size > 24) this.demoCasts.delete(this.demoCasts.values().next().value!);
    }
    return ok;
  }

  /** Relíquia com o efeito da demo de relíquias (objeto sobre a cabeça + poder no grupo). O dano já foi marcado no sim. */
  private demoRelic(e: Extract<GameEvent, { type: 'relic' }>, mine: boolean) {
    const s = this.state, p = mine ? s.player : s.ally;
    const hero = mine ? this.hero : this.allyHero, actor = mine ? this.player : this.allyActor;
    if (!p || !actor) return;
    const ground = e.h, mon = (id: number) => s.monsters.find(m => m.id === id);
    const foes = e.foes.map(mon).filter((m): m is Monster => !!m).map(q => ({ root: this.actors.get(q.id)?.root ?? new THREE.Object3D(), pos: this.v(q.x, q.y, ground) }));
    if (e.id === 'escudo' && mine) this.domeT = 3.4;
    this.demoFx.relic(e.id, {
      type: 'relic', cls: p.cls ?? 'mago', school: p.school, wolf: false, total: 4, d0: 0,
      hero: actor.root, hand: side => hero ? hero.hand(side) : actor.root.position.clone().setY(actor.root.position.y + 1.2),
      ground, target: this.v(e.tx, e.ty, ground), follow: e.tid !== undefined ? this.actors.get(e.tid)?.root ?? null : null, foes, chi: 0,
    });
  }

  /** Contexto dos efeitos de golpe para o herói desta tela. */
  private moveCtx(mine: boolean): MoveCtx {
    const s = this.state;
    const p = mine ? s.player : s.ally!;
    const hero = mine ? this.hero : this.allyHero;
    const actor = mine ? this.player : this.allyActor;
    return {
      fx: this.spellFx, scene: this.scene, school: p.school,
      hand: side => hero ? hero.hand(side) : (actor ? actor.root.position.clone().add(V3(0, 1.3, 0)) : V3()),
      body: () => (actor ? actor.root.position.clone() : this.v(p.x, p.y, heightAt(p.floor, p.x, p.y))),
      shake: k => this.shake(k),
      pulse: t => hero?.pulse(t),
    };
  }

  private moveSides(p: Player): ('r' | 'l')[] {
    const c = p.cls ?? 'mago';
    return c === 'ladino' ? ['r', 'l'] : c === 'patrulheiro' ? ['l'] : ['r'];
  }

  private syncAlly(dt: number) {
    const a = this.state.ally;
    if (!a) { if (this.allyActor) { this.allyHero?.dispose(); this.allyActor.dispose(); this.allyActor = null; this.allyHero = null; this.allyHand = null; } return; }
    if (!this.allyActor) {
      // parceiro com a própria classe, escola (cores e aura) e golpes
      const cls = a.cls ?? 'mago';
      if (!heroReady(cls)) { loadHero(cls); return; }
      this.allyHero = new Hero(cls, a.school);
      this.allyActor = this.allyHero.actor;
      this.allyActor.addHpBar(1, 0x5fe08a, 3.3);
      this.scene.add(this.allyActor.root);
      this.allyCastId = a.castId;
    }
    const aa = this.allyActor;
    const h = heightAt(a.floor, a.x, a.y);
    aa.root.position.set(wx(a.x), h, wz(a.y));
    aa.root.rotation.y = lerpAngle(aa.root.rotation.y, Math.atan2(Math.cos(a.face), Math.sin(a.face)), Math.min(1, dt * 18));
    const clip = this.heroClip(a, aa, this.allyCastId);
    if (this.broomFx.ride(a, aa, h, dt)) { /* no ar, na vassoura */ }
    else if (a.dead) aa.play('Death_A', { once: true });
    else if (clip) aa.play(clip.name, { once: true, speed: clip.speed, restart: clip.restart, fade: 0.08 });
    else if (a.dashT > 0) aa.play('Dodge_Forward', { once: true, speed: 1.6 });
    else if (this.allyActClip && !a.moving && aa.currentName === this.allyActClip && aa.current?.isRunning()) { /* termina o golpe */ }
    else if (a.castT > 0 && (!a.moving || isMelee(a.cls))) aa.play(basicClip(a), { once: true, speed: basicSpeed(a), restart: a.castId !== this.allyCastId, fade: 0.08 });
    else if (a.moving) aa.play('Running_A', { speed: 1.35 * a.stats.speedMul * (a.slowT > 0 ? 0.55 : 1) });
    else aa.play('Idle');
    this.allyCastId = a.castId;
    aa.setHp(a.hp / a.maxHp, !a.dead);
    if (this.allyHero) { this.allyHero.hideWeapon('r', !!a.wDrop || (a.wOut ?? 0) > 0); this.allyHero.update(dt); } else aa.update(dt);
    const me = this.state.player;
    // quem caiu brilha; o parceiro ao lado acende o anel de reerguer
    const downed = a.dead ? a : me.dead ? me : null;
    if (downed && Math.random() < 0.5) {
      const ang = Math.random() * Math.PI * 2, k = (downed.reviveT ?? 0) / REVIVE_TIME;
      this.particles.trail(new THREE.Vector3(wx(downed.x) + Math.cos(ang) * 1.4, heightAt(downed.floor, downed.x, downed.y) + 0.2 + Math.random() * (0.4 + k * 2), wz(downed.y) + Math.sin(ang) * 1.4), k > 0 ? 0x8af0b5 : 0xff7a8c);
    }
  }

  // ---------------- HUD ----------------
  private minimap: Minimap | null = null;
  private downMsg = false;

  private hud() {
    const s = this.state, p = s.player;
    const f = getFloor(p.floor);
    (this.minimap ??= new Minimap()).draw(s, f, performance.now() / 1000);
    const boss = s.monsters.find(m => m.boss && m.deadT <= 0);
    let objective = '';
    if (s.training) {
      objective = s.training.level ? `Bonecos: ${TRAIN_LEVELS[s.training.level].name}` : 'Bonecos desligados';
    } else if (f.isBoss) {
      objective = s.relicDrop ? `<b style="color:${RELICS[s.relicDrop.id].color}">Pegue a ${RELICS[s.relicDrop.id].name}!</b>` : boss ? `Derrote ${this.theme.boss.name}` : '';
    } else {
      const parts: string[] = [];
      const left = monstersLeft(s);
      if (left) parts.push(`${ui.icon('skull', 14)} Monstros: ${left}`);
      const pz = s.puzzles[p.floor];
      if (pz && !pz.solved && f.puzzle) {
        const done = pz.active.filter(Boolean).length, n = pz.active.length;
        const label = pz.kind === 'plates' ? 'Placas' : pz.kind === 'timed' ? 'Placas rápidas' : pz.kind === 'sequence' ? 'Runas em ordem' : pz.kind === 'alavanca' ? 'Alavanca' : pz.kind === 'braseiros' ? 'Braseiros' : pz.kind === 'bloco' ? 'Bloco na placa' : pz.kind === 'dupla' ? 'Placa dupla' : pz.kind === 'parede' ? (pz.who != null ? 'Leve o barril ao entulho' : 'Entulho') : 'Cristais';
        parts.push(`${ui.icon('puzzle', 14)} ${label}: ${done}/${n}${(pz.kind === 'timed' || pz.kind === 'dupla' || pz.kind === 'braseiros') && pz.timer > 0 ? ` · ${pz.timer.toFixed(1)}s` : ''}${pz.kind === 'sequence' && pz.showT > 0 ? ' · observe…' : ''}`);
      }
      objective = s.openStairs > p.floor ? `<b class="ok">${ui.icon('arrow-up', 14, 2.25)} Escada aberta! Suba</b>` : parts.join(' &nbsp;·&nbsp; ');
    }
    const dg = allMoves(p)[DODGE_I];
    const slots = [{ icon: dg.icon, key: this.pad.active ? this.keyName('Space', '') : this.isTouch ? 'ESQUIVA' : 'ESPAÇO', code: 'Space', color: '#e8eefc', frac: Math.max(0, Math.min(1, 1 - (p.mcd?.[DODGE_I] ?? 0) / MOVE_INFO.dodge.cd)) }];
    const kit = heroKit(p), css = SCHOOLS[p.school].css;
    kit.forEach((mv: Move, i: number) => slots.push({ icon: mv.icon, key: this.pad.active ? this.keyName('Digit' + (i + 1), '') : this.isTouch ? '' : String(i + 1), code: 'Digit' + (i + 1), color: mv.type === 'heal' ? '#7dff9a' : css, frac: Math.max(0, Math.min(1, 1 - (p.mcd?.[i] ?? 0) / MOVE_INFO[mv.type].cd)) }));
    const icons = ui.RELIC_ICON;
    const eq = equippedRelics(s);
    for (const r of eq) {
      const info = RELICS[r], key = RELIC_KEYS[eq.indexOf(r)];
      const frac = r === 'tempo' ? 1 - this.timeCd / this.timeCooldown() : 1 - (p.cds[r] ?? 0) / (info.cooldown * (p.stats.relicCdMul[r] ?? 1));
      slots.push({ icon: icons[r], key: this.pad.active ? this.keyName('Key' + key, '') : this.isTouch ? '' : key, code: 'Key' + key, color: info.color, frac: Math.max(0, Math.min(1, frac)) });
    }
    if (s.ally) {
      const a = s.ally;
      coopui.partnerHud({ name: `${this.partnerNick ? `${this.partnerNick} · ` : ''}${CLASSES[a.cls ?? 'mago'].name} · ${SCHOOLS[a.school].name}`, school: a.school, hp: a.hp, maxHp: a.maxHp, dead: a.dead, revive: (a.reviveT ?? 0) / REVIVE_TIME, floorDiff: a.floor - p.floor, code: this.net?.code ?? '' });
      if (p.dead && this.mode === 'play' && (this.isGuest ? this.hostMode === 'play' : true)) ui.centerMsg(`Você caiu\n${p.reviveT ? `Reerguendo ${Math.round((p.reviveT / REVIVE_TIME) * 100)}%` : 'Espere o parceiro chegar perto'}`, '#ffb0bd');
      else if (this.mode === 'play' && this.downMsg && (!this.isGuest || this.hostMode === 'play')) ui.centerMsg('');
      this.downMsg = p.dead;
    } else coopui.partnerHud(null);
    ui.updateHud({
      hp: p.hp, maxHp: p.maxHp, lives: s.training ? undefined : livesOf(s),
      where: s.training ? 'Sala de treinamento' : `${this.theme.name} · ${f.isBoss ? 'Chefão' : `Andar ${p.floor + 1} de ${levelsInStage(s.stage)}`}`,
      objective, score: s.score, best: this.best, crystals: p.crystals,
      canBuy: this.upgrades(p.school).some(u => upgradeCost(p.up[u.id] ?? 0) <= p.crystals),
      boss: boss ? { name: `${boss.boss!.name}${boss.boss!.shieldT > 0 ? ' (protegido)' : ''}`, frac: boss.hp / boss.maxHp } : null,
      slots, relics: s.relics, equip: eq, canEquip: !!s.training,
      status: ([['slowT', 'lento'], ['poisonT', 'veneno'], ['burnT', 'queimar'], ['darkT', 'escuro'], ['markT', 'marca'], ['lagT', 'atraso']] as const)
        .filter(([k]) => (p[k] ?? 0) > 0).map(([, fx]) => fx as string)
        .concat((p.stunT ?? 0) > 0 ? [(p.iceT ?? 0) > 0 ? 'gelo' : (p.holdT ?? 0) > 0 ? 'raiz' : 'choque'] : [])
        .map(fx => ({ name: AFFLICT_NAME[fx], color: '#' + AFFLICT_COLOR[fx].toString(16).padStart(6, '0') })),
      dark: p.dead ? 0 : Math.min(1, (p.darkT ?? 0) / 0.4),
      res: p.cls === 'monge' ? { label: 'Chi', v: p.chi ?? 0, max: 5, dots: true } : p.cls === 'licantropo' ? { label: p.wolf ? 'Fúria · lobo' : 'Fúria', v: p.fury ?? 0, max: 100 } : undefined,
    });
  }
}

/** Comando parado (menus, ou o mago ainda não chegou). */
function idleInput(busy = false): Input {
  return { moveX: 0, moveY: 0, fire: false, aimX: 0, aimY: 0, relic: {}, busy };
}

function lerpAngle(a: number, b: number, k: number) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * k;
}

export { key, MONSTERS };
