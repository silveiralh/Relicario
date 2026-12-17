#!/usr/bin/env python3
"""
Gera src/demofx/engine.js a partir da demo de classes (index.html).

A demo tem uma animação feita à mão para cada tipo de golpe (RUN[tipo]). Em vez de
reescrever tudo, este script copia o código de efeitos da demo como está e troca só
o que depende da página da demo (DOM, câmera, cena, boneco de teste, modelos) por
ganchos que o jogo fornece (api). Rodar de novo sempre que a demo mudar:

    python3 tools/demofx/build_engine.py /mnt/project-files/visual/classes/index.html
"""
import re
import sys
from pathlib import Path

src = Path(sys.argv[1] if len(sys.argv) > 1 else '/mnt/project-files/visual/classes/index.html')
out = Path(__file__).resolve().parents[2] / 'src' / 'demofx' / 'engine.js'
L = src.read_text(encoding='utf8').split('\n')


def line(n):
    return L[n - 1]


def find(pred, start=1):
    for i in range(start, len(L) + 1):
        if pred(line(i)):
            return i
    raise SystemExit('trecho não encontrado')


# --- recortes da demo (por marcadores, não por número de linha) ---
d0 = find(lambda s: s.startswith('const SCH=['))
d1 = find(lambda s: s.startswith("$('classes').innerHTML"), d0) - 1
e0 = find(lambda s: s.startswith('const TX={};'))
e1 = find(lambda s: s.startswith('// ícones das habilidades'), e0) - 1

data = L[d0 - 1:d1]
eng = L[e0 - 1:e1]
# elemento da escola no impacto (elemTap/elemPoint/stone), da parte do corpo a corpo da demo: o Uivo usa
i0 = find(lambda s: s.startswith('function elemTap('), e1)
i1 = find(lambda s: s.startswith('function groundWave('), i0) - 1
eng = eng + L[i0 - 1:i1]
text = '\n'.join(eng)

# leitura de personalizações da demo (localStorage da página da demo): o jogo usa as cores padrão
data = [s for s in data if 'localStorage' not in s or s.startswith('let PAL=') or s.startswith('let GLOW=') or s.startswith('let CPAL=')]
data = '\n'.join(data)
data = re.sub(r"try\{[^\n]*?localStorage[^\n]*?\}catch\(e\)\{\}", '', data)

rep = []


def sub(pat, new, count=1, flags=0):
    global text
    n = len(re.findall(pat, text, flags))
    if n == 0:
        raise SystemExit('padrão não encontrado: ' + pat)
    text = re.sub(pat, new, text, count=0 if count == 0 else count, flags=flags)


def drop_line(pred):
    global text
    lines = text.split('\n')
    keep = [s for s in lines if not pred(s)]
    if len(keep) == len(lines):
        raise SystemExit('linha para tirar não encontrada')
    text = '\n'.join(keep)


# texturas: as 16 da Kenney vêm dos PNG do jogo
sub(r"const TX=\{\};const tl=new THREE\.TextureLoader\(\);for\(const k in window\.FX\)\{TX\[k\]=tl\.load\(window\.FX\[k\]\);",
    "const TX={};const tl=new THREE.TextureLoader();for(const k of api.kenney){TX[k]=tl.load(api.texUrl(k));")
# cenário de teste da demo (piso, colunas, tochas): fora
drop_line(lambda s: s.startswith('const tile=GL['))
drop_line(lambda s: s.startswith('put(GL['))
drop_line(lambda s: s.startswith('const torches=[]'))
sub(r"const put=\(g,x,z\)=>\{[^\n]*", "const put=()=>{};")
# boneco alvo e herói: viram procuradores que o jogo move a cada quadro
sub(r"const TPOS=V\([^)]*\);", "const TPOS=V();")
sub(r"const target=actor\(GL\['Skeleton_Minion\.glb'\],TPOS\.x,TPOS\.z\);play\(target,'Idle_A'\);",
    "const target={o:new THREE.Group(),m:{update(){}},acts:{},cur:null,proxy:true};S.add(target.o);")
sub(r"const tmats=\[\];target\.o\.traverse[^\n]*", "const tmats=[];")
# play(): nos procuradores (herói e alvo do jogo) não toca nada, só devolve a duração do clipe
sub(r"function play\(a,n,\{once=false,fade=\.12,done=null\}=\{\}\)\{",
    "function play(a,n,{once=false,fade=.12,done=null}={}){if(a&&a.proxy)return CLIPS[n]?.duration||0;")
# câmera do jogo
text = 'const cam=api.camera;\n' + text
# luzes: usa o conjunto de luzes do jogo (SpellFx.flash), sem acender 6 luzes a mais
sub(r"const LP=\[\];for\(let i=0;i<6;i\+\+\)\{[^\n]*", "const LP=[];")
sub(r"function getL\(c,i,dist\)\{[^\n]*",
    "function getL(c,i,dist){return api.light(c,i,dist)}")
sub(r"const freeL=l=>\{[^\n]*", "const freeL=l=>api.freeLight(l);")
sub(r"function flash\(c,i,p,life=\.4,dist=10\)\{([^\n]*?)const l=getL\(c,i,dist\);l\.position\.copy\(p\);lights\.push\(\{l,i0:i,age:0,life\}\);return l\}",
    r"function flash(c,i,p,life=.4,dist=10){\1api.flash(c,i,p,life,dist);return {position:V(),intensity:0,color:new THREE.Color(),userData:{}}}")
# números de dano da demo: o jogo mostra os dele
sub(r"function floatTxt\(t,p,fc='#7dff9a',sc='#0b2a14'\)\{", "function floatTxt(t,p,fc='#7dff9a',sc='#0b2a14'){return;")
# clearFx e Nova da demo mexem na página: tira o DOM
sub(r"\[\.\.\.\$\('moves'\)\.querySelectorAll\('\.mv'\)\]\.forEach\(b=>b\.setAttribute\('aria-pressed',false\)\);", "")
drop_line(lambda s: s.lstrip().startswith("$('cap').innerHTML='<b>Nova"))
sub(r"if\(window\.__relReset\)window\.__relReset\(\);", "if(ENG.relReset)ENG.relReset();")
sub(r"window\.__relReset=", "ENG.relReset=")
# relíquias da demo: tira só os botões e o painel; as funções de efeito ficam
drop_line(lambda s: s.startswith("$('relics').innerHTML+="))
lines = text.split('\n')
a = next(i for i, x in enumerate(lines) if x.startswith('function doRelic('))
b = next(i for i, x in enumerate(lines) if x.startswith("$('relics').onclick"))
text = '\n'.join(lines[:a] + lines[b + 1:])
# medidor de chi/Fúria da demo: o HUD do jogo mostra
sub(r"const meterEl=document\.createElement\('div'\);[^\n]*", "const meterEl={hidden:true};")
sub(r"function meter\(\)\{", "function meter(){return;")
# chi, Fúria e forma do lobo: o jogo controla o estado e o modelo; a demo só faz o efeito
sub(r"function addChi\(n=1\)\{", "function addChi(n=1){return;")
sub(r"function spendChi\(to\)\{const n=CHI;", "function spendChi(to){const n=api.chi();if(n>0)for(let i=0;i<n;i++)at(i*.04,()=>burst(to(),5,col(),'star_06',2,.3,.3,.05,0));return n;")
sub(r"function setForm\(f,fx=true\)\{if\(FORM===f\)return;FORM=f;const p=hero\.o\.position\.clone\(\),ry=hero\.o\.rotation\.y;makeHero\(cls\);hero\.o\.position\.copy\(p\);hero\.o\.rotation\.y=ry;",
    "function setForm(f,fx=true){if(FORM===f)return;FORM=f;const p=hero.o.position.clone();")
sub(r"function useFury\(n\)\{", "function useFury(n){return;")
# herói: modelo da classe no jogo (clones do Ilusionista etc.)
sub(r"function heroF\(c\)\{return [^\n]*?\}", "function heroF(c){return c.ff&&FORM==='wolf'?'__heroForm':'__hero'}")
# ganchos globais da página viram locais do motor
text = text.replace('window.__tick', 'ENG.tick')
# act(): o herói e o alvo são procuradores sem mixer; quem chama act direto (Uivo) não pode quebrar
text = text.replace("function act(a,n){return a.acts[n]||", "function act(a,n){if(a&&a.proxy)return null;return a.acts[n]||", 1)
assert 'if(a&&a.proxy)return null' in text, 'act() da demo mudou'
# tiro do clique: o projétil da demo (fly) segue o tiro do jogo (follow) e some quando ele acaba
text = text.replace("function task(t0,dur,fn,end){tasks.push({t0:now+t0,dur,fn,end})}", "function task(t0,dur,fn,end){const t={t0:now+t0,dur,fn,end};tasks.push(t);return t}", 1)
text = text.replace("function fly({from,to,dur=.5,arc=.4,mesh=null,size=1,spin=0,z=0,done}){", "function fly({from,to,dur=.5,arc=.4,mesh=null,size=1,spin=0,z=0,done,follow}){", 1)
text = text.replace("task(0,dur,(lt,dt)=>{const k=Math.min(lt/dur,1);const p=from.clone().lerp(to,k);p.y+=Math.sin(k*Math.PI)*arc;", "const TK=task(0,dur,(lt,dt)=>{const k=Math.min(lt/dur,1);let p=from.clone().lerp(to,k);p.y+=Math.sin(k*Math.PI)*arc;if(follow){const q=follow();if(q)p=q;else TK.dur=0}", 1)
assert 'return t}' in text and 'done,follow}' in text and 'const TK=task' in text, 'fly()/task() da demo mudou'
# spot(d): a demo põe o herói numa diagonal fixa da câmera dela; no jogo, na linha herói → alvo
text = text.replace("function spot(d){const dir=V(1,0,-1).normalize();", "function spot(d){const dir=ENG.home?ENG.home.clone().sub(TPOS).setY(0):V(1,0,-1);if(dir.lengthSq()<1e-4)dir.set(1,0,-1);dir.normalize();", 1)
assert 'ENG.home?' in text, 'spot() da demo mudou'
text = re.sub(r"window\.__mv=[^\n]*", '', text)
text = text.replace('window.__bw=', 'ENG.bw=').replace('window.__by', 'ENG.by').replace('window.__EP', 'ENG.EP').replace('window.__crown=', 'ENG.crown=')
# inimigos extras: a demo cria bonecos de teste em volta do alvo; no jogo são os inimigos de verdade por perto
pat_foes = r"\[\[2\.1,\.5\],\[-\.3,-2\.2\],\[-2\.1,1\.3\]\]\.forEach\(\(\[dx,dz\]\)=>\{const q=TPOS\.clone\(\)\.add\(V\(dx,0,dz\)\);const mn=actor\(GL\['Skeleton_Minion\.glb'\],q\.x,q\.z\);mn\.o\.rotation\.y=Math\.atan2\(hero\.o\.position\.x-q\.x,hero\.o\.position\.z-q\.z\);play\(mn,'Idle_A'\);minis\.add\(mn\);foes\.push\(\{a:mn,p:q,own:true\}\)\}\);"
n = len(re.findall(pat_foes, text))
if n != 2:
    raise SystemExit(f'esperava 2 grupos de bonecos extras, achei {n}')
text = re.sub(pat_foes, 'foes.push(...api.foes(3));', text)
sub(r"const cd=TPOS\.clone\(\)\.sub\(h\)\.setY\(0\)\.normalize\(\),cs=V\(-cd\.z,0,cd\.x\);\[\[1\.3,-1\.35\],\[1\.4,1\.35\],\[2\.6,0\]\]\.forEach\(\(\[fw,lat\]\)=>\{[^\n]*?foes\.push\(\{a:mn,p:q,own:true\}\)\}\);",
    "foes.push(...api.foes(3));")
# quarks: o renderizador fica na cena do jogo (as partículas são em coordenadas do mundo)
sub(r"const QB=new BatchedRenderer\(\);S\.add\(QB\);", "const QB=new BatchedRenderer();api.world.add(QB);")
# mão do herói: osso do boneco do jogo (o herói da demo é só um procurador sem ossos)
sub(r"const handP=\(side='r'\)=>\{[^\n]*?return p\};", "const handP=(side='r')=>api.hand(side);")
# relíquias: a cúpula do Escudo e os pulsos acompanham o herói (no jogo ele anda enquanto a cúpula dura)
sub(r"hitT=Math\.max\(0,hitT-dt\*4\);b\.scale", "hitT=Math.max(0,hitT-dt*4);b.position.copy(hero.o.position).setY(1);b.scale")
sub(r"at\(\.14,\(\)=>\{hitT=1;shock\(hp,G,6\.5,\.55,\.6\)", "at(.14,()=>{hitT=1;shock(hero.o.position.clone(),G,6.5,.55,.6)")
sub(r"starPop\(hp\.clone\(\)\.setY\(1\),G,8,5,\.5\)\}\);", "starPop(hero.o.position.clone().setY(1),G,8,5,.5)});")
# o que sobrou de document/$ é erro
left = [m.group(0) for m in re.finditer(r"\$\('\w+'\)|document\.(?!createElement)\w+|window\.__\w+", text)]
if left:
    raise SystemExit('restou dependência da página: ' + ', '.join(sorted(set(left))))

head = """// @ts-nocheck
// GERADO por tools/demofx/build_engine.py a partir da demo de classes. Não editar à mão:
// mude a demo (ou o script) e rode o gerador de novo.
// É o mesmo código de efeitos da demo (sprites, decalques, three.quarks, malhas), com a
// página trocada por ganchos do jogo (api): cena, câmera, luzes, modelos, alvo e inimigos.
import * as THREE from 'three';
import * as SU from 'three/examples/jsm/utils/SkeletonUtils.js';
import {BatchedRenderer,ParticleSystem,RenderMode,ConstantValue,IntervalValue,ColorRange,Vector4 as QV4,Vector3 as QV3,SphereEmitter,ConeEmitter,CircleEmitter,ColorOverLife,SizeOverLife,PiecewiseBezier,Bezier,Gradient,ApplyForce,TurbulenceField,WidthOverLength,RandomQuatGenerator,FrameOverLife,Rotation3DOverLife,RotationOverLife,GridEmitter,PointEmitter,HemisphereEmitter,DonutEmitter,ConstantColor,ColorOverLife as COL2} from 'three.quarks';

export function createDemoFx(api) {
const ENG = {};
let HS = 0; // hitstop da demo: o jogo não congela o mundo
const S = api.scene;
const esc = s => String(s);
const GL = api.GL;
const CLIPS = api.CLIPS;
const stage = { clientWidth: 1, clientHeight: 1 };
"""
tail = """
// ---------- laço (o mesmo da demo, sem render) ----------
function update(dt) {
  now += dt;
  for (let i = tasks.length - 1; i >= 0; i--) { const t = tasks[i]; const lt = now - t.t0; if (lt < 0) continue; try { if (t.fn && lt <= t.dur) t.fn(lt, dt); if (lt >= t.dur) { tasks.splice(i, 1); t.end && t.end(); } } catch (e) { tasks.splice(i, 1); console.warn('demofx', e); } }
  for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.age += dt; const k = p.age / p.life; if (k >= 1) { S.remove(p.s); p.s.material.dispose(); parts.splice(i, 1); continue; }
    const s = p.s0 + (p.s1 - p.s0) * k; p.s.scale.set(s, s, s); p.s.material.opacity = p.hold ? (k < .7 ? 1 : (1 - k) / .3) : p.a0 + (p.a1 - p.a0) * k; if (p.spin) { p.s.rotation.x += p.spin.x * dt; p.s.rotation.y += p.spin.y * dt; p.s.rotation.z += p.spin.z * dt; }
    if (p.decal) { p.s.rotation.z += p.vr * dt; } else { p.v.y -= p.g * dt; p.v.multiplyScalar(Math.max(0, 1 - p.drag * dt)); p.s.position.addScaledVector(p.v, dt); p.s.material.rotation += p.vr * dt; } }
  QB.update(dt); qsys.forEach(ps => { if (!ps.emitter.parent) qsys.delete(ps); });
  UT.value = now; ENG.tick && ENG.tick(dt); minis.forEach(m => m.m.update(dt));
  if (shake > 0) { api.shake(shake); shake = 0; }
}
const DEMO_SCH = { arcano: 'ar', fogo: 'fo', gelo: 'ge', raio: 'ra', sombra: 'so', tempo: 'te', agua: 'ag', natureza: 'na', almas: 'al' };
const DEMO_CLS = { mago: 'mage', cavaleiro: 'knight', barbaro: 'barb', patrulheiro: 'ranger', ladino: 'rogue', druida: 'druid', necromante: 'necro', bruxa: 'witch', guardiao: 'tide', ilusionista: 'illu', monge: 'monk', licantropo: 'lyc', vampiro: 'vamp', engenheiro: 'eng' };
const RANGED = ['proj','beam','summon','nova','heal','throw','arrow','rain','multi','power','shield','minions','bubbles','creep','chain','mirror','swap','decoy','mirrorRing','stakes','bats','reflect','clonedash','chiwave','tidewave','judgment','consecrate','schoolrain','mines','drone','ricochet','shardrain','confuse','clonebomb','boomer','hop','bolt','turret','mortar','smokebomb','meditate','iron','howl','pack','shift','wthrow','palmshot','windstep','vground'];
/**
 * Toca a animação de efeitos da demo de um golpe.
 * o: { type, cls, school, hero (Object3D do herói), target (Vector3 no chão), wolf, total, d0, form }
 */
function run(o) {
  if (!RUN[o.type]) return false;
  const c = CL.find(x => x.k === (DEMO_CLS[o.cls] || 'mage')) || CL[0];
  cls = c; sch = SCH.find(x => x.k === (DEMO_SCH[o.school] || 'ar')) || SCH[1];
  FORM = o.wolf ? 'wolf' : 'man';
  hero = { o: o.hero, m: { update() {} }, acts: {}, cur: null, proxy: true };
  TPOS.copy(o.target).setY(0);
  ENG.home = (o.home || o.hero.position).clone().setY(0);
  target.o.position.copy(TPOS);
  const total = o.total, type = o.type;
  const sides = c.k === 'rogue' || c.k === 'monk' || (c.k === 'lyc' && FORM === 'wolf') ? ['r', 'l'] : c.k === 'ranger' ? ['l'] : ['r'];
  const ranged = RANGED.includes(type);
  if (ranged && type !== 'heal' && type !== 'chain') charge(['arrow', 'rain', 'multi'].includes(type) ? o.d0 : type === 'power' ? o.d0 * 2 : Math.min(total * .45, 1.6), sides[0]);
  if (['slash','slam','spin','combo','kickup','palm','claws','wslash','bite','flurry','chiwave','wspin','wbite'].includes(type)) swing(total * .2, total * .5, sides);
  if (['dash','dodge','leap','through','backthrow'].includes(type)) swing(0, total * .7, sides);
  RUN[type](total, o.d0);
  return true;
}
/** Relíquias: id do jogo → efeito da demo (RFX). Âncora, Engrenagem e Véu o jogo desenha (o poder segue o herói ou os inimigos). */
const REL_FX = { escudo: 'esc', passo: 'passo', brasa: 'brasa', gelo: 'gelo', ampulheta: 'amp', raizes: 'sem', ancora: 'anc', engrenagem: 'eng', fantasma: 'veu' };
const REL_OWN = ['anc', 'eng', 'veu'];
/**
 * Toca a relíquia como na demo: a relíquia aparece sobre a cabeça e o poder pega o grupo.
 * o: { id, cls, hero, target } (inimigos extras vêm de api.foes)
 */
function relic(o) {
  const fx = REL_FX[o.id], r = REL.find(x => x.fx === fx);
  if (!r) return false;
  cls = CL.find(x => x.k === (DEMO_CLS[o.cls] || 'mage')) || CL[0];
  sch = SCH.find(x => x.k === r.s) || sch;
  FORM = 'man';
  ENG.home = null; // spot() volta à direção da demo nas relíquias
  hero = { o: o.hero, m: { update() {} }, acts: {}, cur: null, proxy: true };
  TPOS.copy(o.target).setY(0);
  target.o.position.copy(TPOS);
  relicShow(r, 3.9);
  if (REL_OWN.includes(fx)) relicCast(r.c); else RFX[fx]();
  return true;
}
/** Tiro do clique: o projétil da escola da demo, preso ao tiro do jogo (o(follow) devolve a posição, ou null quando acaba). */
function shot(o) {
  cls = CL.find(x => x.k === (DEMO_CLS[o.cls] || 'mage')) || CL[0];
  sch = SCH.find(x => x.k === (DEMO_SCH[o.school] || 'ar')) || SCH[1];
  fly({ from: o.from, to: o.to, dur: o.dur, arc: 0, size: o.size || .7, follow: o.follow });
  return true;
}
function setLite(on) { LITE = !!on; }
return { run, relic, shot, update, setLite, target, types: () => Object.keys(RUN), dbg: () => ({ now, n: tasks.length, ts: tasks.map(t => +(t.t0 - now).toFixed(2) + '/' + t.dur), hp: hero && hero.o && hero.o.position.toArray() }) };
}
"""
# o laço da demo usa "lights" e "torches"; aqui não há luzes próprias
body = head + data + '\n' + text + tail
# partículas no motor próprio do jogo, no lugar do three.quarks
sys.path.insert(0, str(Path(__file__).resolve().parent))
# cipós/raízes/tentáculos (tendril): normais recalculadas a cada 3 quadros, não em todo quadro
# (medido 17/12: era ~26% da CPU do jogo com Natureza no celular)
for a, b in [('m.castShadow=true;S.add(m);extra.add(m);const ph=rnd(0,6.28);\n const ld=lean', 'm.castShadow=true;S.add(m);extra.add(m);const ph=rnd(0,6.28);let nf=2;\n const ld=lean'), ('  geo.attributes.position.needsUpdate=true;geo.computeVertexNormals();\n  if(VOID', '  geo.attributes.position.needsUpdate=true;if((nf=(nf+1)%3)===0)geo.computeVertexNormals();\n  if(VOID')]:
    assert body.count(a) == 1, a
    body = body.replace(a, b)
from motor_proprio import motor_proprio
body = motor_proprio(body)
out.parent.mkdir(parents=True, exist_ok=True)
out.write_text(body, encoding='utf8')
print('gerado', out, len(body), 'bytes')
