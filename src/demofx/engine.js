// @ts-nocheck
// GERADO por tools/demofx/build_engine.py a partir da demo de classes. Não editar à mão:
// mude a demo (ou o script) e rode o gerador de novo.
// É o mesmo código de efeitos da demo (sprites, decalques, three.quarks, malhas), com a
// página trocada por ganchos do jogo (api): cena, câmera, luzes, modelos, alvo e inimigos.
import * as THREE from 'three';
import * as SU from 'three/examples/jsm/utils/SkeletonUtils.js';
import { BatchedRenderer as Motor, makeSystem, RenderMode, SphereEmitter, ConeEmitter, CircleEmitter } from '../render/particulas';

export function createDemoFx(api) {
const ENG = {};
let HS = 0; // hitstop da demo: o jogo não congela o mundo
const S = api.scene;
const esc = s => String(s);
const GL = api.GL;
const CLIPS = api.CLIPS;
const stage = { clientWidth: 1, clientHeight: 1 };
const SCH=[
 {k:'fi',n:'Sem escola (físico)',c:0xfff4dc},
 {k:'ar',n:'Arcano',c:0x3fe0d0,t:'magic_02'},
 {k:'fo',n:'Fogo',c:0xff7a1e,t:'flame_03'},
 {k:'ge',n:'Gelo',c:0x8fe4ff,t:'flake'},
 {k:'ra',n:'Raio',c:0xbfe6ff,t:'spark_06'},
 {k:'so',n:'Sombra',c:0xa866ff,t:'twirl_02'},
 {k:'te',n:'Tempo',c:0xffcf6e,t:'symbol_02'},
 {k:'ag',n:'Água',c:0x3ab8ff,t:'drop'},
 {k:'na',n:'Natureza',c:0x6fdc5a,t:'leaf'},
 {k:'al',n:'Almas',c:0x2cff5e,t:'skull'}];
// tipo de efeito: proj, beam, summon, nova, slash, slam, spin, arrow, rain, throw, shield, dodge, dash
const CL=[
 {k:'mage',n:'Mago',f:'Mage_M.glb',r:['staff'],esc:'ar',rng:'far',d:'Conjurador de longe. Combina com todas as escolas.',m:[
  ['Projétil mágico','Ranged_Magic_Shoot','proj'],['Canalizar',['Ranged_Magic_Spellcasting','Ranged_Magic_Spellcasting','Ranged_Magic_Spellcasting'],'beam'],['Marca no chão','Ranged_Magic_Summon','summon'],['Explosão ao redor','Ranged_Magic_Raise','nova'],['Esquiva','Dodge_Backward','dodge'],['Cura: Luz restauradora','Ranged_Magic_Spellcasting_Long','heal'],['Prisão em grupo','Ranged_Magic_Raise','bubbles'],['Muralha que avança','Ranged_Magic_Raise','tidewave'],['Chuva da escola','Ranged_Magic_Raise','schoolrain'],['Círculo do mago','Ranged_Magic_Summon','consecrate']]},
 {k:'knight',n:'Cavaleiro',f:'Knight.glb',wpns:[['Espada e escudo',['sword_1handed'],['shield_badge_color']],['Lança e escudo',['spear_B'],['shield_badge_color']]],r:['sword_1handed'],l:['shield_badge_color'],esc:'te',rng:'near',d:'Espada e escudo. Escolas que protegem: Tempo, Gelo.',m:[
  ['Corte diagonal','Melee_1H_Attack_Slice_Diagonal','slash'],['Corte horizontal','Melee_1H_Attack_Slice_Horizontal','slash'],['Golpe com salto','Melee_1H_Attack_Jump_Chop','slam'],['Estocada','Melee_1H_Attack_Stab','slash'],['Ataque com escudo','Melee_Block_Attack','slash'],['Defesa com escudo','Melee_Blocking','shield'],['Bênção','Ranged_Magic_Raise','nova'],['Cura: Oração','Ranged_Magic_Raise','heal'],['Arremessar espada','Throw','tthrow']]},
 {k:'barb',n:'Bárbaro',f:'Barbarian.glb',r:['axe_2handed'],esc:'fo',rng:'near',d:'Machado de duas mãos e golpes em área. Fogo e Raio.',m:[
  ['Machadada','Melee_2H_Attack_Chop','slam'],['Corte largo','Melee_2H_Attack_Slice','slash'],['Giro do machado','Melee_2H_Attack_Spin','axespin'],['Redemoinho de lâminas',Array(5).fill('Melee_2H_Attack_Spinning'),'whirl'],['Estocada','Melee_2H_Attack_Stab','slash'],['Chute','Melee_Unarmed_Attack_Kick','slash'],['Cura: Fôlego de guerra','Use_Item','heal']]},
 {k:'ranger',n:'Patrulheiro',f:'Ranger.glb',l:['bow_withString'],esc:'ge',rng:'far',d:'Arco. A escola vai na flecha: ela deixa o rastro, marca o alvo e toma o chão na chuva de flechas.',m:[
  ['Flecha',['Ranged_Bow_Draw','Ranged_Bow_Release'],'arrow'],['Chuva de flechas',['Ranged_Bow_Draw_Up','Ranged_Bow_Release_Up'],'rain'],['Rolamento para trás','Dodge_Backward','dodge'],['Esquiva lateral','Dodge_Left','dodge'],['Cura: Ervas','Use_Item','heal'],['Tiro triplo',['Ranged_Bow_Draw','Ranged_Bow_Release'],'multi'],['Flecha carregada',['Ranged_Bow_Draw','Ranged_Bow_Aiming_Idle','Ranged_Bow_Release'],'power']]},
 {k:'rogue',n:'Ladino',f:'Rogue_Hooded.glb',r:['dagger'],l:['dagger'],esc:'so',rng:'near',d:'Duas adagas, rápido. Salta, atravessa o alvo e recua atacando.',m:[
  ['Corte duplo','Melee_Dualwield_Attack_Slice','slash'],['Estocada dupla','Melee_Dualwield_Attack_Stab','slash'],['Golpe cruzado','Melee_Dualwield_Attack_Chop','slam'],['Arremessar adaga','Throw','tthrow'],['Avanço','Dodge_Forward','dash'],['Cura: Poção escondida','Use_Item','heal'],['Salto com adagas','Melee_1H_Attack_Jump_Chop','leap'],['Investida cortante',['Dodge_Forward','Melee_Dualwield_Attack_Slice'],'through'],['Leque de adagas',['Dodge_Backward','Throw'],'backthrow']]},
 {k:'druid',n:'Druida',f:'Druid.glb',r:['druid_staff'],esc:'na',rng:'far',d:'Cajado de natureza. Feito para Natureza; Água, Gelo e Raio (tempestade) também combinam.',m:[
  ['Raízes no inimigo','Ranged_Magic_Summon','summon'],['Canalizar',['Ranged_Magic_Spellcasting','Ranged_Magic_Spellcasting','Ranged_Magic_Spellcasting'],'beam'],['Golpe de cajado','Melee_1H_Attack_Chop','slash'],['Onda ao redor','Ranged_Magic_Raise','nova'],['Cura: Rejuvenescer','Ranged_Magic_Summon','heal'],['Prisão em grupo','Ranged_Magic_Raise','bubbles'],['Raízes rastejantes','Ranged_Magic_Summon','creep']]},
 {k:'necro',n:'Necromante',f:'Necromancer.glb',r:['staff'],esc:'so',rng:'far',d:'Mestre dos mortos. Invoca lacaios e, em qualquer escola dele, as magias trazem caveiras e almas na cor da escola.',m:[
  ['Projétil da morte','Ranged_Magic_Shoot','proj'],['Drenar vida','Ranged_Magic_Spellcasting_Long','beam'],['Erguer mortos','Ranged_Magic_Raise','summon'],['Esquiva','Dodge_Right','dodge'],['Cura: Sifão de almas','Ranged_Magic_Spellcasting_Long','heal'],['Invocar lacaios','Ranged_Magic_Raise','minions'],['Prisão em grupo','Ranged_Magic_Raise','bubbles']]},
 {k:'witch',n:'Bruxa',f:'Mage.glb',r:['wand'],esc:'so',rng:'far',d:'Varinha e poções. Sombra, Fogo e Gelo.',m:[
  ['Projétil de feitiço','Ranged_Magic_Shoot','proj'],['Maldição no chão','Ranged_Magic_Summon','summon'],['Poção arremessada','Throw','throw'],['Canalizar','Ranged_Magic_Spellcasting_Long','beam'],['Cura: Poção borbulhante','Use_Item','heal'],['Prisão em grupo','Ranged_Magic_Raise','bubbles'],['Voo na vassoura','Ranged_Magic_Raise','broom'],['Onda de feitiço','Ranged_Magic_Raise','tidewave'],['Círculo de bruxaria','Ranged_Magic_Summon','consecrate'],['Chuva da escola','Ranged_Magic_Raise','schoolrain']]},
 {k:'tide',n:'Guardião',f:'Paladin.glb',alts:[['Paladino de coroa (escolhido)','Paladin.glb']],r:['paladin_hammer'],l:['paladin_shield'],tm:'paladin_hammer',esc:'ra',rng:'near',d:'Guerreiro sagrado de coroa, com martelo e escudo. Segura a linha de frente: empurra, atordoa e protege, e a magia da escola dá a forma de cada golpe.',m:[
  ['Golpe de martelo','Melee_1H_Attack_Chop','slash'],['Investida com escudo','Melee_Block_Attack','shieldbash'],['Martelo do julgamento','Ranged_Magic_Raise','judgment'],['Muralha que avança','Ranged_Magic_Raise','tidewave'],['Chão consagrado','Ranged_Magic_Summon','consecrate'],['Giro do martelo','Melee_2H_Attack_Spinning','spin'],['Corrente de ferro',['Throw','Melee_2H_Attack_Chop'],'chain'],['Bastião','Melee_Blocking','shield'],['Prisão em grupo','Ranged_Magic_Raise','bubbles'],['Cura: Bênção do guardião','Ranged_Magic_Spellcasting_Long','heal']]},
 {k:'illu',n:'Ilusionista',f:'Rogue.glb',wpns:[['Varinha (atual)',['wand']],['Varinha de estrela',['MagicalGirl_Wand']],['Varinha de cristal',['wand_B']],['Espelho de mão',['__mirror']],['Leque de cartas',['__cards']],['Orbe de cristal',['__orb']],['Varinha e livro',['wand'],['spellbook_open']],['Cajado do sábio',['Lorekeeper_Staff']],['Adagas duplas',['dagger'],['dagger']]],r:['wand'],esc:'ar',rng:'far',d:'clones de vidro. Cria cópias que repetem o seu golpe, servem de isca e estouram em cacos de espelho.',m:[
  ['Espelhos gêmeos','Ranged_Magic_Shoot','mirror'],['Troca de lugar','Ranged_Magic_Spellcasting','swap'],['Isca de espelho','Ranged_Magic_Summon','decoy'],['Sala de espelhos','Ranged_Magic_Raise','mirrorRing'],['Projétil ilusório','Ranged_Magic_Shoot','proj'],['Espelho que rebate','Ranged_Magic_Spellcasting','reflect'],['Dança dos clones','Ranged_Magic_Raise','clonedash'],['Chuva de cacos','Ranged_Magic_Raise','shardrain'],['Confusão','Ranged_Magic_Spellcasting','confuse'],['Clone explosivo','Ranged_Magic_Summon','clonebomb'],['Prisão em grupo','Ranged_Magic_Raise','bubbles'],['Cura: Reflexo restaurador','Ranged_Magic_Spellcasting_Long','heal']]},
 {k:'monk',n:'Monge',f:'Ninja.glb',esc:'fo',rng:'near',d:'chi em combo. Luta de mãos vazias; cada golpe que acerta junta 1 orbe de chi (até 5) e a Palma do dragão gasta todos de uma vez: quanto mais chi, maior o golpe.',m:[
  ['Chute ascendente','Melee_Unarmed_Attack_Kick','kickup'],['Passo do vento','Dodge_Forward','windstep'],['Palma do dragão (gasta o chi)','Melee_Unarmed_Attack_Punch_A','palm'],['Cura: Meditação (+1 chi)','Ranged_Magic_Spellcasting_Long','meditate'],['Cem palmas (+2 chi)',['Melee_Unarmed_Attack_Punch_A','Melee_Unarmed_Attack_Punch_A'],'flurry'],['Onda de chi','Melee_Unarmed_Attack_Punch_A','chiwave'],['Postura de ferro','Melee_Blocking','iron'],['Chute giratório','Melee_Unarmed_Attack_Kick','spinkick'],['Salto do tigre','Melee_1H_Attack_Jump_Chop','tiger'],['Palmas à distância',['Melee_Unarmed_Attack_Punch_A','Melee_Unarmed_Attack_Punch_A','Melee_Unarmed_Attack_Punch_A'],'palmshot']]},
 {k:'lyc',n:'Licantropo',f:'Werewolf_Man.glb',ff:'Werewolf_Wolf.glb',r:['ww_axe'],esc:'so',rng:'near',d:'transformação. Humano com machado enche a Fúria; vira lobisomem com golpes mais fortes que gastam Fúria, e volta a humano quando ela acaba.',m:[
  ['Machadada (humano)','Melee_1H_Attack_Chop','wslash'],['Arremessar machado (humano)','Throw','wthrow'],['Transformar','Ranged_Magic_Raise','shift'],['Garras (lobo)','Melee_Dualwield_Attack_Slice','claws'],['Uivo do medo (lobo)','Ranged_Magic_Raise','howl'],['Bote (lobo)','Melee_1H_Attack_Jump_Chop','pounce'],['Cura: Luz da lua','Ranged_Magic_Spellcasting_Long','heal'],['Rasgo giratório (lobo)','Melee_2H_Attack_Spin','wspin'],['Mordida que cura (lobo)','Melee_1H_Attack_Stab','wbite'],['Chamar a matilha (lobo)','Ranged_Magic_Raise','pack'],['Machado bumerangue (humano)','Throw','boomer'],['Frenesi (lobo)','Melee_Dualwield_Attack_Slice','frenzy'],['Salto entre presas (lobo)','Melee_1H_Attack_Jump_Chop','hop']]},
 {k:'vamp',n:'Vampiro',f:'Vampire.glb',esc:'so',rng:'far',d:'sangue. Escolas: Arcano, Sombra, Almas e Raio. Mordida, morcegos e névoa são dele em qualquer escola; os golpes de magia seguem a forma da escola, puxados para o vermelho-sangue (na Prisão, bolhas de sangue com fluxos em volta).',m:[
  ['Mordida','Melee_1H_Attack_Stab','bite'],['Enxame de morcegos','Ranged_Magic_Raise','bats'],['Forma de névoa','Dodge_Forward','mist'],['Projétil de sangue','Ranged_Magic_Shoot','proj'],['Canalizar','Ranged_Magic_Spellcasting_Long','beam'],['Prisão em grupo','Ranged_Magic_Raise','bubbles'],['Explosão ao redor','Ranged_Magic_Raise','nova'],['Cura: Banquete de sangue','Ranged_Magic_Spellcasting_Long','heal']]},
 {k:'eng',n:'Engenheiro',f:'Engineer.glb',r:['crossbow_2handed'],l:['engineer_Wrench'],esc:'ra',rng:'far',d:'Inventor de besta e chave inglesa. Monta torretas, espalha minas e solta um drone que atira sozinho, enquanto ele luta de longe.',m:[
  ['Virote','Ranged_2H_Shoot','bolt'],['Torreta automática','Use_Item','turret'],['Torreta morteiro','Use_Item','mortar'],['Bomba de fumaça','Throw','smokebomb'],['Esquiva','Dodge_Right','dodge'],['Disparo ricochete','Ranged_2H_Shoot','ricochet'],['Campo minado','Interact','mines'],['Drone de combate','Use_Item','drone'],['Cura: Tônico de oficina','Use_Item','heal']]}];
// escolas que cada classe pode usar
const ALLS=['fi','ar','fo','ge','ra','so','te','ag','na','al'];const OKT={mage:['ar','fo','ge','ra','so','te','ag','na','al'],knight:['fi','fo','ra','ge','ar'],barb:['fi','fo','ge','ra','na'],ranger:['fi','ge','na','ra','fo'],rogue:['fi','so','te','ra','na'],druid:['na','ag','ra','ge'],necro:['al','so','ge','te'],witch:['ar','fo','ge','ra','so','te','ag','na','al'],tide:['ra','so','te','al'],illu:['ar','te','so','ag'],monk:['fi','fo','ra','ag','te'],lyc:['fi','so','na','ge','al'],eng:['fi','ra','fo','te','ge'],vamp:['so','ar','al','ra']};const OK=new Proxy({},{get:(_,k)=>{const c=CL.find(x=>x.k===k),l=OKT[k]||ALLS;return c&&!l.includes(c.esc)?[c.esc,...l]:l}});
let RELP=null;let cls=CL[0],sch=SCH[1],speed=1,auto=false,cur=null,custom=null;
const PAL0={fi:[0xfff4dc,0xc8b89a,0xffffff,0xffffff,0xffffff],ar:[0x10cfc0,0x8a4cff,0x2bb8b0,0x6a4fd0,0xf2d27a],fo:[0xff6a10,0xffc81e,0xc8361a,0x3a2420,0xffb02a],ge:[0x4ab8ff,0xbfe8ff,0x3f8fe0,0xe8f6ff,0x8fe4ff],ra:[0x2a5cff,0xa03cff,0x3a4ab8,0xf2e04a,0xbfe6ff],so:[0x7a1fe0,0xe01fa8,0x4a1a8a,0x14081e,0x9a4ae0],te:[0xffb21e,0x1fd0c0,0xd8a032,0x2a7a8a,0xfff0c0],ag:[0x1f96ff,0xa8ecff,0x1f6fd0,0x12b3a6,0xe8fbff],na:[0x3fcf2f,0xf2d21e,0x2f8f3a,0x7a5a2a,0xf0ffd0],al:[0x2cff5e,0xb6ff2a,0x1a8a3c,0x0c2414,0x7dffb0]};
const GLOW0={fi:[0,0,0],ar:[0,.7,0],fo:[0,1,0],ge:[0,.5,0],ra:[0,.9,0],so:[0,.8,0],te:[0,.8,0],ag:[.6,.4,0],na:[.5,0,0],al:[0,.9,0]};
let GLOW=JSON.parse(JSON.stringify(GLOW0));
let PAL=JSON.parse(JSON.stringify(PAL0));
const CPAL0={mage:{ar:[0x2beead,0x854fb4,0x2c6e58],fo:[0xf93315,0xdf8620,0x6e3027],ge:[0x4cc2f0,0x696ee5,0x32677c],ra:[0x08089b,0xcbb24d,0x191941],so:[0x8312a5,0xbd0f61,0x3d1e47],te:[0x9b5111,0x29a490,0x422e1c],ag:[0x0b5a8e,0x77c5c0,0x182e3c],na:[0x22c332,0x9b883b,0x29552d],al:[0x1c4a21,0x65f428,0x162217]},knight:{fo:[0xdd0606,0xff8800,0x5c2121],ra:[0x1c0df2,0xd7dd88,0x2b2766],ge:[0x729dca,0xbabaee,0x43566b],ar:[0x1aa39a,0xe8c25a,0x1f4a47]},barb:{fo:[0xbd380f,0xffba52,0x502b20],ge:[0x1885aa,0xb5f2de,0x213f49],ra:[0x4840bf,0xd4de44,0x373558],na:[0x7a8f1e,0xc2662b,0x3a4220]},ranger:{ge:[0x2162ed,0x97a2ed,0x2b3f6a],na:[0x1a951a,0x99a43e,0x1f411f],ra:[0x292e7a,0xebf91f,0x222338],fo:[0x9e3a14,0xffb347,0x4a2418]},rogue:{so:[0x541268,0xee2be1,0x28162d],te:[0x937010,0x32535d,0x3f351b],ra:[0x0a0ac7,0xc3cb4d,0x1f1f53],na:[0x2f6b3a,0xb6d84a,0x1d2e20]},druid:{na:[0x698e4d,0xba954a,0x3b4533],ag:[0x0567c9,0xa2cbd7,0x1e3954],ra:[0x343f9d,0xfad232,0x2b2e48],ge:[0x2f98ee,0x64d8b1,0x2d5270]},necro:{al:[0x0e1410,0xa3da0b,0x2a2a30],so:[0x130e18,0xc059a1,0x2a2a30],ge:[0x0d1118,0xdedeed,0x2a2a30],te:[0x16120c,0x4b8b8b,0x2a2a30]},witch:{ar:[0x12db7d,0x7b1de6,0x265d43],fo:[0xf26406,0xffa200,0x653e24],ge:[0x109bc1,0x8888ea,0x214752],ra:[0x0c4adc,0xf4e271,0x23345c],so:[0x230a5c,0xec17ac,0x181127],te:[0xa46c46,0x457280,0x4d3e33],ag:[0x1d6da3,0x5aede3,0x223847],na:[0x475d32,0xabbb1b,0x272d21],al:[0x0a7f31,0xb1f53d,0x163620]},tide:{ra:[0x3a55ae,0xfbfb6a,0x303750],so:[0x613781,0xaa1896,0x34283d],te:[0xc07b22,0x20b6b6,0x544128],al:[0x0da061,0x50da0b,0x1b4432]},illu:{ar:[0x2fbd80,0xd374e7,0x2d5444],te:[0xc35b16,0x17816f,0x533724],so:[0x3a1f47,0xe51375,0x1e1722],ag:[0x224477,0x9ae2f4,0x1e2836]},monk:{fo:[0xa51d1d,0xdcac74,0x482323],ra:[0x0a39bc,0xddcc88,0x1e2b4f],ag:[0x057fd1,0x5ad9ed,0x1f4057],te:[0xd89a2a,0x7a2a1a,0x4a3418]},lyc:{so:[0x440f8a,0xc710bb,0x28193b],na:[0x5ea71e,0xda9b1f,0x354923],ge:[0x6785c5,0x98aec8,0x404c65],al:[0x24563a,0x7dff6a,0x182a20]},eng:{ra:[0x2b23a3,0xe2cc5c,0x272548],fo:[0xcb4d4d,0xdfb920,0x623838],te:[0x786234,0x27685f,0x393326],ge:[0x5aa6c8,0xdfe8ee,0x2b4654]},vamp:{so:[0x8d3578,0x830808,0x1a0a0e],ar:[0xa952ec,0x6d263c,0x1a0a0e],al:[0x8bcf6e,0x531d1d,0x1a0a0e],ra:[0xfae529,0x8e2045,0x1a0a0e]}};
let CPAL=JSON.parse(JSON.stringify(CPAL0));
const OC=i=>{const t=cls&&sch&&CPAL[cls.k]&&CPAL[cls.k][sch.k];return t?t[i]:null};
const BL=(c,b,k)=>cls&&cls.k==='vamp'?new THREE.Color(c).lerp(new THREE.Color(b),k).getHex():c;
const col=()=>custom??BL(PAL[sch.k][0],0xc8102e,.86),col2=()=>BL(PAL[sch.k][1],0xff3b4a,.75),colR=()=>custom??OC(0)??BL(PAL[sch.k][2],0xb01428,.8),colR2=()=>{const c=OC(1)??BL(PAL[sch.k][3],0x2a0810,.7);return cls&&cls.k==='vamp'?(()=>{const a=new THREE.Color(c).getHSL({}),b=new THREE.Color(OC(0)??PAL[sch.k][0]).getHSL({});let d=b.h-a.h;if(d>.5)d-=1;if(d<-.5)d+=1;d=Math.max(-.035,Math.min(.035,d));return new THREE.Color().setHSL((a.h+d+1)%1,a.s,a.l).getHex()})():c},colR3=()=>OC(2)??BL(PAL[sch.k][4],0x5a1018,.5);
const hex=c=>'#'+c.toString(16).padStart(6,'0');
const cam=api.camera;
const TX={};const tl=new THREE.TextureLoader();for(const k of api.kenney){TX[k]=tl.load(api.texUrl(k));TX[k].colorSpace=THREE.SRGBColorSpace}
// texturas de água desenhadas no próprio código (gota, bolha, espuma)
function cvTex(n,draw){const c=document.createElement('canvas');c.width=c.height=n;draw(c.getContext('2d'),n);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t}
TX.drop=cvTex(64,(x,n)=>{const g=x.createRadialGradient(n*.4,n*.36,n*.02,n/2,n/2,n*.4);g.addColorStop(0,'#fff');g.addColorStop(.18,'#fff');g.addColorStop(.3,'rgba(205,235,255,1)');g.addColorStop(.8,'rgba(120,190,255,1)');g.addColorStop(1,'rgba(70,140,235,1)');x.fillStyle=g;x.beginPath();x.arc(n/2,n/2,n*.4,0,7);x.fill();x.strokeStyle='rgba(255,255,255,.55)';x.lineWidth=n*.04;x.beginPath();x.arc(n/2,n/2,n*.36,.5,2.2);x.stroke()});
TX.flake=cvTex(64,(x,n)=>{x.translate(n/2,n/2);x.strokeStyle='#fff';x.lineCap='round';for(let i=0;i<6;i++){x.rotate(Math.PI/3);x.lineWidth=n*.07;x.beginPath();x.moveTo(0,0);x.lineTo(0,-n*.45);x.stroke();x.lineWidth=n*.05;for(const d of [.22,.34]){x.beginPath();x.moveTo(0,-n*d);x.lineTo(n*.1,-n*(d+.1));x.moveTo(0,-n*d);x.lineTo(-n*.1,-n*(d+.1));x.stroke()}}});
TX.white=cvTex(8,(x,n)=>{x.fillStyle='#fff';x.fillRect(0,0,n,n)});
TX.flow=(()=>{const c=document.createElement('canvas');c.width=256;c.height=64;const x=c.getContext('2d');const g=x.createLinearGradient(0,0,0,64);g.addColorStop(0,'#2f8ff0');g.addColorStop(.5,'#6cc4ff');g.addColorStop(1,'#2f8ff0');x.fillStyle=g;x.fillRect(0,0,256,64);x.lineCap='round';for(let i=0;i<46;i++){const y=Math.random()*64,x0=Math.random()*256,l=20+Math.random()*90;x.strokeStyle=`rgba(255,255,255,${.25+Math.random()*.7})`;x.lineWidth=1+Math.random()*3.5;for(const o of [0,-256]){x.beginPath();x.moveTo(x0+o,y);x.lineTo(x0+o+l,y);x.stroke()}}for(let i=0;i<14;i++){const y=Math.random()*64,x0=Math.random()*256,l=30+Math.random()*70;x.strokeStyle='rgba(20,90,200,.5)';x.lineWidth=2+Math.random()*3;for(const o of [0,-256]){x.beginPath();x.moveTo(x0+o,y);x.lineTo(x0+o+l,y);x.stroke()}}const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;return t})();
TX.ember=cvTex(32,(x,n)=>{const g=x.createRadialGradient(n/2,n/2,0,n/2,n/2,n/2);g.addColorStop(0,'#fff');g.addColorStop(.25,'rgba(255,240,170,1)');g.addColorStop(.55,'rgba(255,140,30,.6)');g.addColorStop(1,'rgba(255,60,0,0)');x.fillStyle=g;x.fillRect(0,0,n,n)});
TX.leaf=cvTex(64,(x,n)=>{x.translate(n/2,n/2);x.rotate(.6);x.fillStyle='#fff';x.beginPath();x.moveTo(0,-n*.44);x.bezierCurveTo(n*.3,-n*.2,n*.26,n*.24,0,n*.44);x.bezierCurveTo(-n*.26,n*.24,-n*.3,-n*.2,0,-n*.44);x.fill();x.strokeStyle='rgba(0,0,0,.35)';x.lineWidth=n*.035;x.beginPath();x.moveTo(0,-n*.4);x.lineTo(0,n*.42);for(const k of [-.2,0,.2]){x.moveTo(0,n*k);x.lineTo(n*.13,n*(k-.1));x.moveTo(0,n*k);x.lineTo(-n*.13,n*(k-.1))}x.stroke()});
TX.flower=cvTex(64,(x,n)=>{x.translate(n/2,n/2);x.fillStyle='#fff';for(let i=0;i<5;i++){x.rotate(6.283/5);x.beginPath();x.ellipse(0,-n*.25,n*.14,n*.21,0,0,7);x.fill()}x.fillStyle='#ffc21a';x.beginPath();x.arc(0,0,n*.11,0,7);x.fill()});
TX.skull=cvTex(64,(x,n)=>{x.fillStyle='#fff';x.beginPath();x.arc(n/2,n*.42,n*.34,0,7);x.fill();x.fillRect(n*.3,n*.6,n*.4,n*.26);x.fillStyle='#000';x.beginPath();x.ellipse(n*.36,n*.44,n*.09,n*.11,0,0,7);x.ellipse(n*.64,n*.44,n*.09,n*.11,0,0,7);x.fill();x.beginPath();x.moveTo(n/2,n*.54);x.lineTo(n*.45,n*.64);x.lineTo(n*.55,n*.64);x.fill();for(const k of [.4,.5,.6])x.fillRect(n*k-1,n*.72,2,n*.14)});
TX.clock=cvTex(256,(x,n)=>{x.translate(n/2,n/2);x.strokeStyle='#fff';x.fillStyle='#fff';x.lineWidth=5;x.beginPath();x.arc(0,0,n*.47,0,7);x.stroke();x.lineWidth=2;x.beginPath();x.arc(0,0,n*.38,0,7);x.stroke();x.font='700 24px Georgia,serif';x.textAlign='center';x.textBaseline='middle';const R=['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI'];for(let i=0;i<60;i++){x.save();x.rotate(i/60*6.283);x.fillRect(-1,-n*.47,i%5?2:4,i%5?8:16);x.restore()}R.forEach((t,i)=>{const a=i/12*6.283;x.fillText(t,Math.sin(a)*n*.31,-Math.cos(a)*n*.31)});x.beginPath();x.arc(0,0,6,0,7);x.fill()});
TX.bubble=cvTex(64,(x,n)=>{const g=x.createRadialGradient(n/2,n/2,n*.18,n/2,n/2,n*.44);g.addColorStop(0,'rgba(170,225,255,0)');g.addColorStop(.85,'rgba(190,235,255,.45)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,n,n);x.strokeStyle='rgba(255,255,255,.95)';x.lineWidth=n*.06;x.beginPath();x.arc(n/2,n/2,n*.38,0,7);x.stroke();x.fillStyle='#fff';x.beginPath();x.ellipse(n*.37,n*.34,n*.1,n*.05,-.7,0,7);x.fill()});
TX.foam=cvTex(128,(x,n)=>{for(let i=0;i<46;i++){const r=Math.random()*n*.16+3,a=Math.random()*6.28,d=Math.random()*n*.3,cx=n/2+Math.cos(a)*d,cy=n/2+Math.sin(a)*d;const g=x.createRadialGradient(cx,cy,0,cx,cy,r);g.addColorStop(0,'rgba(255,255,255,.55)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,n,n)}});

// ---------- estilos de partícula: formas próprias por escola ----------
function toon(draw){return cvTex(96,(x,n)=>{x.translate(n/2,n/2);x.lineJoin='round';x.lineCap='round';draw(x,n*.5);x.lineWidth=n*.085;x.strokeStyle='#0d0a18';x.stroke();x.fillStyle='#fff';x.fill();})}
const poly=(x,pts)=>{x.beginPath();pts.forEach(([a,b],i)=>i?x.lineTo(a,b):x.moveTo(a,b));x.closePath()};
const shade=(x,draw)=>{x.save();x.clip();x.fillStyle='rgba(0,0,0,.28)';draw();x.restore()};
TX.t_fi=toon((x,r)=>{const p=[];for(let i=0;i<8;i++){const a=i/8*6.283,d=i%2?r*.3:r*.82;p.push([Math.sin(a)*d,-Math.cos(a)*d])}poly(x,p)});
TX.t_ar=cvTex(96,(x,n)=>{x.translate(n/2,n/2);const r=n*.5;x.lineJoin='round';poly(x,[[0,-r*.85],[r*.5,0],[0,r*.85],[-r*.5,0]]);x.lineWidth=n*.085;x.strokeStyle='#0d0a18';x.stroke();x.fillStyle='#fff';x.fill();x.fillStyle='rgba(0,0,0,.3)';poly(x,[[0,-r*.85],[r*.5,0],[0,r*.85],[0,0]]);x.fill();x.fillStyle='rgba(0,0,0,.18)';poly(x,[[-r*.5,0],[0,0],[0,r*.85]]);x.fill()});
TX.t_fo=cvTex(96,(x,n)=>{x.translate(n/2,n/2);const r=n*.5;x.lineJoin='round';const fl=k=>{x.beginPath();x.moveTo(0,-r*.88*k);x.bezierCurveTo(r*.15*k,-r*.4*k,r*.62*k,-r*.1*k,r*.5*k,r*.4*k);x.bezierCurveTo(r*.4*k,r*.85*k,-r*.4*k,r*.85*k,-r*.5*k,r*.4*k);x.bezierCurveTo(-r*.6*k,r*.05*k,-r*.2*k,-r*.1*k,-r*.28*k,-r*.45*k);x.bezierCurveTo(-r*.1*k,-r*.35*k,-r*.05*k,-r*.6*k,0,-r*.88*k);x.closePath()};fl(1);x.lineWidth=n*.085;x.strokeStyle='#1a0500';x.stroke();x.fillStyle='#d9d9d9';x.fill();x.save();x.translate(0,r*.22);fl(.55);x.fillStyle='#fff';x.fill();x.restore()});
TX.t_ge=cvTex(96,(x,n)=>{x.translate(n/2,n/2);const r=n*.5;x.lineCap='round';const dr=(w,c)=>{x.strokeStyle=c;for(let i=0;i<6;i++){x.rotate(Math.PI/3);x.lineWidth=w;x.beginPath();x.moveTo(0,0);x.lineTo(0,-r*.82);x.moveTo(0,-r*.42);x.lineTo(r*.22,-r*.64);x.moveTo(0,-r*.42);x.lineTo(-r*.22,-r*.64);x.stroke()}};dr(n*.2,'#0d1428');dr(n*.085,'#fff')});
TX.t_ra=toon((x,r)=>poly(x,[[r*.25,-r*.88],[-r*.5,r*.08],[-r*.06,r*.08],[-r*.3,r*.88],[r*.52,-r*.18],[r*.06,-r*.18]]));
TX.t_so=cvTex(96,(x,n)=>{x.translate(n/2,n/2);const r=n*.5;x.lineJoin='round';x.beginPath();x.arc(0,0,r*.8,.5,5.2);x.arc(r*.28,-r*.08,r*.56,4.9,.85,true);x.closePath();x.lineWidth=n*.085;x.strokeStyle='#05020c';x.stroke();x.fillStyle='#fff';x.fill();shade(x,()=>{x.beginPath();x.arc(-r*.1,r*.3,r*.8,0,7);x.fill()})});
TX.t_te=cvTex(96,(x,n)=>{x.translate(n/2,n/2);const r=n*.5;x.lineJoin='round';x.beginPath();for(let i=0;i<8;i++){const a=i/8*6.283,w=.2;[[a-w,.8],[a+w,.8],[a+w+.12,.58],[a+6.283/8-w-.12,.58]].forEach(([b,d],j)=>{const X=Math.sin(b)*r*d,Y=-Math.cos(b)*r*d;i||j?x.lineTo(X,Y):x.moveTo(X,Y)})}x.closePath();x.lineWidth=n*.085;x.strokeStyle='#1a1000';x.stroke();x.fillStyle='#fff';x.fill();x.fillStyle='#1a1000';x.beginPath();x.arc(0,0,r*.24,0,7);x.fill()});
TX.t_ag=cvTex(96,(x,n)=>{x.translate(n/2,n/2);const r=n*.5;x.lineJoin='round';x.beginPath();x.moveTo(0,-r*.88);x.bezierCurveTo(r*.1,-r*.4,r*.58,0,r*.58,r*.34);x.arc(0,r*.34,r*.58,0,Math.PI);x.bezierCurveTo(-r*.58,0,-r*.1,-r*.4,0,-r*.88);x.closePath();x.lineWidth=n*.085;x.strokeStyle='#04142e';x.stroke();x.fillStyle='#e2e2e2';x.fill();x.fillStyle='#fff';x.beginPath();x.ellipse(-r*.22,r*.26,r*.12,r*.22,.4,0,7);x.fill()});
TX.t_al=TX.skull;TX.t_na=cvTex(96,(x,n)=>{x.translate(n/2,n/2);x.rotate(.5);const r=n*.5;x.lineJoin='round';x.beginPath();x.moveTo(0,-r*.88);x.bezierCurveTo(r*.62,-r*.4,r*.52,r*.45,0,r*.88);x.bezierCurveTo(-r*.52,r*.45,-r*.62,-r*.4,0,-r*.88);x.closePath();x.lineWidth=n*.085;x.strokeStyle='#06200a';x.stroke();x.fillStyle='#fff';x.fill();shade(x,()=>x.fillRect(0,-r,r,2*r));x.strokeStyle='#06200a';x.lineWidth=n*.035;x.beginPath();x.moveTo(0,-r*.7);x.lineTo(0,r*.8);for(const k of [-.3,0,.3]){x.moveTo(0,r*k);x.lineTo(r*.26,r*(k-.2));x.moveTo(0,r*k);x.lineTo(-r*.26,r*(k-.2))}x.stroke()});
const ext=(pts,d=.16)=>{const sp=new THREE.Shape();pts.forEach(([a,b],i)=>i?sp.lineTo(a,b):sp.moveTo(a,b));const g=new THREE.ExtrudeGeometry(sp,{depth:d,bevelEnabled:false});g.translate(0,0,-d/2);return g};
const leafG=(()=>{const sp=new THREE.Shape();sp.moveTo(0,-.6);sp.bezierCurveTo(.42,-.25,.36,.3,0,.6);sp.bezierCurveTo(-.36,.3,-.42,-.25,0,-.6);const g=new THREE.ExtrudeGeometry(sp,{depth:.05,bevelEnabled:false,curveSegments:5});g.translate(0,0,-.025);return g})();
const G3={fi:new THREE.BoxGeometry(.6,.6,.6),ar:new THREE.OctahedronGeometry(.5),fo:new THREE.ConeGeometry(.3,1,4).rotateY(.6),ge:new THREE.OctahedronGeometry(.5).scale(.42,1.25,.42),
 ra:ext([[.15,.6],[-.32,-.05],[-.04,-.05],[-.2,-.6],[.34,.12],[.05,.12]]),so:new THREE.TorusGeometry(.42,.13,5,9,Math.PI*1.25),te:new THREE.TorusGeometry(.4,.13,4,8),ag:new THREE.SphereGeometry(.42,12,9),na:leafG};
let STYLE=0;
G3.al=new THREE.IcosahedronGeometry(.42,0);
const FAM=(t,s0=0)=>/^(ember|flame|fire)/.test(t)?'fo':t==='drop'?'ag':t==='leaf'?'na':t==='flake'?'ge':(s0<1.2&&(t===sch.t||/^(spark|star|trace)/.test(t)))?sch.k:null;
const M3={};const m3=f=>M3[f]||(M3[f]=new THREE.MeshStandardMaterial({color:0xffffff,roughness:f==='ag'?.12:.4,metalness:f==='te'?.7:.1,flatShading:f!=='ag',transparent:true}));
const sh=o=>o.traverse(c=>{if(c.isMesh){c.castShadow=true;c.receiveShadow=true}});
const put=()=>{};

function actor(g,x,z){const o=SU.clone(g.scene);sh(o);o.position.set(x,0,z);S.add(o);const m=new THREE.AnimationMixer(o);const a={o,m,cur:null,acts:{}};m.addEventListener('finished',e=>a.done&&a.done(e));return a}
function act(a,n){if(a&&a.proxy)return null;return a.acts[n]||(a.acts[n]=CLIPS[n]?a.m.clipAction(CLIPS[n]):null)}
function play(a,n,{once=false,fade=.12,done=null}={}){if(a&&a.proxy)return CLIPS[n]?.duration||0;const x=act(a,n);if(!x)return 0;a.done=done;x.reset();x.setLoop(once?THREE.LoopOnce:THREE.LoopRepeat,Infinity);x.clampWhenFinished=once;x.setEffectiveWeight(1);if(a.cur&&a.cur!==x)x.crossFadeFrom(a.cur,fade,false);x.play();a.cur=x;return CLIPS[n].duration}
const bone=(o,re)=>{let r=null;o.traverse(c=>{if(!r&&re.test(c.name))r=c});return r};
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
const TPOS=V();
const target={o:new THREE.Group(),m:{update(){}},acts:{},cur:null,proxy:true};S.add(target.o);
const tmats=[];

const TINT={value:new THREE.Color(0xffffff)},TINT2={value:new THREE.Color(0xffffff)},TINT3={value:new THREE.Color(0xffffff)},TON={value:0},UG={value:new THREE.Vector3()},UT={value:0};
function tintMat(m){m=m.clone();m.onBeforeCompile=sh=>{sh.uniforms.uTint=TINT;sh.uniforms.uTint2=TINT2;sh.uniforms.uTint3=TINT3;sh.uniforms.uOn=TON;sh.uniforms.uGlow=UG;sh.uniforms.uTime=UT;
 sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform vec3 uTint;uniform vec3 uTint2;uniform vec3 uTint3;uniform float uOn;uniform vec3 uGlow;uniform float uTime;\nvec3 r2h(vec3 c){vec4 K=vec4(0.,-1./3.,2./3.,-1.);vec4 p=mix(vec4(c.bg,K.wz),vec4(c.gb,K.xy),step(c.b,c.g));vec4 q=mix(vec4(p.xyw,c.r),vec4(c.r,p.yzx),step(p.x,c.r));float d=q.x-min(q.w,q.y);float e=1.e-10;return vec3(abs(q.z+(q.w-q.y)/(6.*d+e)),d/(q.x+e),q.x);}\nvec3 h2r(vec3 c){vec4 K=vec4(1.,2./3.,1./3.,3.);vec3 p=abs(fract(c.xxx+K.xyz)*6.-K.www);return c.z*mix(K.xxx,clamp(p-K.xxx,0.,1.),c.y);}')
 .replace('#include <map_fragment>','#include <map_fragment>\nvec3 gE=vec3(0.);\nif(uOn>.5){vec3 g=pow(max(diffuseColor.rgb,vec3(0.)),vec3(1./2.2));vec3 h=r2h(g);bool skin=h.x>.02&&h.x<.12&&h.y<.7&&h.z>.45;if(!skin){vec3 tc;float gw;float hx=h.x;if(h.y<=.18){tc=uTint3;gw=uGlow.z;}else if(hx>.45&&hx<.9){tc=uTint;gw=uGlow.x;}else if(hx>=.9||hx<.2){tc=uTint2;gw=uGlow.y;}else{tc=uTint3;gw=uGlow.z;}gE=tc*gw*(.75+.25*sin(uTime*3.));vec3 t=r2h(pow(tc,vec3(1./2.2)));if(h.y>.18){h.x=t.x;h.y=mix(h.y,t.y,.75);h.z=mix(h.z,t.z,.45);}else if(h.z<.9){h.x=t.x;h.y=t.y*.5;h.z=mix(h.z,t.z,.35);}}diffuseColor.rgb=pow(h2r(h),vec3(2.2));}');
 sh.fragmentShader=sh.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=gE;');};m.customProgramCacheKey=()=>'tint2';return m}
let aura=null;
function applyTint(){if(typeof vampMats==='function')vampMats();const c=colR();const on=!phys();TON.value=on?1:0;TINT.value.set(c);TINT2.value.set(colR2());TINT3.value.set(colR3());const G=GLOW[sch.k]||[0,0,0];UG.value.set(G[0],G[1],G[2]);
 if(aura){aura.ring.material.uniforms.color.value.set(c);aura.ring.visible=on;aura.light.color.set(c);aura.light.intensity=on?2.5:0}}
// aura de parado: discreta, fina e fluida. Poucas partículas pequenas por escola + dois fios de luz que sobem em espiral
let idA=0,idB=0;function idleAura(dt){const hp=hero.o.position,k=sch.k,R=(a,b)=>rnd(a,b),at3=(r0,y0,y1)=>{const a=R(0,6.28),r=R(r0*.5,r0);return hp.clone().add(V(Math.cos(a)*r,R(y0,y1),Math.sin(a)*r))};
 idA+=dt;idB+=dt;
 if(idA>.085){idA=0;const t=now;for(let j=0;j<2;j++){const a=t*1.5+j*3.1416,y=((t*.32+j*.5)%1);P({tex:'sparkle',_st:1,glow:k==='so',norm:k==='al',p:hp.clone().add(V(Math.cos(a)*.62,.15+y*1.9,Math.sin(a)*.62)),c:j?col2():col(),s0:.1*(1-y*.4),s1:.01,a0:.75*Math.sin(Math.min(1,y*4)*1.57)*(1-y*y),a1:0,life:.5},true)}}
 if(idB>.22){idB=0;
  if(k==='fo')P({tex:'ember',_st:1,p:at3(.55,.1,1),v:V(R(-.15,.15),R(.5,1.1),R(-.15,.15)),c:Math.random()<.5?0xffb030:0xff6a10,s0:.08,s1:.02,a0:.9,a1:0,life:1.3},true);
  else if(k==='ge')P({tex:'flake',_st:1,p:at3(.6,1.2,2),v:V(R(-.1,.1),-.35,R(-.1,.1)),c:0xdff4ff,s0:.11,s1:.07,a0:.8,a1:0,life:1.6,vr:1},true);
  else if(k==='ra'){if(Math.random()<.5){const q=at3(.45,.5,1.6);bolt(q,q.clone().add(V(R(-.25,.25),R(-.2,.3),R(-.25,.25))),col(),.012,.09,.1)}}
  else if(k==='so'){P({tex:'smoke_04',_st:1,norm:true,p:at3(.5,.05,.4),v:V(R(-.1,.1),R(.25,.5),R(-.1,.1)),c:Math.random()<.5?0x3a0a80:0x14061e,s0:.3,s1:.75,a0:.3,a1:0,life:1.5},true);if(Math.random()<.4)vEmbers(at3(.5,.1,.6),1,.1,.5)}
  else if(k==='te')P({tex:'ember',_st:1,p:at3(.55,1.3,2),v:V(0,-.4,0),c:Math.random()<.5?col():col2(),s0:.07,s1:.03,a0:.9,a1:0,life:1.5},true);
  else if(k==='ag')P({tex:'drop',_st:1,norm:true,p:at3(.55,.9,1.9),v:V(0,-.9,0),c:Math.random()<.5?col():col2(),s0:.09,s1:.05,a0:.8,a1:0,life:.9},true);
  else if(k==='na'){if(Math.random()<.6)P({tex:'leaf',_st:1,norm:true,p:at3(.6,.9,1.9),v:V(R(-.2,.2),-.3,R(-.2,.2)),c:Math.random()<.6?col():col2(),s0:.13,s1:.09,a0:.9,a1:0,life:1.8,vr:1.6},true)}
  else if(k==='al')P({tex:'flame_03',_st:1,norm:true,p:at3(.5,.05,.35),v:V(0,R(.3,.6),0),c:Math.random()<.5?0x1fd04a:0x6ad81e,s0:.2,s1:.04,a0:.4,a1:0,life:1.1},true);
  else if(k==='ar'){if(Math.random()<.5)P({tex:'rune'+Math.floor(R(0,6)),_st:1,norm:true,rot:0,p:at3(.6,.3,1.3),v:V(0,R(.2,.4),0),c:Math.random()<.5?col():col2(),s0:.13,s1:.1,a0:.7,a1:0,life:1.6},true)}}}
let hero=null;
function makeHero(c){if(hero){S.remove(hero.o)}hero=actor(GL[heroF(c)],0,0);if(c.ff&&FORM==='wolf')hero.o.scale.setScalar(1.12);hero.o.traverse(o=>{if(o.isMesh&&!o.parent?.name?.match(/handslot/i)&&!((c.k==='lyc'||c.k==='necro')&&/_Head/.test(o.name)))o.material=tintMat(o.material);if(/Headband/.test(o.name))o.visible=false;if(c.k==='witch'&&/_Hat$/.test(o.name))o.visible=false});
 const ring=new THREE.Mesh(new THREE.PlaneGeometry(2.3,2.3),new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{color:{value:new THREE.Color(0xffffff)},t:UT},vertexShader:'varying vec2 vU;void main(){vU=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform vec3 color;uniform float t;varying vec2 vU;void main(){float r=length(vU),a=atan(vU.y,vU.x);float l1=smoothstep(.03,0.,abs(r-.8))*(.5+.5*sin(a*2.+t*.9));float l2=smoothstep(.02,0.,abs(r-.62))*(.5+.5*sin(a*3.-t*1.3));float g=smoothstep(.95,.3,r)*.07;gl_FragColor=vec4(color,(l1*.5+l2*.35+g));}'}));ring.rotation.x=-Math.PI/2;ring.position.y=.07;hero.o.add(ring);const light=new THREE.PointLight(0xffffff,2.5,4,1.6);light.position.y=1.2;hero.o.add(light);aura={ring,light};applyTint();
 for(const [side,list] of (c.ff&&FORM==='wolf'?[]:[['r',wOf(c).r],['l',wOf(c).l]]))for(const w of list||[]){const h=bone(hero.o,new RegExp('handslot.?'+side,'i'));const g=GL[w+'.gltf']||PROPW(w);if(h&&g){const o=g.scene.clone();if(/^bow/.test(w)||w==='paladin_shield')o.rotation.y=Math.PI;if(w==='crossbow_2handed')o.rotation.z=Math.PI/2;o.userData.isW=true;o.userData.w=w;sh(o);h.add(o)}}
 witchHat(c);heroExtras(c);placeHero(c.rng==='near'?1.7:5.4,true);play(hero,'Idle_A')}
function faceT(){hero.o.rotation.y=Math.atan2(TPOS.x-hero.o.position.x,TPOS.z-hero.o.position.z)}
function spot(d){const dir=ENG.home?ENG.home.clone().sub(TPOS).setY(0):V(1,0,-1);if(dir.lengthSq()<1e-4)dir.set(1,0,-1);dir.normalize();return TPOS.clone().addScaledVector(dir,d)}
function placeHero(d,instant){const p=spot(d);if(instant){hero.o.position.copy(p);faceT();return 0}const from=hero.o.position.clone();const dur=Math.min(.6,from.distanceTo(p)/9);if(dur<.05)return 0;play(hero,d<3?'Running_A':'Dodge_Backward');task(0,dur,lt=>{hero.o.position.lerpVectors(from,p,Math.min(lt/dur,1))},()=>{hero.o.position.copy(p);faceT()});return dur}

// ---------- efeitos ----------
let now=0;const parts=[],tasks=[],lights=[],extra=new Set(),minis=new Set();
// partículas pequenas: maiores, em dobro e com halo de brilho
const BOOST={size:1.6,dup:0,halo:true};let LITE=false;
const DIM={fi:.8,ar:.82,fo:.68,ge:.6,ra:.55,te:.6,ag:.7,na:.72,al:.42},dim=()=>RELP?.75:(DIM[sch.k]??1);
function P(o,raw){if(!o.norm&&!o.glow){const k=dim();o={...o,a0:(o.a0??1)*(o.tex==='light_02'?k*.6:k),a1:(o.a1??0)*k}}if(sch.k==='so'&&!o.norm&&!o.glow){o={...o,norm:true};if(o.tex==='light_02')o.a0=(o.a0??1)*.25}
 if(STYLE&&!o._st){if(o.tex==='light_02')o={...o,a0:(o.a0??1)*.3};else{const f=FAM(o.tex,o.s0??1);if(f){const up=f==='fo'||f==='ag';
  if(STYLE===1)o={...o,_st:1,tex:'t_'+f,norm:true,s0:Math.max((o.s0??1)*1.3,.22),s1:(o.s1??o.s0??1)*1.3,a0:1,a1:0,rot:up?rnd(-.5,.5):o.rot,vr:up?0:(o.vr||rnd(-3,3))};
  else o={...o,_st:2,m3:f,norm:true,s0:Math.max((o.s0??1)*.62,.16),s1:(o.s1??o.s0??1)*.62,a0:1,a1:0}}}}
 if(o.m3){const c=o.c??0xffffff;const m=new THREE.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:.4,roughness:o.m3==='ag'?.12:.4,metalness:o.m3==='te'?.7:.1,flatShading:o.m3!=='ag',transparent:true});const s=new THREE.Mesh(G3[o.m3],m);s.position.copy(o.p);s.rotation.set(rnd(0,6),rnd(0,6),rnd(0,6));s.scale.setScalar(o.s0);S.add(s);parts.push({s,age:0,life:o.life??1,s0:o.s0,s1:o.s1,a0:1,a1:0,v:(o.v||V()).clone(),g:o.g||0,drag:o.drag||0,vr:0,hold:1,spin:V(rnd(-7,7),rnd(-7,7),rnd(-7,7))});return s}
 if(!raw&&!o.norm&&(o.s0??1)<.7&&o.tex!=='light_02'){o={...o,s0:(o.s0??1)*BOOST.size,s1:(o.s1??o.s0??1)*BOOST.size};
  if(BOOST.halo&&!LITE&&sch.k!=='fo'&&!/^(drop|bubble|foam|ember|leaf|flower|skull|clock|flake)$/.test(o.tex))P({tex:'light_02',p:o.p,v:o.v,c:o.c,s0:o.s0*2.6,s1:Math.max(o.s1*2.6,o.s0*1.2),a0:.22*(o.a0??1),a1:0,life:o.life,g:o.g,drag:o.drag},true);
  for(let i=0;i<BOOST.dup;i++)P({...o,p:o.p.clone().add(V(rnd(-.12,.12),rnd(-.12,.12),rnd(-.12,.12))),v:o.v?o.v.clone().multiplyScalar(rnd(.8,1.2)):undefined,rot:undefined},true)}
 const m=new THREE.SpriteMaterial({map:TX[o.tex],color:o.c??0xffffff,transparent:true,depthWrite:false,blending:o.norm?THREE.NormalBlending:THREE.AdditiveBlending,opacity:o.a0??1,rotation:o.rot??Math.random()*6});const s=new THREE.Sprite(m);s.position.copy(o.p);s.scale.setScalar(o.s0??1);S.add(s);parts.push({s,age:0,life:o.life??1,s0:o.s0??1,s1:o.s1??o.s0??1,a0:o.a0??1,a1:o.a1??0,v:(o.v||V()).clone(),g:o.g||0,drag:o.drag||0,vr:o.vr||0,hold:o._st?1:0});return s}
function D(o){if(!o.norm){const k=dim()*.9;o={...o,a0:(o.a0??1)*k,a1:(o.a1??0)*k}}if(sch.k==='so'&&!o.norm)o={...o,norm:true};const m=new THREE.MeshBasicMaterial({map:TX[o.tex],color:o.c??0xffffff,transparent:true,depthWrite:false,blending:o.norm?THREE.NormalBlending:THREE.AdditiveBlending,opacity:o.a0??1});const d=new THREE.Mesh(new THREE.PlaneGeometry(1,1),m);d.rotation.x=-Math.PI/2;d.position.copy(o.p);d.position.y=o.p.y||.06;d.scale.setScalar(o.s0??1);S.add(d);parts.push({s:d,age:0,life:o.life??1,s0:o.s0??1,s1:o.s1??o.s0??1,a0:o.a0??1,a1:o.a1??0,v:V(),g:0,drag:0,vr:o.vr||0,decal:true});return d}
const LP=[];
function getL(c,i,dist){return api.light(c,i,dist)}
const freeL=l=>api.freeLight(l);
function flash(c,i,p,life=.4,dist=10){i*=RELP?.55:sch.k==='ar'?.45:sch.k==='al'?.25:.55;if(sch.k==='so')i*=.25;if(LITE)i*=.6;api.flash(c,i,p,life,dist);return {position:V(),intensity:0,color:new THREE.Color(),userData:{}}}
function task(t0,dur,fn,end){const t={t0:now+t0,dur,fn,end};tasks.push(t);return t}
const at=(t,fn)=>task(t,0,null,fn);
let shake=0;const rnd=(a,b)=>a+Math.random()*(b-a);
const handP=(side='r')=>api.hand(side);
const chest=()=>TPOS.clone().add(V(0,1,0));
function clearFx(){if(hero){hero.o.position.y=0;hero.hold=false;if(hero.broom){S.remove(hero.broom);hero.broom=null}}if(ENG.relReset)ENG.relReset();parts.splice(0).forEach(p=>{S.remove(p.s);p.s.material.dispose()});tasks.length=0;lights.length=0;LP.forEach(freeL);extra.forEach(o=>S.remove(o));extra.clear();minis.forEach(m=>S.remove(m.o));minis.clear();qsys.forEach(ps=>{try{ps.dispose()}catch(e){}});qsys.clear();tmats.forEach(m=>{m.color.set(0xffffff);m.emissive&&m.emissive.set(0)});target.o.position.y=0;target.m.timeScale=1;if(target.ry!=null){target.o.rotation.y=target.ry;target.ry=null}}
const phys=()=>sch.k==='fi';
const tex=()=>sch.t||'spark_05';
// ---------- partículas: motor próprio (src/render/particulas.ts), mesmas contas do three.quarks ----------
const MOTOR=new Motor();api.world.add(MOTOR);const qsys=new Set();
const QMAT={};const qm=(t,add)=>QMAT[t+add]||(QMAT[t+add]=new THREE.MeshBasicMaterial({map:TX[t],transparent:true,depthWrite:false,blending:add?THREE.AdditiveBlending:THREE.NormalBlending}));
const UP=new THREE.Euler(-Math.PI/2,0,0);
function QS(o){if(LITE)o={...o,n:o.n?Math.ceil(o.n*.5):o.n,rate:(o.rate||0)*.5};if(sch.k==='so'&&o.add!==false)o={...o,add:false};
 // motor próprio de partículas (src/render/particulas.ts), com as mesmas contas do three.quarks
 const c1=o.c1??col(),c2=o.c2??o.c1??col2();const a=(o.a??1)*(o.add!==false?Math.min(1,dim()+.12):1);
 const ps=makeSystem(MOTOR,S,{...o,c1,c2,a,material:qm(o.tex||'drop',o.add!==false),stretch:o.mode===RenderMode.StretchedBillBoard});qsys.add(ps);return ps}
const colD=()=>new THREE.Color(col()).multiplyScalar(.5).getHex();
const qend=(...a)=>a.forEach(ps=>{try{ps.endEmit()}catch(e){}});
const waterMat=new THREE.MeshStandardMaterial({color:0x5cc8ff,emissive:0x0a5aa8,emissiveIntensity:.8,transparent:true,opacity:.78,roughness:.05,metalness:.1});
function wMat(){const m=waterMat.clone();m.color.set(col2()).lerp(new THREE.Color(col()),.6);m.emissive.set(col()).multiplyScalar(.35);return m}
// ---------- fogo: fagulhas de brasa, faíscas e labaredas ----------
const FG=[[0xfff2b0,0],[0xffb030,.25],[0xff5a10,.6],[0x7a1400,1]],FL=[[0xffe9a0,0],[0xff8a1e,.3],[0xff3a08,.7],[0x401000,1]];
// fagulhas que sobem devagar e tremem, como as que se soltam do carvão
function embers(p,{n=0,rate=0,dur=.3,loop=false,r=.4,up=2.2,sp=[.4,1.6],life=[.9,1.8],size=[.09,.18]}={}){return QS({p,rot:UP,n,rate,dur,loop,shape:new ConeEmitter({radius:r,angle:.5,thickness:1}),life,speed:sp,size,grav:-up,mode:RenderMode.StretchedBillBoard,sf:.03,lf:.6,tex:'ember',grad:FG,c1:0xffffff,sz:[1,1,.9,.3],wob:1.6})}
// faíscas rápidas que estouram e caem
function sparks(p,n=24,sp=7,to){return QS({p,rot:to?undefined:UP,at:to,n,shape:new ConeEmitter({radius:.1,angle:to?.5:1.1,thickness:1}),life:[.25,.6],speed:[sp*.4,sp],size:[.05,.1],grav:13,mode:RenderMode.StretchedBillBoard,sf:.045,lf:1.2,tex:'ember',grad:FG,c1:0xffffff})}
// labaredas: línguas de fogo que sobem e somem
function flames(p,{n=0,rate=0,dur=.3,loop=false,r=.3,th=1,sp=[1.5,3.2],life=[.35,.7],size=[.5,1],shape,rot=UP,to}={}){return QS({p,rot:to?undefined:rot,at:to,n,rate,dur,loop,shape:shape||new ConeEmitter({radius:r,angle:.18,thickness:th}),life,speed:sp,size,tex:'flame_03',grad:FL,c1:0xffffff,sz:[.5,1,.9,.2]})}
function fireGround(p,R,dur,big=1){const g=p.clone().setY(.07);
 D({tex:'scorch_02',p:g.clone().setY(.065),c:0x000000,norm:true,s0:R*2.2,s1:R*2.2,a0:.85,a1:0,life:dur+2.5});
 D({tex:'light_02',p:g.clone().setY(.08),c:0xff5a10,s0:R*1.6,s1:R*2.4,a0:.3,a1:0,life:dur});
 const a=flames(p.clone().setY(.1),{loop:true,rate:130*big,r:R,th:.12,size:[.6*big,1.2*big]}),b=flames(p.clone().setY(.1),{loop:true,rate:30*big,r:R*.6,size:[.5,.9]}),c=embers(p.clone().setY(.2),{loop:true,rate:80*big,r:R,up:2.6});
 task(0,dur,()=>{if(Math.random()<.12){const q=p.clone().add(V(rnd(-R,R),.15,rnd(-R,R)));sparks(q,10,5);flash(0xff8a1e,5,q.clone().setY(.6),.2,4)}
  if(Math.random()<.4)P({tex:'smoke_04',p:p.clone().add(V(rnd(-1,1),1.6,rnd(-1,1))),v:V(0,1.2,0),c:0x2a2020,norm:true,s0:1,s1:2.6,a0:.45,a1:0,life:1.4})},()=>{qend(a,b,c);embers(p.clone().setY(.2),{n:40,r:R,life:[1.2,2.2]})});
 sparks(p.clone().setY(.2),Math.round(30*big),7);flash(0xff7a1e,9*big,p.clone().add(V(0,1,0)),dur*.6,7)}
// ---------- tentáculo, cipó ou raiz: malha que cresce do chão, se contorce e pode se curvar até um ponto ----------
function tendril(p,h,dur,{r=.16,color=null,emis=0xa866ff,ei=.32,amp=.35,lean=null,curl=1,leaf=false}={}){const VOID=color==null&&sch.k==='so'&&!leaf;if(color==null)color=0x241040;
 const geo=new THREE.CylinderGeometry(r*.12,r,h,7,14,false);geo.translate(0,h/2,0);const base=geo.attributes.position.array.slice();
 let mat;if(VOID){const pa=geo.attributes.position,cs=new Float32Array(pa.count*3),c0=new THREE.Color(0x0a0412),c1=new THREE.Color(col()),c2=new THREE.Color(col2()),cc=new THREE.Color();
  for(let i=0;i<pa.count;i++){const t=pa.getY(i)/h,rib=.55+.45*Math.sin(t*26);if(t<.45)cc.copy(c0).lerp(c1,t/.45*rib);else cc.copy(c1).multiplyScalar(rib*.5+.5).lerp(c2,(t-.45)/.55);cs[i*3]=cc.r;cs[i*3+1]=cc.g;cs[i*3+2]=cc.b}
  geo.setAttribute('color',new THREE.BufferAttribute(cs,3));mat=new THREE.MeshStandardMaterial({color:0xffffff,vertexColors:true,emissive:0xffffff,emissiveIntensity:.75,roughness:.4});
  mat.onBeforeCompile=sh=>{sh.fragmentShader=sh.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance*=vColor.rgb;')}}
 else mat=new THREE.MeshStandardMaterial({color,emissive:emis,emissiveIntensity:ei,roughness:.45});
 const m=new THREE.Mesh(geo,mat);m.position.copy(p);m.castShadow=true;S.add(m);extra.add(m);const ph=rnd(0,6.28);let nf=2;
 const ld=lean?lean.clone().sub(p).setY(0):null;const ll=ld?ld.length():0;if(ld)ld.normalize();
 task(0,dur,lt=>{const grow=Math.min(lt/.22,1)*(lt>dur-.3?Math.max(0,(dur-lt)/.3):1),bend=Math.min(lt/.45,1);const a=geo.attributes.position.array;
  for(let i=0;i<a.length;i+=3){const y=base[i+1],t=y/h,w=t*t*amp;let lx=0,lz=0;if(ld){const k=t*t*Math.min(ll,h*.85)*bend;lx=ld.x*k;lz=ld.z*k}
   a[i]=(base[i]+Math.sin(t*4*curl+lt*6+ph)*w)*Math.min(1,grow*1.5)+lx;a[i+1]=y*grow*(ld?1-.3*t*bend:1);a[i+2]=(base[i+2]+Math.cos(t*3*curl+lt*5+ph)*w)*Math.min(1,grow*1.5)+lz}
  geo.attributes.position.needsUpdate=true;if((nf=(nf+1)%3)===0)geo.computeVertexNormals();
  if(VOID&&Math.random()<.3){const t=Math.random(),k=(t*h)*3*Math.floor(0);const q=p.clone().add(V(rnd(-.25,.25)+(ld?ld.x*t*t*Math.min(ll,h*.85)*bend:0),t*h*grow,rnd(-.25,.25)+(ld?ld.z*t*t*Math.min(ll,h*.85)*bend:0)));
   P({tex:Math.random()<.5?'sparkle':'smoke_04',p:q,v:V(rnd(-.4,.4),rnd(.3,1),rnd(-.4,.4)),c:Math.random()<.5?col():col2(),norm:true,s0:.22,s1:.05,a0:1,a1:0,life:.6,vr:3})}
  if(leaf&&Math.random()<.12)P({tex:'leaf',p:p.clone().add(V(rnd(-.3,.3),rnd(.2,h*.8),rnd(-.3,.3))),v:V(rnd(-.6,.6),rnd(.2,.8),rnd(-.6,.6)),c:Math.random()<.7?col():col2(),norm:true,s0:.28,s1:.2,a0:1,a1:0,life:.9,vr:3,g:1.5})},()=>{S.remove(m);geo.dispose();m.material.dispose()});return m}
const ringPts=(p,R,n,fn)=>{for(let i=0;i<n;i++){const a=i/n*6.283+rnd(-.15,.15);fn(p.clone().add(V(Math.cos(a)*R,0,Math.sin(a)*R)).setY(0),i)}};
// Sombra: poça escura de onde saem tentáculos que agarram o centro
function shadowGround(p,R,dur,big=1){const g=p.clone().setY(.07);voidPool(p,R*1.25,dur+.6);
 D({tex:'twirl_02',p:g,c:0x0a0214,norm:true,s0:R*1.2,s1:R*2.8,a0:.45,a1:0,life:dur+.8,vr:-2.5});D({tex:'circle_05',p:g.clone().setY(.075),c:col(),s0:R*1.4,s1:R*2.6,a0:.6,a1:0,life:dur+.4});
 voidDome(p.clone().setY(.1),R*1.45*big,dur+.5);smokeBig(p.clone().setY(.2),Math.round(8*big),R,1.6);
 task(0,dur,()=>{if(Math.random()<.7)P({tex:'smoke_04',p:p.clone().add(V(rnd(-R,R),.2,rnd(-R,R))),v:V(0,rnd(.4,1.1),0),c:0x1a0830,norm:true,s0:.8,s1:1.8,a0:.6,a1:0,life:1.2})});
 flash(col(),7*big,p.clone().add(V(0,1,0)),dur*.6,6)}
// Tempo: mostrador de relógio com ponteiros acelerando, anéis de astrolábio e ecos que se fecham
const goldMat=()=>new THREE.MeshStandardMaterial({color:col(),emissive:col(),emissiveIntensity:1.4,roughness:.3,metalness:.6,transparent:true});
function astro(p,R,dur){const g=new THREE.Group();g.position.copy(p);const ms=[0,1,2].map(i=>{const m=new THREE.Mesh(new THREE.TorusGeometry(R*(1-i*.16),.035,8,48),goldMat());if(i===2)m.material.color.set(col2()),m.material.emissive.set(col2());g.add(m);return m});S.add(g);extra.add(g);
 task(0,dur,lt=>{const k=Math.min(lt/.2,1)*(lt>dur-.3?Math.max(0,(dur-lt)/.3):1);g.scale.setScalar(Math.max(k,.01));ms[0].rotation.set(lt*3,lt*1.3,0);ms[1].rotation.set(1.2,lt*-4,lt*2);ms[2].rotation.set(lt*-2.4,.6,lt*3.4)},()=>S.remove(g));return g}
function clockGround(p,R,dur,big=1){const g=p.clone().setY(.07),L=dur+.4;
 D({tex:'clock',p:g.clone().setY(.09),c:col(),s0:R*2.6,s1:R*2.6,a0:1,a1:0,life:L,vr:.25});D({tex:'light_02',p:g,c:col(),s0:R*2,s1:R*2.4,a0:.25,a1:0,life:L});
 const hands=[[R*.95,.07,9],[R*.6,.1,-1.6]].map(([len,w,sp],i)=>{const h=new THREE.Mesh(new THREE.BoxGeometry(w,.03,len),new THREE.MeshBasicMaterial({color:i?col2():col(),transparent:true,blending:THREE.AdditiveBlending}));h.geometry.translate(0,0,-len/2);h.position.copy(g).setY(.13+i*.01);S.add(h);extra.add(h);return [h,sp]});
 task(0,L,lt=>{hands.forEach(([h,sp])=>{h.rotation.y=-sp*lt*(1+lt*1.2);h.material.opacity=Math.min(1,(L-lt)*3)})},()=>hands.forEach(([h])=>S.remove(h)));
 for(let i=0;i<Math.ceil(L/.35);i++)at(i*.35,()=>D({tex:'circle_03',p:g.clone().setY(.1),c:i%2?col():col2(),s0:R*2.8,s1:.3,a0:0,a1:1,life:.6,vr:-3}));
 astro(p.clone().setY(1.1),R*.75,L);
 const sand=QS({p:p.clone().setY(.15),rot:UP,loop:true,rate:60*big,shape:new ConeEmitter({radius:R,angle:.1,thickness:1}),life:[1,1.8],speed:[.6,1.6],size:[.07,.14],tex:'ember',grad:[[0xfff6c8,0],[0xffcf6e,.5],[0xb87a10,1]],c1:0xffffff,wob:1.2,mode:RenderMode.StretchedBillBoard,sf:.03,lf:.5});at(dur,()=>qend(sand));
 flash(col(),7*big,p.clone().add(V(0,1,0)),dur*.6,6)}
// Natureza: cipós, raízes, folhas ao vento e flores que brotam
const LG=[[0xa8f07a,0],[0x5fc84a,.5],[0xd8c040,1]];
function leaves(p,{n=0,rate=0,loop=false,r=.4,sp=[1,3],life=[.8,1.5],size=[.18,.34],shape,rot=UP,to,grav=1.5}={}){return QS({p,rot:to?undefined:rot,at:to,n,rate,loop,shape:shape||new ConeEmitter({radius:r,angle:.7,thickness:1}),life,speed:sp,size,tex:'leaf',add:false,grad:LG,c1:0xffffff,grav,wob:2.2,sz:[.6,1,1,.7]})}
const VINE={color:0x2c6a24,emis:0x1c5a12,ei:.35,leaf:true},ROOT={color:0x5a3a1c,emis:0x2a4a12,ei:.25,leaf:true};
function bloom3(p,R,n){for(let i=0;i<n;i++)at(rnd(0,.5),()=>{const q=p.clone().add(V(rnd(-R,R),0,rnd(-R,R)));D({tex:'flower',p:q.setY(.09),c:[0xff9ad0,0xfff2a0,0xffffff,0xc8a0ff][i%4],norm:true,s0:.05,s1:.55,a0:1,a1:.9,life:.35});at(.35,()=>D({tex:'flower',p:q,c:[0xff9ad0,0xfff2a0,0xffffff,0xc8a0ff][i%4],norm:true,s0:.55,s1:.5,a0:.9,a1:0,life:1.6,vr:.3}))})}
function natureGround(p,R,dur,big=1){const g=p.clone().setY(.07);
 D({tex:'foam',p:g,c:0x2f7a2a,norm:true,s0:R*1.2,s1:R*2.6,a0:.8,a1:0,life:dur+1.2,vr:.2});D({tex:'circle_05',p:g.clone().setY(.075),c:col(),s0:R*.8,s1:R*2.4,a0:.5,a1:0,life:dur*.7});
 ringPts(p,R*.85,Math.round(5*big)+1,(q,i)=>at(i*.06,()=>tendril(q,rnd(1.4,2.2)*big,dur+.5,{...(i%2?VINE:ROOT),lean:p,r:.15*big})));
 bloom3(p,R,Math.round(9*big));const lv=leaves(p.clone().setY(.2),{loop:true,rate:50*big,r:R,sp:[1.5,3.5]});at(dur,()=>qend(lv));
 const pol=QS({p:p.clone().setY(.2),rot:UP,loop:true,rate:22,shape:new ConeEmitter({radius:R,angle:.2,thickness:1}),life:[1,1.8],speed:[.4,1],size:[.1,.18],tex:'flower',add:false,c1:0xffffff,c2:0xffc8e8,wob:1.2,grav:.3});at(dur,()=>qend(pol));
 flash(col(),5*big,p.clone().add(V(0,1,0)),dur*.6,6)}
// Necromante: caveiras e almas na cor da escola, em qualquer magia
const necro=()=>cls.k==='necro';
function skulls(p,n=3,R=.5){for(let i=0;i<n;i++)at(i*.08,()=>P({tex:'skull',p:p.clone().add(V(rnd(-R,R),rnd(0,.4),rnd(-R,R))),v:V(rnd(-.3,.3),rnd(1,1.8),rnd(-.3,.3)),c:col(),s0:.45,s1:.7,a0:1,a1:0,life:1.1,rot:rnd(-.3,.3)},true))}
function soul(from,to,dur=.7){const sp=P({tex:'skull',p:from.clone(),c:col2(),s0:.32,s1:.32,a0:1,a1:1,life:dur,rot:0},true);const side=V(rnd(-1,1),0,rnd(-1,1));task(0,dur,lt=>{const k=lt/dur;const q=from.clone().lerp(to,k).addScaledVector(side,Math.sin(k*Math.PI)*.8);q.y+=Math.sin(k*Math.PI)*.8;sp.position.copy(q);P({tex:'smoke_04',p:q,c:col(),s0:.35,s1:.05,a0:.7,a1:0,life:.4},true)})}
// ---------- água: gotas nítidas de vários tons, fios contínuos e pulsos separados ----------
// gotas: metade azul, metade clara e menor, para não parecer uma massa de uma cor só
function drops(o,sh){const sz=o.size||[.07,.15];return [QS({grav:11,mode:RenderMode.StretchedBillBoard,sf:.018,lf:.12,...o,shape:sh(),n:Math.ceil((o.n||0)*.55),rate:(o.rate||0)*.55,size:sz,add:false,c1:col(),c2:colD(),sz:[1,1,1,.6]}),
 QS({grav:11,mode:RenderMode.StretchedBillBoard,sf:.018,lf:.12,...o,shape:sh(),n:Math.ceil((o.n||0)*.45),rate:(o.rate||0)*.45,size:sz.map(v=>v*.62),add:false,c1:0xffffff,c2:col2(),sz:[1,1,1,.6]})]}
// fios de água: trilhas contínuas que fazem arco e caem
function ribbons(o,sh){return QS({grav:10,life:[.5,.8],...o,size:[.05,.09],n:(o.n||0)*3,rate:(o.rate||0)*3,shape:sh(),mode:RenderMode.StretchedBillBoard,sf:.11,lf:.9,tex:'drop',add:false,c1:col2(),c2:col(),a:.9,sz:[1,1,1,.8]})}
const ripple=(p,R,i=0)=>D({tex:'circle_03',p:p.clone().setY(.07+i*.003),c:i%2?col2():col(),s0:.3,s1:R,a0:.9,a1:0,life:.7,vr:i%2?1:-1});
function splash(p,big=1){// três pulsos: coroa de gotas, fios em arco e ondulações no chão
 [[0,1],[.13,.7],[.28,.45]].forEach(([t,k],i)=>at(t,()=>{drops({p:p.clone(),rot:UP,n:Math.round(46*big*k),life:[.45,.85],speed:[3*big*k,7*big*k]},()=>new ConeEmitter({radius:.2*big,angle:.6,thickness:1}));
  ribbons({p:p.clone(),rot:UP,n:Math.round(7*k),speed:[3*big*k,5.5*big*k]},()=>new ConeEmitter({radius:.15*big,angle:.75,thickness:.3}));ripple(p,2.8*big*k+.6,i)}));
 D({tex:'foam',p:p.clone().setY(.066),c:0x4f9fe0,norm:true,s0:.8*big,s1:2*big,a0:.4,a1:0,life:1.3,vr:.6})}
function whirl(p,R,dur,big=1){const g=p.clone().setY(.08);// redemoinho girando, com o gêiser subindo em pulsos
 D({tex:'twirl_02',p:g,c:colD(),s0:R*2.6,s1:R*2,a0:.9,a1:0,life:dur+.5,vr:-5});D({tex:'twirl_02',p:g.clone().setY(.085),c:col(),s0:R*1.6,s1:R*1.1,a0:.7,a1:0,life:dur+.5,vr:-8});
 task(0,dur,()=>{for(let j=0;j<3;j++){const a=rnd(0,6.28),r=R*rnd(.5,1);P({tex:'drop',norm:true,p:p.clone().add(V(Math.cos(a)*r,.12,Math.sin(a)*r)),v:V(-Math.sin(a)*4.5-Math.cos(a)*1.2,rnd(.3,1.4),Math.cos(a)*4.5-Math.sin(a)*1.2),c:[0xffffff,col(),col2()][j],s0:rnd(.08,.15),s1:.04,life:.5,g:3},true)}});
 const N=Math.max(2,Math.round(dur/.32));for(let i=0;i<N;i++)at(.1+i*.32,()=>{drops({p:p.clone().setY(.1),rot:UP,n:Math.round(60*big),life:[.6,1],speed:[5*big,9.5*big]},()=>new ConeEmitter({radius:.25*big,angle:.16,thickness:1}));
  ribbons({p:p.clone().setY(.1),rot:UP,n:6,speed:[6*big,9*big],life:[.6,.9]},()=>new ConeEmitter({radius:.2*big,angle:.22,thickness:1}));ripple(p,R*2.4,i)});
 flash(col(),4*big,p.clone().add(V(0,1,0)),dur*.6,7)}
function wave(p,R=4){// três anéis de onda, um depois do outro
 for(let i=0;i<3;i++)at(i*.16,()=>{const k=1-i*.22;drops({p:p.clone().setY(.25),rot:UP,n:Math.round(110*k),life:[.45,.75],speed:[5.5*k,8.5*k],grav:6},()=>new CircleEmitter({radius:.6,thickness:.1}));
  ribbons({p:p.clone().setY(.3),rot:UP,n:Math.round(16*k),speed:[5*k,7.5*k],grav:5},()=>new CircleEmitter({radius:.6,thickness:.1}));
  const m=new THREE.Mesh(new THREE.TorusGeometry(1,.2,10,56),wMat());m.rotation.x=-Math.PI/2;m.position.copy(p).setY(.18);S.add(m);extra.add(m);
  task(0,.8,lt=>{const q=lt/.8,r=.5+q*R*k;m.scale.set(r,r,1.4-q*.9);m.material.opacity=.75*(1-q)*(1-q)},()=>{S.remove(m);m.geometry.dispose()})})}
// jorro contínuo: tubo de água com a textura correndo, ondulando no caminho
function stream(getA,getB,dur,r=.09,FT=TX.flow){const mat=new THREE.MeshBasicMaterial({map:FT,transparent:true,opacity:.95,depthWrite:false});const m=new THREE.Mesh(new THREE.BufferGeometry(),mat);S.add(m);extra.add(m);
 task(0,dur,lt=>{const a=getA(),b=getB(),dir=b.clone().sub(a),len=dir.length(),sd=V(-dir.z,0,dir.x).normalize(),reach=Math.min(1,lt/.16),end=lt>dur-.15?Math.max(.05,(dur-lt)/.15):1,pts=[];
  for(let i=0;i<=10;i++){const t=i/10*reach;const q=a.clone().addScaledVector(dir,t);q.y+=Math.sin(t*Math.PI)*.22;q.addScaledVector(sd,Math.sin(t*9-lt*14)*.08*t);q.y+=Math.cos(t*7-lt*11)*.05*t;pts.push(q)}
  m.geometry.dispose();m.geometry=new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),30,r*end*(1+Math.sin(lt*22)*.1),8,false);FT.offset.x=-lt*3.4;FT.repeat.set(Math.max(1,len*reach*.8),1)},()=>{S.remove(m);m.geometry.dispose();mat.dispose()});return m}
// ---------- golpes com movimento: rastro, risco no chão e cortes ----------
TX.cut=cvTex(128,(x,n)=>{const g=x.createLinearGradient(0,0,n,0);g.addColorStop(0,'rgba(255,255,255,0)');g.addColorStop(.5,'#fff');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.beginPath();x.moveTo(0,n/2);x.quadraticCurveTo(n/2,n*.3,n,n/2);x.quadraticCurveTo(n/2,n*.7,0,n/2);x.fill()});
function cut(p,ang,c,len=2.4){const m=new THREE.Mesh(new THREE.PlaneGeometry(len,len*.3),new THREE.MeshBasicMaterial({map:TX.cut,color:c,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,depthTest:false,side:THREE.DoubleSide}));m.position.copy(p);m.quaternion.copy(cam.quaternion);m.rotateZ(ang);S.add(m);extra.add(m);task(0,.34,lt=>{const k=lt/.34;m.scale.set(.2+Math.min(k*5,1),1-k*.7,1);m.material.opacity=1-k*k},()=>S.remove(m))}
function streak(a,b,c,op=1){const d=b.clone().sub(a),len=d.length();if(len<.1)return;const m=new THREE.Mesh(new THREE.PlaneGeometry(len,1),new THREE.MeshBasicMaterial({map:TX.cut,color:c,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false}));m.rotation.x=-Math.PI/2;m.rotation.z=Math.atan2(-d.z,d.x);m.position.copy(a).add(b).multiplyScalar(.5).setY(.09);S.add(m);extra.add(m);task(0,.55,lt=>{m.material.opacity=op*(1-lt/.55)},()=>S.remove(m))}
const mtrail=()=>{for(const y of [.45,1,1.5])P({tex:phys()?'smoke_04':sch.k==='so'?'smoke_04':tex(),p:hero.o.position.clone().add(V(rnd(-.15,.15),y,rnd(-.15,.15))),c:phys()?0x999999:sch.k==='so'?0x3a1466:(Math.random()<.5?col():col2()),norm:phys()||sch.k==='so',s0:.55,s1:.08,a0:.8,a1:0,life:.38})};
const rotY=(v,a)=>V(v.x*Math.cos(a)-v.z*Math.sin(a),v.y,v.x*Math.sin(a)+v.z*Math.cos(a));
const dmg=(a,b)=>floatTxt('-'+(a+Math.round(rnd(0,b))),chest().add(V(rnd(-.3,.3),1.2,0)),'#ffd27a','#3a1a00');
// ---------- Nova (Espaço): explosão em azul, amarelo e roxo, com raio grande ----------
TX.fadeV=(()=>{const t=cvTex(64,(x,n)=>{const g=x.createLinearGradient(0,n,0,0);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.6,'rgba(255,255,255,.45)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,n,n)});return t})();
// raio cilíndrico reto saindo do centro: some conforme se afasta
function ray(a,b,c,r=.06,life=.45,op=.5){const d=b.clone().sub(a),len=d.length();const g=new THREE.CylinderGeometry(r*.45,r,len,10,1,true);g.translate(0,len/2,0);const mk=(k,o)=>{const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({color:c,map:TX.fadeV,transparent:true,opacity:o,blending:THREE.AdditiveBlending,depthWrite:false}));m.position.copy(a);m.quaternion.setFromUnitVectors(V(0,1,0),d.clone().normalize());m.scale.set(k,0,k);S.add(m);extra.add(m);return [m,o]};
 const ms=[mk(1,op),mk(2.6,op*.35)];task(0,life,lt=>{const q=lt/life;ms.forEach(([m,o])=>{m.scale.y=Math.min(q*4,1);m.material.opacity=o*(1-q)})},()=>{ms.forEach(([m])=>S.remove(m));g.dispose()})}
function novaBlast(p){const B=0x3a8cff,Y=0xffd84a,PU=0xa24cff,R=6.4,c=p.clone().setY(1);
 D({tex:'circle_05',p:p.clone().setY(.07),c:PU,s0:R*1.6,s1:.6,a0:.1,a1:1,life:.32});D({tex:'circle_03',p:p.clone().setY(.075),c:B,s0:R*1.1,s1:.4,a0:.1,a1:1,life:.32,vr:6});
 task(0,.3,()=>{for(let j=0;j<4;j++){const o=V(rnd(-1,1),rnd(-.2,.8),rnd(-1,1)).normalize().multiplyScalar(rnd(2,3.6));P({tex:'spark_05',p:c.clone().add(o),v:o.clone().multiplyScalar(-6),c:[B,Y,PU][j%3],s0:.3,s1:.05,life:.3},true)}});
 at(.32,()=>{shake=.45;flash(0xfff2b0,9,c,.4,14);flash(B,7,c.clone().add(V(0,1,0)),.9,14);flash(PU,8,c.clone().add(V(0,.5,0)),1.3,14);starPop(c,Y,8,7,.7);starPop(c,B,8,6,.6);starPop(c,PU,6,5,.6);
  [[0xfff6c8,1.4,.2,0,.16],[Y,2.6,.3,.03,.13],[B,4.2,.42,.07,.13],[PU,5.4,.55,.12,.11]].forEach(([cc,r,T,t,op])=>at(t,()=>{const m=new THREE.Mesh(new THREE.SphereGeometry(1,24,16),new THREE.MeshBasicMaterial({color:cc,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,opacity:op}));m.position.copy(c);S.add(m);extra.add(m);task(0,T,lt=>{const k=lt/T,e=1-Math.pow(1-k,3);m.scale.setScalar(.2+e*r);m.material.opacity=op*(1-k)*(1-k)},()=>S.remove(m))}));
  [[Y,0,1],[B,.08,.86],[PU,.16,.72]].forEach(([cc,t,k],i)=>at(t,()=>{const m=new THREE.Mesh(new THREE.TorusGeometry(1,.16,8,64),new THREE.MeshBasicMaterial({color:cc,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false}));m.rotation.x=-Math.PI/2;m.position.copy(p).setY(.25);S.add(m);extra.add(m);task(0,.62,lt=>{const q=lt/.62,e=1-Math.pow(1-q,2.4),r=.4+e*R*k;m.scale.set(r,r,1.6-q*1.3);m.material.opacity=.75*(1-q)*(1-q)},()=>S.remove(m));D({tex:'circle_03',p:p.clone().setY(.07+i*.004),c:cc,s0:.6,s1:R*2.1*k,a0:.45,a1:0,life:.6})}));
  for(let i=0;i<14;i++){const a=i/14*6.283+rnd(-.1,.1),rr=R*rnd(.7,1),q=p.clone().add(V(Math.cos(a)*rr,0,Math.sin(a)*rr));streak(p.clone().add(V(Math.cos(a)*.6,0,Math.sin(a)*.6)),q,[Y,B,PU][i%3],.18);ray(p.clone().add(V(Math.cos(a)*.5,.35,Math.sin(a)*.5)),q.clone().setY(.35),[B,Y,PU][i%3],.07,.5,.42)}
  [[Y,70,[7,13]],[B,60,[5,11]],[PU,50,[4,9]]].forEach(([cc,n,sp])=>QS({p:c.clone().setY(.6),n,shape:new SphereEmitter({radius:.4,thickness:1}),life:[.45,.9],speed:sp,size:[.09,.17],grav:7,mode:RenderMode.StretchedBillBoard,sf:.05,lf:1.4,tex:'light_02',c1:cc,c2:cc}));
  QS({p:p.clone().setY(.5),rot:UP,n:46,shape:new CircleEmitter({radius:.8,thickness:.3}),life:[.8,1.4],speed:[3,6],size:[1.2,2.2],tex:'smoke_04',add:false,c1:PU,c2:0x2a3a9a,a:.55,sz:[.5,1,1.3,1.5]});
  QS({p:c.clone(),n:28,shape:new SphereEmitter({radius:.6,thickness:1}),life:[.5,.9],speed:[1,3],size:[1,1.8],tex:'smoke_04',add:false,c1:Y,c2:0xff9a3a,a:.4,sz:[.6,1,1.1,1.2],grav:-2});
  D({tex:'scorch_02',p:p.clone().setY(.065),c:0x1a1030,norm:true,s0:3,s1:3.4,a0:.8,a1:0,life:2.2});
  at(.25,()=>QS({p:p.clone().setY(.2),rot:UP,n:60,shape:new CircleEmitter({radius:R*.6,thickness:1}),life:[.8,1.6],speed:[.1,.4],size:[.07,.14],grav:-1.6,tex:'light_02',c1:Y,c2:PU}));
  at(.12,()=>{hit(true);dmg(60,15)})})}
function doNova(){if(RELP){sch=RELP;RELP=null}++seq;clearFx();cur=null;hero.o.visible=true;
 play(hero,'Ranged_Magic_Raise',{once:true,done:()=>play(hero,'Idle_A')});novaBlast(hero.o.position.clone())}
// ---------- estrelas de brilho: pontas arredondadas, estouram em partículas de cor vizinha ----------
TX.sparkle=cvTex(96,(x,n)=>{x.translate(n/2,n/2);const r=n*.46;x.shadowColor='#fff';x.shadowBlur=n*.07;x.lineJoin='round';x.lineWidth=n*.075;x.strokeStyle='#fff';x.fillStyle='#fff';x.beginPath();x.moveTo(0,-r*.8);for(let i=1;i<=4;i++){const a=i*Math.PI/2,m=a-Math.PI/4;x.quadraticCurveTo(Math.sin(m)*r*.15,-Math.cos(m)*r*.15,Math.sin(a)*r*.8,-Math.cos(a)*r*.8)}x.closePath();x.fill();x.stroke()});
const hueN=(c,d=.07)=>{const k=new THREE.Color(c),h={};k.getHSL(h);return k.setHSL((h.h+d+1)%1,Math.min(1,h.s*1.1+.05),Math.min(.78,Math.max(.5,h.l*1.1))).getHex()};
function starPop(p,c,n=6,sp=3.2,size=.5){for(let i=0;i<n;i++){const v=V(rnd(-1,1),rnd(.1,1.2),rnd(-1,1)).normalize().multiplyScalar(rnd(sp*.5,sp)),life=rnd(.35,.6);
 const st=P({tex:'sparkle',p:p.clone(),v,c,s0:size,s1:size*.75,a0:1,a1:.9,life,g:2,drag:1.5,vr:rnd(-4,4)},true);
 at(life-.02,()=>{const q=st.position.clone(),c2=hueN(c,i%2?.08:-.08);for(let j=0;j<5;j++)P({tex:'sparkle',p:q.clone(),v:V(rnd(-1,1),rnd(-.4,1),rnd(-1,1)).multiplyScalar(2.3),c:c2,s0:.2,s1:0,life:rnd(.25,.45),g:3,vr:6},true)})}}
// caminho de tentáculos/cipós que saem do chão, fazem arco e mergulham de novo, um depois do outro
function divePath(a,b,hold,NA){const d=b.clone().sub(a).setY(0),len=d.length();if(len<2)return 0;d.normalize();const n=Math.max(1,Math.round((len-1.3)/1.05)),st=(len-1.3)/n,sd=V(-d.z,0,d.x),SEG=28;
 const dust=q=>{for(let k=0;k<3;k++)P({tex:'smoke_04',p:q.clone().setY(.15),v:V(rnd(-.6,.6),rnd(.4,1),rnd(-.6,.6)),c:NA?0x6a4a22:0x2a0a44,norm:true,s0:.3,s1:.7,a0:.7,a1:0,life:.5},true);D({tex:'circle_05',p:q.clone().setY(.07),c:NA?0x6fdc5a:col(),s0:.15,s1:.9,a0:.7,a1:0,life:.35});if(NA)P({tex:'leaf',norm:true,p:q.clone().setY(.3),v:V(rnd(-.8,.8),rnd(1,2),rnd(-.8,.8)),c:0x9be86b,s0:.2,s1:.1,a0:1,a1:0,life:.6,vr:5,g:3},true)};
 for(let i=0;i<n;i++){const p0=a.clone().addScaledVector(d,.7+i*st).addScaledVector(sd,i%2?.2:-.2).setY(0),p1=p0.clone().addScaledVector(d,st*.88).addScaledVector(sd,i%2?-.25:.25),pts=[];
  for(let j=0;j<=10;j++){const an=j/10*Math.PI;pts.push(p0.clone().lerp(p1,(1-Math.cos(an))/2).setY(Math.sin(an)*.8-.06))}
  const curve=new THREE.CatmullRomCurve3(pts),geo=new THREE.TubeGeometry(curve,SEG,NA?.09:.11,6,false),m=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color:NA?(i%2?0x2c6a24:0x5a3a1c):0x241040,emissive:NA?0x1c5a12:col(),emissiveIntensity:.35,roughness:.5}));m.castShadow=true;geo.setDrawRange(0,0);S.add(m);extra.add(m);
  const lfs=[];if(NA)for(let k=1;k<7;k++){const t=k/7,lf=new THREE.Mesh(new THREE.PlaneGeometry(.36,.36),new THREE.MeshBasicMaterial({map:TX.leaf,color:k%2?0x6fdc5a:0xb8e86b,transparent:true,alphaTest:.3,side:THREE.DoubleSide}));lf.position.copy(curve.getPoint(t)).addScaledVector(sd,(k%2?1:-1)*.15);lf.position.y+=.1;lf.rotation.set(rnd(-.7,.7),rnd(0,6.28),rnd(-.7,.7));lf.visible=false;lf.userData.t=t;S.add(lf);extra.add(lf);lfs.push(lf)}
  let cy=-1,dv=false;const T=n*.28+.5+hold-i*.28;
  task(i*.28,T,lt=>{const u=(lt*1.45)%1.75,e=Math.min(u,1),s0=Math.max(0,Math.min(u-.7,1)),a0=Math.floor(s0*SEG),a1=Math.floor(e*SEG);geo.setDrawRange(a0*36,Math.max(0,a1-a0)*36);lfs.forEach(l=>{l.visible=l.userData.t>s0&&l.userData.t<e});
   const c=Math.floor(lt*1.45/1.75);if(c!==cy){cy=c;dv=false;dust(p0)}if(e>=1&&!dv){dv=true;dust(p1)}},()=>{S.remove(m);geo.dispose();lfs.forEach(l=>S.remove(l))})}return n*.28+.5}
// ---------- Sombra nova: vazio preto com borda violeta e magenta saturados, sem brilho branco ----------
TX.flowD=(()=>{const c=document.createElement('canvas');c.width=256;c.height=64;const x=c.getContext('2d');x.fillStyle='#07020f';x.fillRect(0,0,256,64);x.lineCap='round';for(let i=0;i<40;i++){const y=Math.random()*64,x0=Math.random()*256,l=20+Math.random()*90;x.strokeStyle=['rgba(122,31,224,.9)','rgba(224,31,168,.85)','rgba(60,10,130,.9)'][i%3];x.lineWidth=1+Math.random()*4;for(const o of [0,-256]){x.beginPath();x.moveTo(x0+o,y);x.lineTo(x0+o+l,y);x.stroke()}}const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;return t})();
function voidOrb(p,r,life,fn){const mat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{c:{value:new THREE.Color(0x7a1fe0)},c2:{value:new THREE.Color(0xe01fa8)},o:{value:1}},vertexShader:'varying vec3 vN;void main(){vN=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform vec3 c;uniform vec3 c2;uniform float o;varying vec3 vN;void main(){float f=pow(1.-abs(vN.z),1.7);vec3 k=mix(vec3(.012,0.,.03),c,smoothstep(.3,.8,f));k=mix(k,c2,smoothstep(.8,1.,f));gl_FragColor=vec4(k*.8,o*.96);}'});
 const m=new THREE.Mesh(new THREE.SphereGeometry(r,28,20),mat);m.position.copy(p);S.add(m);extra.add(m);task(0,life,lt=>fn&&fn(m,lt,lt/life),()=>{S.remove(m);m.geometry.dispose();mat.dispose()});return m}
const crescents=(p,n,sp=3,size=.34)=>{for(let i=0;i<n;i++)P({tex:'t_so',norm:true,p:p.clone(),v:V(rnd(-1,1),rnd(-.2,1),rnd(-1,1)).normalize().multiplyScalar(rnd(sp*.4,sp)),c:i%2?0x7a1fe0:0xe01fa8,s0:size,s1:.05,a0:1,a1:0,life:rnd(.4,.7),vr:rnd(-9,9),drag:1.5},true)};
function tcham(p,R=1.3){// fecho: anel magenta, meias-luas, fumaça e tremor
 const m=new THREE.Mesh(new THREE.RingGeometry(.86,1,48),new THREE.MeshBasicMaterial({color:0xe01fa8,transparent:true,depthWrite:false,side:THREE.DoubleSide}));m.position.copy(p);m.quaternion.copy(cam.quaternion);S.add(m);extra.add(m);task(0,.4,lt=>{const q=lt/.4;m.scale.setScalar(.3+q*R*2.2);m.material.opacity=(1-q)*(1-q)*.22;m.material.color.set(q<.5?0xe01fa8:0x7a1fe0)},()=>S.remove(m));
 crescents(p,6,5,.3);vEmbers(p,26,R*.6,1.3);QS({p:p.clone(),n:22,shape:new SphereEmitter({radius:R*.4,thickness:1}),life:[.5,1],speed:[1,3.2],size:[.6,1.3],tex:'smoke_04',add:false,c1:0x3a0a80,c2:0x12041e,a:.85,sz:[.5,1,1.3,1.5]});for(let i=0;i<10;i++)P({tex:'sparkle',norm:true,p:p.clone(),v:V(rnd(-1,1),rnd(-.3,1),rnd(-1,1)).multiplyScalar(5),c:i%2?0xe01fa8:0xb04cff,s0:.3,s1:0,life:rnd(.3,.6),vr:6,drag:2},true);shake=Math.max(shake,.18)}
function implode(p,R=1.3){voidOrb(p,R,.5,(m,lt,k)=>{const e=k<.3?k/.3:Math.max(.01,1-(k-.3)/.7);m.scale.setScalar(Math.max(.01,e));if(Math.random()<.6){const a=rnd(0,6.28),y=rnd(-1,1)*R*.8;P({tex:'smoke_04',norm:true,p:p.clone().add(V(Math.cos(a)*R*e,y,Math.sin(a)*R*e)),v:V(-Math.sin(a)*2.5,rnd(.2,1),Math.cos(a)*2.5),c:Math.random()<.5?0x3a0a80:0x14061e,s0:.4,s1:.9,a0:.8,a1:0,life:.5},true)}});at(.46,()=>tcham(p,R));at(.14,()=>crescents(p,6,4.5));task(0,.14,()=>{const o=V(rnd(-1,1),rnd(-1,1),rnd(-1,1)).normalize().multiplyScalar(1.6);P({tex:'smoke_04',norm:true,p:p.clone().add(o),v:o.clone().multiplyScalar(-7),c:0x2a0a66,s0:.5,s1:.1,a0:.8,a1:0,life:.2},true)})}
function voidPool(p,R,dur){const g=new THREE.Group();g.position.copy(p).setY(.085);const pm=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{t:{value:0},o:{value:1}},vertexShader:'varying vec2 vU;void main(){vU=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:'uniform float t;uniform float o;varying vec2 vU;void main(){float r=length(vU),a=atan(vU.y,vU.x);float w=sin(a*3.+r*7.-t*2.2)*.5+sin(a*5.-r*4.+t*1.4)*.3+sin(r*13.-t*3.)*.2;float rr=r+w*.07;vec3 dk=vec3(.012,0.,.035),vi=vec3(.48,.12,.88),mg=vec3(.88,.12,.66);vec3 k=mix(dk,vi,smoothstep(.3,.78,rr)*(.75+w*.25));k=mix(k,mg,smoothstep(.68,.98,rr)*(.55+w*.45));float al=smoothstep(1.,.5,rr)*(.5+.4*smoothstep(.75,.1,rr));gl_FragColor=vec4(k,al*o);}'}),d=new THREE.Mesh(new THREE.PlaneGeometry(2.5,2.5),pm);g.add(d);g.rotation.x=-Math.PI/2;g.scale.setScalar(.01);S.add(g);extra.add(g);
 task(0,dur,lt=>{pm.uniforms.t.value=lt;pm.uniforms.o.value=Math.min(lt/.3,1)*(lt>dur-.5?Math.max(0,(dur-lt)/.5):1);const k=Math.min(lt/.25,1);g.scale.setScalar(Math.max(.01,R*k*(1+Math.sin(lt*5)*.03)));if(Math.random()<.3)crescents(p.clone().add(V(rnd(-R,R)*.7,.15,rnd(-R,R)*.7)),1,1.6,.28);if(Math.random()<.4)P({tex:'smoke_04',norm:true,p:p.clone().add(V(rnd(-R,R)*.8,.15,rnd(-R,R)*.8)),v:V(rnd(-.3,.3),rnd(.5,1.3),rnd(-.3,.3)),c:Math.random()<.5?0x3a0a80:0x12041e,s0:.5,s1:1.2,a0:.7,a1:0,life:1},true);if(Math.random()<.45)vEmbers(p.clone().setY(.15),1,R*.8)},()=>S.remove(g))}
// Sombra: domo grande e transparente, fumaça farta e fagulhas brilhantes (roxo e rosa), sem cor chapada
function vEmbers(p,n,R=1,up=1){for(let i=0;i<n;i++){const a=rnd(0,6.28),r=rnd(0,R);P({tex:'ember',glow:true,p:p.clone().add(V(Math.cos(a)*r,rnd(-.2,.4),Math.sin(a)*r)),v:V(Math.cos(a)*rnd(.2,1.6),rnd(.6,2.4)*up,Math.sin(a)*rnd(.2,1.6)),c:[0xb04cff,0xff4fc8,0x8a3cff,0xff8ae0][i%4],s0:rnd(.1,.2),s1:.02,a0:1,a1:0,life:rnd(.8,1.7),g:-.6,drag:.8},true)}}
function voidDome(p,R,dur,o={}){const mat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,uniforms:{c:{value:new THREE.Color(0x7a1fe0)},c2:{value:new THREE.Color(0xe01fa8)},o:{value:1},t:{value:0}},
 vertexShader:'uniform float t;varying vec3 vN;varying vec3 vP;void main(){vec3 q=position*(1.+.03*sin(t*4.+position.y*5.)+.02*sin(t*6.+position.x*6.));vN=normalize(normalMatrix*normal);vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.);}',
 fragmentShader:'uniform vec3 c;uniform vec3 c2;uniform float o;uniform float t;varying vec3 vN;varying vec3 vP;void main(){float f=pow(1.-abs(vN.z),2.4);float b=.5+.5*sin(vP.y*7.+t*3.+sin(vP.x*5.+t)*2.);vec3 k=mix(vec3(.03,0.,.08),c,smoothstep(.1,.8,f)+b*.1);k=mix(k,c2,smoothstep(.75,1.,f)*.8);gl_FragColor=vec4(k,(.07+f*.5+b*.05)*o);}'});
 const m=new THREE.Mesh(new THREE.SphereGeometry(1,36,24),mat);m.position.copy(p);m.scale.setScalar(.01);S.add(m);extra.add(m);const grow=o.grow??.3;
 task(0,dur,lt=>{const k=Math.min(lt/grow,1),e=1-Math.pow(1-k,3);mat.uniforms.t.value=lt;mat.uniforms.o.value=lt>dur-.4?Math.max(0,(dur-lt)/.4):1;m.scale.setScalar(Math.max(.01,R*e*(1+Math.sin(lt*4)*.025)));
  if(Math.random()<.6){const a=rnd(0,6.28),r=rnd(0,R*.9);P({tex:'smoke_04',norm:true,p:p.clone().add(V(Math.cos(a)*r,rnd(-R*.5,R*.3),Math.sin(a)*r)),v:V(-Math.sin(a)*1.2,rnd(.3,1.1),Math.cos(a)*1.2),c:Math.random()<.5?0x3a0a80:0x14061e,s0:R*.5,s1:R*1.15,a0:.55,a1:0,life:1.1},true)}
  if(Math.random()<.35)vEmbers(p.clone().add(V(0,-R*.3,0)),1,R*.8)},()=>{S.remove(m);m.geometry.dispose();mat.dispose()});return m}
const smokeBig=(p,n,R=1,sp=2)=>{for(let i=0;i<n;i++){const a=rnd(0,6.28);P({tex:'smoke_04',norm:true,p:p.clone().add(V(Math.cos(a)*R*.3,rnd(0,.5),Math.sin(a)*R*.3)),v:V(Math.cos(a)*rnd(.3,sp),rnd(.3,1.4),Math.sin(a)*rnd(.3,sp)),c:[0x3a0a80,0x14061e,0x5a1ab0][i%3],s0:R*.7,s1:R*1.9,a0:.7,a1:0,life:rnd(.9,1.6),drag:1.2},true)}};
// ---------- Almas: caveirinhas, verde forte e fogo verde ----------
const FLG=[[0x8dff6a,0],[0x1fe04a,.35],[0x0a9a2c,.75],[0x02300e,1]];
function gflames(p,{n=0,rate=0,dur=.3,r=.3,th=1,sp=[1.5,3.2],life=[.35,.7],size=[.5,1],shape}={}){return QS({p,rot:UP,n,rate,dur,shape:shape||new ConeEmitter({radius:r,angle:.18,thickness:th}),life,speed:sp,size,tex:'flame_03',grad:FLG,c1:0xffffff,add:false,a:.62,sz:[.5,1,.9,.2]})}
function wisp(from,v,life=1,size=.4,fn){size*=1.35;const sp=P({tex:'skull',_st:1,norm:true,p:from.clone(),c:0xa8e8b0,s0:size,s1:size,a0:.85,a1:.85,life:life+.05,rot:0},true),q=from.clone();
 task(0,life,(lt,dt)=>{if(fn)fn(q,lt,dt);else q.addScaledVector(v,dt);sp.position.copy(q);sp.material.opacity=lt>life-.25?Math.max(0,(life-lt)/.25):1;
  P({tex:'flame_03',_st:1,norm:true,p:q.clone().add(V(rnd(-.08,.08),size*.1,rnd(-.08,.08))),v:V(0,rnd(.5,1.2),0),c:Math.random()<.5?0x1fd04a:0x6ad81e,s0:size*1.25,s1:.05,a0:.6,a1:0,life:.35,vr:2},true);if(Math.random()<.25)P({tex:'smoke_04',_st:1,norm:true,p:q.clone(),v:V(rnd(-.2,.2),rnd(.1,.5),rnd(-.2,.2)),c:0x1a7a44,s0:size*.9,s1:size*2,a0:.28,a1:0,life:.9},true);
  if(Math.random()<.12)P({tex:'ember',_st:1,p:q.clone(),v:V(rnd(-.5,.5),rnd(.4,1.4),rnd(-.5,.5)),c:0x6ad81e,s0:.09,s1:.02,life:.6},true)});return sp}
function soulGround(p,R,dur,big=1){const g=p.clone().setY(.07);D({tex:'scorch_02',p:g.clone().setY(.065),c:0x000000,norm:true,s0:R*2,s1:R*2,a0:.7,a1:0,life:dur+1.5});D({tex:'circle_05',p:g.clone().setY(.08),c:col(),s0:R*1.2,s1:R*2.4,a0:.7,a1:0,life:dur});
 gflames(p.clone().setY(.1),{rate:100*big,dur,r:R,th:.15,size:[.6*big,1.2*big]});
 const n=Math.round(5*big)+1;for(let i=0;i<n;i++)at(i*dur/n*.7,()=>{const a0=rnd(0,6.28),r0=rnd(.25,R*.8);wisp(p.clone().add(V(Math.cos(a0)*r0,.1,Math.sin(a0)*r0)),null,1.2,.36*big,(q,lt)=>{const a=a0+lt*3;q.set(p.x+Math.cos(a)*r0,.15+lt*1.9,p.z+Math.sin(a)*r0)})})}
// ---------- Arcano: runas de verdade, prisma e aros ----------
[[[.25,.9,.8,.4],[.8,.4,.5,.1],[.5,.1,.2,.4],[.2,.4,.75,.9]],[[.5,.9,.5,.1],[.5,.5,.2,.15],[.5,.5,.8,.15]],[[.2,.15,.2,.85],[.8,.15,.8,.85],[.2,.15,.8,.85],[.8,.15,.2,.85]],[[.5,.1,.85,.5],[.85,.5,.5,.9],[.5,.9,.15,.5],[.15,.5,.5,.1],[.5,.36,.64,.5],[.64,.5,.5,.64],[.5,.64,.36,.5],[.36,.5,.5,.36]],[[.5,.92,.5,.1],[.5,.1,.2,.42],[.5,.1,.8,.42]],[[.2,.9,.2,.1],[.8,.9,.8,.1],[.2,.1,.8,.5],[.8,.1,.2,.5]]].forEach((L,i)=>{TX['rune'+i]=cvTex(64,(x,n)=>{x.lineCap='round';x.lineJoin='round';for(const [w,c] of [[n*.2,'rgba(10,6,30,.9)'],[n*.1,'#fff']]){x.lineWidth=w;x.strokeStyle=c;x.beginPath();L.forEach(([a,b,c2,d])=>{x.moveTo(a*n,b*n);x.lineTo(c2*n,d*n)});x.stroke()}})});
TX.runeRing=cvTex(512,(x,n)=>{x.translate(n/2,n/2);x.strokeStyle='#fff';x.lineCap='round';x.lineJoin='round';for(const [r,w] of [[.48,6],[.37,3],[.2,3]]){x.lineWidth=w;x.beginPath();x.arc(0,0,n*r,0,7);x.stroke()}x.lineWidth=3;for(const o of [0,Math.PI/3]){x.beginPath();for(let i=0;i<3;i++){const a=o+i*2.094;x.lineTo(Math.sin(a)*n*.37,-Math.cos(a)*n*.37)}x.closePath();x.stroke()}
 const R=[[[-.5,.8,.6,-.2],[.6,-.2,.0,-.8],[.0,-.8,-.6,-.2],[-.6,-.2,.5,.8]],[[.0,.8,.0,-.8],[.0,.0,-.6,-.7],[.0,.0,.6,-.7]],[[-.6,-.7,-.6,.7],[.6,-.7,.6,.7],[-.6,-.7,.6,.7],[.6,-.7,-.6,.7]],[[.0,-.8,.7,.0],[.7,.0,.0,.8],[.0,.8,-.7,.0],[-.7,.0,.0,-.8],[.0,-.28,.28,.0],[.28,.0,.0,.28],[.0,.28,-.28,.0],[-.28,.0,.0,-.28]],[[.0,.84,.0,-.8],[.0,-.8,-.6,-.16],[.0,-.8,.6,-.16]],[[-.6,.8,-.6,-.8],[.6,.8,.6,-.8],[-.6,-.8,.6,.0],[.6,-.8,-.6,.0]]];x.lineWidth=5;for(let i=0;i<12;i++){x.save();x.rotate(i/12*6.283);x.translate(0,-n*.425);x.beginPath();R[i%6].forEach(([a,b,c,d])=>{x.moveTo(a*16,b*16);x.lineTo(c*16,d*16)});x.stroke();x.restore()}});
function arcPrism(p,R,dur,nr=6){const g=new THREE.Group();g.position.copy(p);const og=new THREE.OctahedronGeometry(R),fill=new THREE.Mesh(og,new THREE.MeshBasicMaterial({color:col(),transparent:true,opacity:.2,depthWrite:false,side:THREE.DoubleSide})),ed=new THREE.LineSegments(new THREE.EdgesGeometry(og),new THREE.LineBasicMaterial({color:col2()}));g.add(fill,ed);
 const rs=[0,1].map(k=>{const r=new THREE.Mesh(new THREE.TorusGeometry(R*.8,Math.max(.02,R*.025),6,48),new THREE.MeshBasicMaterial({color:k?col():col2()}));r.rotation.x=Math.PI/2;g.add(r);return r});g.scale.setScalar(.01);S.add(g);extra.add(g);
 const ru=[];for(let k=0;k<nr;k++)ru.push(P({tex:'rune'+k%6,norm:true,p:p.clone(),c:k%2?col():col2(),s0:R*.3,s1:R*.3,a0:1,a1:1,life:dur,rot:0},true));
 task(0,dur,lt=>{g.scale.setScalar(Math.max(.01,Math.min(lt/.2,1)*(lt>dur-.2?(dur-lt)/.2:1)));g.rotation.y=lt*1.4;rs[0].rotation.x=Math.PI/2+Math.sin(lt*2)*.6;rs[1].rotation.z=lt*2;rs[1].rotation.x=lt*1.3;ru.forEach((q,k)=>{const a=lt*2.2+k/nr*6.283;q.position.set(p.x+Math.cos(a)*R*.85,p.y+Math.sin(lt*3+k)*R*.4,p.z+Math.sin(a)*R*.85)})},()=>{S.remove(g);og.dispose()});return g}
const runeBurst=(p,n,sp=4)=>{for(let i=0;i<n;i++){const a=i/n*6.283;P({tex:'rune'+i%6,norm:true,p:p.clone(),v:V(Math.cos(a)*sp,rnd(.5,2),Math.sin(a)*sp),c:i%2?col():col2(),s0:.42,s1:.2,a0:1,a1:0,life:.8,drag:2,rot:0},true)}};
const runeRing=(p,s0,s1,life,vr=1.2)=>{D({tex:'runeRing',norm:true,p:p.clone().setY(.085),c:col(),s0,s1,a0:1,a1:0,life,vr});D({tex:'runeRing',norm:true,p:p.clone().setY(.08),c:col2(),s0:s0*.62,s1:s1*.62,a0:.9,a1:0,life,vr:-vr*1.6})};
function smokePuff(p,big=1){D({tex:'twirl_02',p:p.clone().setY(.08),c:0x2a0a44,norm:true,s0:.6,s1:2.6*big,a0:.8,a1:0,life:.9,vr:-4});flash(0x9a58f0,6,p.clone().setY(1),.5,5);
 QS({p:p.clone().setY(.9),n:Math.round(44*big),shape:new SphereEmitter({radius:.45*big,thickness:1}),life:[.7,1.3],speed:[.2,1],size:[.9*big,1.7*big],tex:'smoke_04',add:false,c1:0x9a58f0,c2:0x3a1466,a:.9,sz:[.5,1,1.3,1.5],grav:-1.3});
 QS({p:p.clone().setY(.9),n:22,shape:new SphereEmitter({radius:.5*big,thickness:1}),life:[.5,1],speed:[.4,1.6],size:[.5,1],tex:'smoke_04',c1:0xb06cff,c2:0x6a2ad0,a:.3,sz:[.6,1,1.2,1.3],grav:-1.6});
 for(let i=0;i<10;i++)P({tex:'star_06',p:p.clone().add(V(rnd(-.6,.6),rnd(.3,1.9),rnd(-.6,.6))),v:V(0,rnd(.3,1),0),c:0xd0a0ff,s0:.22,s1:0,life:rnd(.5,.9)},true)}
// ---------- patrulheiro: flecha encaixada, flecha cravada e disparos ----------
const AH=1;const ARW=()=>{const m=GL['arrow_bow.gltf'].scene.clone();m.scale.setScalar(1.3);S.add(m);extra.add(m);return m};
const aim=(m,p,dir)=>{m.position.copy(p);m.lookAt(p.clone().addScaledVector(dir,AH))};
function nock(T){const m=ARW();task(0,T,()=>{const a=handP('r'),b=handP('l'),dir=b.clone().sub(a);if(dir.length()<.08)dir.copy(TPOS).sub(hero.o.position);dir.normalize();aim(m,a.clone().addScaledVector(dir,.7),dir);
  if(!phys()&&Math.random()<.5)P({tex:tex(),p:a.clone().addScaledVector(dir,1.5),v:V(rnd(-.3,.3),rnd(.2,.8),rnd(-.3,.3)),c:Math.random()<.5?col():col2(),s0:.2,s1:0,life:.35})},()=>S.remove(m))}
function stick(p,dir,life=1){const m=ARW();aim(m,p.clone().addScaledVector(dir,-.4),dir);task(life-.25,.25,lt=>m.scale.setScalar(Math.max(.01,1.3*(1-lt/.25))),()=>S.remove(m));return m}
function shoot(to,{dur=.28,arc=.08,size=.6,from=handP('l'),done,keep=1}={}){const dir=to.clone().sub(from).normalize();fly({from,to,dur,arc,mesh:GL['arrow_bow.gltf'],z:1,size,done:()=>{stick(to,dir,keep);done&&done()}})}
function hit(strong){play(target,'Hit_A',{once:true,done:()=>play(target,'Idle_A')});if(strong)shake=Math.max(shake,.15);
 // marca da escola no alvo
 const c=chest(),k=sch.k;if(!['fo','ag','na','so','al'].includes(k))starPop(c,col(),strong?7:4);
 if(k==='fo'){sparks(c,strong?40:22,8);flames(TPOS.clone().setY(.2),{n:strong?16:8,r:.4});embers(c,{n:strong?30:16,r:.5});for(let i=0;i<4;i++)P({tex:'smoke_04',p:c.clone(),v:V(0,1,0),c:0x2a2020,norm:true,s0:.8,s1:2,a0:.6,a1:0,life:1.3})}
 else if(k==='ge'){snow({p:c.clone(),n:34,speed:[2,5.5],life:[.5,1],grav:3},()=>new SphereEmitter({radius:.25,thickness:1}));tmats.forEach(m=>{m.color.set(0x9fd8ff);m.emissive&&m.emissive.set(0x0a3a77)});at(1.6,()=>tmats.forEach(m=>{m.color.set(0xffffff);m.emissive&&m.emissive.set(0)}));for(let i=0;i<5;i++)spike(TPOS.clone().add(V(rnd(-.8,.8),0,rnd(-.8,.8))),rnd(.6,1.2))}
 else if(k==='ar'){arcPrism(c,strong?.8:.6,.7,4);runeRing(TPOS,.6,strong?3:2.2,.9);runeBurst(c,strong?8:5)}
 else if(k==='ra'){for(let i=0;i<4;i++)at(i*.05,()=>bolt(c.clone().add(V(0,3,0)),c.clone().add(V(rnd(-.3,.3),-.8,rnd(-.3,.3))),col(),.06,.25))}
 else if(k==='al'){gflames(TPOS.clone().setY(.15),{n:strong?26:12,r:.5,size:[.6,1.2]});for(let i=0;i<(strong?5:3);i++){const a=rnd(0,6.28);wisp(c.clone().add(V(Math.cos(a)*.3,0,Math.sin(a)*.3)),V(Math.cos(a)*1.3,rnd(1.6,2.6),Math.sin(a)*1.3),.9,.34)}D({tex:'circle_05',p:TPOS.clone().setY(.07),c:col(),s0:.5,s1:2.6,a0:.8,a1:0,life:.5})}
 else if(k==='so'){if(strong)implode(c,1.2);else crescents(c,5,4);voidPool(TPOS,1.3,1.2);voidDome(c.clone(),strong?1.5:1.1,strong?1:.7,{grow:.18});smokeBig(c.clone().setY(.5),strong?8:4,.9,2);vEmbers(c,strong?22:12,.5,1.2);D({tex:'twirl_02',p:TPOS.clone().setY(.07),c:0x0a0214,norm:true,s0:1,s1:2.4,a0:.45,a1:0,life:1.2,vr:-4});for(let i=0;i<4;i++)P({tex:'smoke_04',p:TPOS.clone().add(V(rnd(-1,1),.3,rnd(-1,1))),v:V(0,rnd(.4,1),0),c:0x3a1a5a,norm:true,s0:.8,s1:1.8,a0:.7,a1:0,life:1.2})}
 else if(k==='na'){ringPts(TPOS,.6,strong?3:2,(q,i)=>tendril(q,rnd(1.4,1.9),1.2,{...(i%2?ROOT:VINE),lean:TPOS,r:.12}));leaves(c,{n:strong?34:18,r:.3,sp:[2,5]});bloom3(TPOS,1,strong?5:3)}
 else if(k==='te'){D({tex:'clock',p:TPOS.clone().setY(.09),c:col(),s0:.6,s1:2.8,a0:1,a1:0,life:1.2,vr:-2});astro(c,.9,1.2);target.m.timeScale=.2;at(1.4,()=>target.m.timeScale=1)}
 else if(k==='ar'){D({tex:'circle_05',p:TPOS.clone().setY(.07),c:col(),s0:.6,s1:3.6,a0:1,a1:0,life:.7})}
 else if(k==='ag'){splash(TPOS.clone().setY(.15),strong?1:.65);drops({p:c.clone(),n:strong?36:20,life:[.4,.7],speed:[2,5]},()=>new SphereEmitter({radius:.25,thickness:1}));tmats.forEach(m=>{m.color.set(0xa8d8ff)});at(1,()=>tmats.forEach(m=>m.color.set(0xffffff)))}
 if(necro()&&!phys()){skulls(c,strong?3:2);at(.15,()=>soul(c,hero.o.position.clone().add(V(0,1.2,0))))}
 if(k!=='fo'&&k!=='na'&&k!=='so'&&k!=='al')burst(c,18,col(),phys()?'spark_05':tex(),4);flash(col(),phys()?8:sch.k==='ag'?5:16,c,.35)}
// explosão com a marca da escola em qualquer ponto (morteiro, etc.)
function schoolBlast(Q,strong=true){ // marca da escola no alvo
 const c=Q.clone().setY(1),k=sch.k;if(!['fo','ag','na','so','al'].includes(k))starPop(c,col(),strong?7:4);
 if(k==='fo'){sparks(c,strong?40:22,8);flames(Q.clone().setY(.2),{n:strong?16:8,r:.4});embers(c,{n:strong?30:16,r:.5});for(let i=0;i<4;i++)P({tex:'smoke_04',p:c.clone(),v:V(0,1,0),c:0x2a2020,norm:true,s0:.8,s1:2,a0:.6,a1:0,life:1.3})}
 else if(k==='ge'){snow({p:c.clone(),n:34,speed:[2,5.5],life:[.5,1],grav:3},()=>new SphereEmitter({radius:.25,thickness:1}));[].forEach(m=>{m.color.set(0x9fd8ff);m.emissive&&m.emissive.set(0x0a3a77)});at(1.6,()=>[].forEach(m=>{m.color.set(0xffffff);m.emissive&&m.emissive.set(0)}));for(let i=0;i<5;i++)spike(Q.clone().add(V(rnd(-.8,.8),0,rnd(-.8,.8))),rnd(.6,1.2))}
 else if(k==='ar'){arcPrism(c,strong?.8:.6,.7,4);runeRing(Q,.6,strong?3:2.2,.9);runeBurst(c,strong?8:5)}
 else if(k==='ra'){for(let i=0;i<4;i++)at(i*.05,()=>bolt(c.clone().add(V(0,3,0)),c.clone().add(V(rnd(-.3,.3),-.8,rnd(-.3,.3))),col(),.06,.25))}
 else if(k==='al'){gflames(Q.clone().setY(.15),{n:strong?26:12,r:.5,size:[.6,1.2]});for(let i=0;i<(strong?5:3);i++){const a=rnd(0,6.28);wisp(c.clone().add(V(Math.cos(a)*.3,0,Math.sin(a)*.3)),V(Math.cos(a)*1.3,rnd(1.6,2.6),Math.sin(a)*1.3),.9,.34)}D({tex:'circle_05',p:Q.clone().setY(.07),c:col(),s0:.5,s1:2.6,a0:.8,a1:0,life:.5})}
 else if(k==='so'){if(strong)implode(c,1.2);else crescents(c,5,4);voidPool(Q,1.3,1.2);voidDome(c.clone(),strong?1.5:1.1,strong?1:.7,{grow:.18});smokeBig(c.clone().setY(.5),strong?8:4,.9,2);vEmbers(c,strong?22:12,.5,1.2);D({tex:'twirl_02',p:Q.clone().setY(.07),c:0x0a0214,norm:true,s0:1,s1:2.4,a0:.45,a1:0,life:1.2,vr:-4});for(let i=0;i<4;i++)P({tex:'smoke_04',p:Q.clone().add(V(rnd(-1,1),.3,rnd(-1,1))),v:V(0,rnd(.4,1),0),c:0x3a1a5a,norm:true,s0:.8,s1:1.8,a0:.7,a1:0,life:1.2})}
 else if(k==='na'){ringPts(Q,.6,strong?3:2,(q,i)=>tendril(q,rnd(1.4,1.9),1.2,{...(i%2?ROOT:VINE),lean:Q,r:.12}));leaves(c,{n:strong?34:18,r:.3,sp:[2,5]});bloom3(Q,1,strong?5:3)}
 else if(k==='te'){D({tex:'clock',p:Q.clone().setY(.09),c:col(),s0:.6,s1:2.8,a0:1,a1:0,life:1.2,vr:-2});astro(c,.9,1.2);}
 else if(k==='ar'){D({tex:'circle_05',p:Q.clone().setY(.07),c:col(),s0:.6,s1:3.6,a0:1,a1:0,life:.7})}
 else if(k==='ag'){splash(Q.clone().setY(.15),strong?1:.65);drops({p:c.clone(),n:strong?36:20,life:[.4,.7],speed:[2,5]},()=>new SphereEmitter({radius:.25,thickness:1}));[].forEach(m=>{m.color.set(0xa8d8ff)});at(1,()=>[].forEach(m=>m.color.set(0xffffff)))}
 if(necro()&&!phys()){skulls(c,strong?3:2);at(.15,()=>soul(c,hero.o.position.clone().add(V(0,1.2,0))))}
 if(k!=='fo'&&k!=='na'&&k!=='so'&&k!=='al')burst(c,18,col(),phys()?'spark_05':tex(),4);flash(col(),phys()?8:sch.k==='ag'?5:16,c,.35)}
function burst(p,n,c,tx='spark_05',sp=4,life=.5,s0=.5,s1=.1,g=4){for(let i=0;i<n;i++){const v=V(rnd(-1,1),rnd(0,1.2),rnd(-1,1)).normalize().multiplyScalar(rnd(sp*.4,sp));P({tex:tx,p,v,c,s0,s1,life:rnd(life*.6,life),g,drag:1.5})}}
function bolt(a,b,c,w=.07,life=.22,jag=.5){const RA=sch.k==='ra'&&!RELP;if(RA){c=colR2();w*=.42}const pts=[];const n=10;for(let i=0;i<=n;i++){const p=a.clone().lerp(b,i/n);if(i&&i<n)p.add(V(rnd(-jag,jag),rnd(-jag,jag),rnd(-jag,jag)));pts.push(p)}
 const ms=[[w*(RA?2.6:3.6),c,RA?.3:.22],[w*1.1,new THREE.Color(c).lerp(new THREE.Color(0xffffff),.1).getHex(),RA?.95:.55]].map(([r,col,o])=>{const m=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),40,r,5),new THREE.MeshBasicMaterial({color:col,transparent:true,opacity:o,blending:THREE.AdditiveBlending,depthWrite:false}));S.add(m);extra.add(m);return m});
 task(0,life,()=>ms.forEach(m=>m.material.opacity*=.92),()=>ms.forEach(m=>{S.remove(m);m.geometry.dispose()}))}
const iceMat=new THREE.MeshStandardMaterial({color:0xaeefff,emissive:0x2a8cff,emissiveIntensity:.6,transparent:true,opacity:.85,roughness:.1});
function flakeMesh(sz=1){const g=new THREE.Group();const arm=(len,r)=>{const c=new THREE.ConeGeometry(r,len,5);c.translate(0,len/2,0);return c};
 for(let i=0;i<6;i++){const a=new THREE.Group();a.rotation.z=i*Math.PI/3;a.add(new THREE.Mesh(arm(.52*sz,.05*sz),iceMat));for(const sg of [1,-1]){const b=new THREE.Mesh(arm(.2*sz,.03*sz),iceMat);b.position.y=.24*sz;b.rotation.z=sg*.9;a.add(b)}g.add(a)}
 for(const sg of [1,-1]){const z=new THREE.Mesh(arm(.3*sz,.05*sz),iceMat);z.rotation.x=sg*Math.PI/2;g.add(z)}g.add(new THREE.Mesh(new THREE.OctahedronGeometry(.1*sz,0),iceMat));return g}
function snow(o,sh){return QS({life:[.6,1.1],speed:[.3,1.2],size:[.12,.26],grav:1.2,wob:1.4,...o,shape:sh(),tex:'flake',c1:0xffffff,c2:col(),sz:[.6,1,1,.5]})}
function spike(p,h,r=.22,stay=1.4){const m=new THREE.Mesh(new THREE.ConeGeometry(r,h,6),iceMat);m.position.copy(p);m.rotation.set(rnd(-.3,.3),rnd(0,6),rnd(-.3,.3));m.scale.setScalar(.01);S.add(m);extra.add(m);
 task(0,stay+.3,lt=>{const k=lt<.12?lt/.12:lt>stay?Math.max(0,1-(lt-stay)/.3):1;m.scale.setScalar(Math.max(k,.01));m.position.y=p.y+h/2*k},()=>S.remove(m))}
function core(c,size){const s=size>0?P({tex:'sparkle',p:V(),c,s0:size*1.15,s1:size*1.15,a0:1,a1:1,life:99,vr:5},true):{position:V(),material:{}};const l=getL(c,10,6);return{move(p){s.position.copy(p);l.position.copy(p)},kill(){s.material.opacity=0;freeL(l);if(size>0)starPop(s.position.clone(),c,4,2.6,.36)}}}
function trail(p,size=1){const k=sch.k;if(phys())return;
 if(k==='fo'){P({tex:'flame_03',p:p.clone(),v:V(0,rnd(.6,1.4),0),c:Math.random()<.5?0xff7a1e:0xffc040,s0:.5*size,s1:.08,life:.32,vr:3});if(Math.random()<.5)P({tex:'ember',p:p.clone(),v:V(rnd(-.8,.8),rnd(.2,1.6),rnd(-.8,.8)),c:0xffb030,s0:.12,s1:.03,life:.7,g:-1},true);P({tex:'smoke_04',p:p.clone(),v:V(0,.5,0),c:0x3a2a28,norm:true,s0:.4*size,s1:1*size,a0:.5,a1:0,life:.6})}
 else if(k==='al'){P({tex:'flame_03',_st:1,norm:true,p:p.clone(),v:V(0,rnd(.6,1.4),0),c:Math.random()<.5?0x1fd04a:0x6ad81e,s0:.55*size,s1:.08,a0:.6,a1:0,life:.32,vr:3});if(Math.random()<.5)P({tex:'ember',_st:1,p:p.clone(),v:V(rnd(-.8,.8),rnd(.2,1.6),rnd(-.8,.8)),c:0xb6ff5a,s0:.12,s1:.03,life:.7,g:-1},true)}
 else if(k==='so'){if(Math.random()<.4)vEmbers(p,1,.2);P({tex:'smoke_04',p:p.clone(),c:0x1a0640,norm:true,s0:.5*size,s1:1*size,a0:.8,a1:0,life:.6});if(Math.random()<.7)P({tex:'t_so',norm:true,p:p.clone().add(V(rnd(-.2,.2),rnd(-.2,.2),rnd(-.2,.2))),v:V(rnd(-.8,.8),rnd(-.3,.8),rnd(-.8,.8)),c:Math.random()<.5?0x7a1fe0:0xe01fa8,s0:.32*size,s1:.05,a0:1,a1:0,life:.5,vr:rnd(-8,8)},true)}
 else if(k==='na'){if(Math.random()<.6)P({tex:'leaf',p:p.clone(),v:V(rnd(-.6,.6),rnd(0,.8),rnd(-.6,.6)),c:Math.random()<.7?col():col2(),norm:true,s0:.26*size,s1:.18*size,a0:1,a1:0,life:.6,vr:4,g:2})}
 else if(k==='ag'){for(let j=0;j<2;j++)P({tex:'drop',norm:true,p:p.clone().add(V(rnd(-.15,.15),rnd(-.15,.15),rnd(-.15,.15))),v:V(rnd(-.8,.8),rnd(-.2,1),rnd(-.8,.8)),c:[0xffffff,col(),col2()][Math.floor(rnd(0,3))],s0:rnd(.07,.14)*size,s1:.03,life:.6,g:9},true)}
 else P({tex:tex(),p:p.clone(),v:V(rnd(-.4,.4),rnd(-.2,.4),rnd(-.4,.4)),c:col(),s0:.4*size,s1:0,life:.45,vr:3})}
function fly({from,to,dur=.5,arc=.4,mesh=null,size=1,spin=0,z=0,done,follow}){const o=phys()&&mesh?null:core(col(),phys()?.9*size:0);let m=null;
 if(mesh){m=mesh.scene.clone();m.scale.setScalar(1.3);S.add(m);extra.add(m)}
 const sk=sch.k,dir0=to.clone().sub(from).normalize(),side0=V(-dir0.z,0,dir0.x);let deco=null;
 if(!phys()){if(sk==='fo'){deco=new THREE.Object3D();S.add(deco);extra.add(deco);deco.userData.qs=[flames(from.clone(),{loop:true,rate:110,shape:new SphereEmitter({radius:.14*size,thickness:1}),sp:[.2,.9],life:[.16,.3],size:[.45*size,.85*size]}),embers(from.clone(),{loop:true,rate:70,r:.15,up:1.2,sp:[.3,1.4],life:[.5,1]}),QS({p:from.clone(),loop:true,rate:50,shape:new SphereEmitter({radius:.1,thickness:1}),life:[.2,.45],speed:[1.5,4],size:[.05,.09],grav:9,mode:RenderMode.StretchedBillBoard,sf:.045,lf:1.2,tex:'ember',grad:FG,c1:0xffffff})]}
  else if(sk==='ge'){deco=flakeMesh(.85*size);S.add(deco);extra.add(deco);deco.userData.qs=[snow({p:from.clone(),loop:true,rate:110},()=>new SphereEmitter({radius:.22*size,thickness:1})),QS({p:from.clone(),loop:true,rate:26,shape:new SphereEmitter({radius:.15,thickness:1}),life:[.4,.7],speed:[.1,.4],size:[.5,.9],tex:'smoke_04',add:false,c1:0xe6f6ff,c2:0xbfe4ff,a:.3,sz:[.5,1,1.2,1.4]})]}
  else if(sk==='te'){deco=new THREE.Group();const rg=new THREE.Mesh(new THREE.TorusGeometry(.32*size,.04,8,32),goldMat());deco.add(rg);for(const [l,a] of [[.3,0],[.2,1.9]]){const h=new THREE.Mesh(new THREE.BoxGeometry(.035,l*size,.035),goldMat());h.geometry.translate(0,l*size/2,0);h.rotation.z=a;deco.add(h)}S.add(deco);extra.add(deco);deco.userData.echo=1}
  else if(sk==='so'){deco=voidOrb(from.clone(),.3*size,99)}
  else if(sk==='al'){deco=P({tex:'skull',_st:1,norm:true,p:from.clone(),c:0x8fd89a,s0:.8*size,s1:.8*size,a0:.85,a1:.85,life:99,rot:0},true)}
  else if(sk==='na'){const gg=new THREE.ConeGeometry(.11*size,.8*size,6);gg.rotateX(Math.PI/2);deco=new THREE.Mesh(gg,new THREE.MeshStandardMaterial({color:0x6a4a22,emissive:0x2a5a12,emissiveIntensity:.5,roughness:.6}));S.add(deco);extra.add(deco);deco.userData.qs=[leaves(from.clone(),{loop:true,rate:60,shape:new SphereEmitter({radius:.15,thickness:1}),sp:[.3,1.2],life:[.5,.9],size:[.16,.28]})]}
  else if(sk==='ar'){deco=new THREE.Group();deco.add(new THREE.Mesh(new THREE.OctahedronGeometry(.2*size,0),new THREE.MeshStandardMaterial({color:col(),emissive:col(),emissiveIntensity:1.2,roughness:.2})));const rr=new THREE.Mesh(new THREE.TorusGeometry(.36*size,.02,6,28),new THREE.MeshBasicMaterial({color:col2()}));deco.add(rr);S.add(deco);extra.add(deco)}
  else if(sk==='ag'){const gg=new THREE.SphereGeometry(.24*size,18,14);gg.scale(.8,.8,2);deco=new THREE.Mesh(gg,wMat());S.add(deco);extra.add(deco);deco.userData.w=1;deco.userData.qs=[...drops({p:from.clone(),loop:true,rate:150,life:[.35,.6],speed:[.4,1.6],grav:8},()=>new SphereEmitter({radius:.18*size,thickness:1})),ribbons({p:from.clone(),loop:true,rate:26,speed:[.6,1.8],life:[.3,.5],grav:7,size:[.04,.08]},()=>new SphereEmitter({radius:.12*size,thickness:1}))]}}
 const nsk=necro()&&!phys()&&!mesh?P({tex:'skull',p:from.clone(),c:col2(),s0:.6*size,s1:.6*size,a0:1,a1:1,life:99,rot:0},true):null;let prev=from.clone(),ec=0;
 const TK=task(0,dur,(lt,dt)=>{const k=Math.min(lt/dur,1);let p=from.clone().lerp(to,k);p.y+=Math.sin(k*Math.PI)*arc;if(follow){const q=follow();if(q)p=q;else TK.dur=0}o&&o.move(p);trail(p,size);if(nsk)nsk.position.copy(p).add(V(0,.25*size,0));
  if(sk==='ra'&&!phys()){bolt(prev.clone().lerp(p,-1.2),p.clone(),col(),.05*size,.1,.18);if(Math.random()<.5)bolt(p.clone(),p.clone().add(V(rnd(-.8,.8),rnd(-.6,.6),rnd(-.8,.8))),col2(),.022,.08,.25);prev=p.clone()}
  if(deco&&deco.userData.echo&&(ec+=dt)>.05){ec=0;const e=new THREE.Mesh(new THREE.TorusGeometry(.32*size,.03,6,24),new THREE.MeshBasicMaterial({color:col2(),transparent:true,opacity:.7,blending:THREE.AdditiveBlending,depthWrite:false}));e.position.copy(p);e.quaternion.copy(deco.quaternion);S.add(e);extra.add(e);task(0,.35,l2=>{e.material.opacity=.7*(1-l2/.35);e.scale.setScalar(1+l2*1.5)},()=>S.remove(e))}
  if(deco){if(deco.isSprite)deco.position.copy(p);else{deco.position.copy(p);deco.lookAt(to);deco.rotateZ(lt*14);(deco.userData.qs||[]).forEach(q=>q.emitter.position.copy(p));if(deco.userData.w){const w=1+Math.sin(lt*30)*.12;deco.scale.set(w,2-w,1+(w-1)*.5)}}}
  if(!phys()){if(sk==='ar'){for(let j=0;j<2;j++){const a=lt*22+j*3.14;const q=p.clone().addScaledVector(side0,Math.cos(a)*.35*size);q.y+=Math.sin(a)*.35*size;P({tex:'magic_02',p:q,c:j?col():col2(),s0:.4*size,s1:0,life:.45})}}
   else if(sk==='so'){for(let j=0;j<2;j++){const a=lt*10+j*3.14;P({tex:'smoke_04',p:p.clone().add(V(Math.cos(a)*.4,Math.sin(a*1.3)*.3,Math.sin(a)*.4)),c:j?col():col2(),norm:!!j,s0:.5,s1:.1,a0:.8,a1:0,life:.5})}}
   else if(sk==='te'){P({tex:'star_06',p:p.clone().addScaledVector(dir0,-.3),v:V(0,.4,0),c:Math.random()<.5?col():col2(),s0:.3,s1:0,life:.8});}
}
  if(m){m.position.copy(p);const dir=to.clone().sub(from);m.lookAt(p.clone().add(dir));if(spin)m.rotateX(lt*spin);else if(z){const k=Math.min(lt/dur,.98),e=.02;const q=a=>{const v=from.clone().lerp(to,a);v.y+=Math.sin(a*Math.PI)*arc;return v};m.lookAt(p.clone().add(q(k+e).sub(q(k))))}else m.rotateX(Math.PI/2)}},
  ()=>{o&&o.kill();if(nsk)nsk.material.opacity=0;if(m)S.remove(m);if(deco){if(deco.isSprite)deco.material.opacity=0;else{S.remove(deco);qend(...(deco.userData.qs||[]))}}done&&done()})}
function arc(p,face,c){// meia-lua de corte
 for(let i=0;i<14;i++){const a=-1.1+i/13*2.2+face;P({tex:phys()?'trace_03':tex(),p:p.clone().add(V(Math.sin(a)*.9,rnd(-.15,.25)+(i-7)*.04,Math.cos(a)*.9)),c,s0:.55,s1:.1,life:.3,rot:a})}}

// efeito de chão em camadas, próprio de cada escola
function ground(p,R=1.5,dur=1.2,big=1){const c=col(),c2=col2(),k=sch.k,g=p.clone().setY(.07);
 if(k==='ag'){whirl(p,R,dur,big);return}
 if(k==='fo'){fireGround(p,R,dur,big);return}
 if(necro()&&k!=='fi'){const sk3=[0,1,2,3,4].map(i=>P({tex:'skull',p:p.clone(),c:i%2?col():col2(),s0:.42,s1:.42,a0:1,a1:1,life:dur,rot:0},true));task(0,dur,lt=>sk3.forEach((q,i)=>{const a=i/5*6.283+lt*2.5;q.position.set(p.x+Math.cos(a)*R*.9,.4+lt*1.2,p.z+Math.sin(a)*R*.9);q.material.opacity=1-lt/dur}))}
 if(k==='so'){shadowGround(p,R,dur,big);return}
 if(k==='al'){soulGround(p,R,dur,big);return}
 if(k==='te'){clockGround(p,R,dur,big);return}
 if(k==='na'){natureGround(p,R,dur,big);return}
 D({tex:'circle_05',p:g,c,s0:R*.6,s1:R*2.4,a0:.7,a1:0,life:dur*.7});
 D({tex:'circle_03',p:g.clone().setY(.075),c:c2,s0:R*2.2,s1:R*1.6,a0:.9,a1:0,life:dur,vr:-1.6});
 if(k!=='ge')D({tex:'light_02',p:g.clone().setY(.08),c,s0:R*1.2,s1:R*2.2,a0:.35,a1:0,life:dur*.5});
 if(k==='ar'){runeRing(p,R*1.4,R*2.6,dur+.3);arcPrism(p.clone().setY(1.5),R*.5,dur);at(dur*.8,()=>runeBurst(p.clone().setY(.6),8,3.5))}else if(k!=='fi'&&k!=='ag')D({tex:'symbol_02',p:g.clone().setY(.085),c:c2,s0:R*.8,s1:R*1.9,a0:1,a1:0,life:dur,vr:2.2});
 flash(c,(k==='ge'?4:10)*big,p.clone().add(V(0,1,0)),dur*.6,7);
 const ring=(n,fn)=>{for(let i=0;i<n;i++){const a=i/n*6.283;fn(p.clone().add(V(Math.cos(a)*R,0,Math.sin(a)*R)),a,i)}};
 if(k==='fo'){ring(10,(q,a,i)=>at(i*.03,()=>{for(let j=0;j<5;j++)P({tex:'flame_03',p:q.clone().add(V(0,.2+j*.25,0)),v:V(0,rnd(2.5,4.5),0),c:j%2?c:c2,s0:.9*big,s1:.1,life:rnd(.4,.7),vr:3})}));
  task(0,dur,()=>{if(Math.random()<.7)P({tex:'fire_01',p:p.clone().add(V(rnd(-R,R)*.6,.2,rnd(-R,R)*.6)),v:V(0,rnd(3,6),0),c,s0:1.2*big,s1:.2,life:.6,vr:4});if(Math.random()<.5)P({tex:'smoke_04',p:p.clone().add(V(rnd(-1,1),1.5,rnd(-1,1))),v:V(0,1.2,0),c:0x2a2020,norm:true,s0:1,s1:2.6,a0:.5,a1:0,life:1.4})});
  D({tex:'scorch_02',p:g.clone().setY(.065),c:0x000000,norm:true,s0:R*2.2,s1:R*2.2,a0:.8,a1:0,life:dur+2})}
 else if(k==='ge'){ring(9,(q,a,i)=>at(i*.04,()=>spike(q.clone().multiplyScalar(1).add(V(0,0,0)),rnd(.9,1.8)*big,.26,dur+.6)));at(.2,()=>spike(p.clone(),2.2*big,.4,dur+.4));
  task(0,dur+.6,()=>{if(Math.random()<.9)P({tex:'flake',p:p.clone().add(V(rnd(-R,R),rnd(2,3.2),rnd(-R,R))),v:V(rnd(-.3,.3),-1.4,rnd(-.3,.3)),c:Math.random()<.5?0xffffff:c2,s0:rnd(.14,.26),s1:.1,life:1.6,vr:rnd(-3,3)},true);if(Math.random()<.3)P({tex:'smoke_04',p:p.clone().add(V(rnd(-R,R),.3,rnd(-R,R))),c:0xcfefff,norm:true,s0:1,s1:2.2,a0:.35,a1:0,life:1.4})})}
 else if(k==='ra'){for(let i=0;i<6;i++)at(i*dur/6,()=>{const q=p.clone().add(V(rnd(-R,R),0,rnd(-R,R)));bolt(q.clone().add(V(rnd(-1,1),7,rnd(-1,1))),q.clone().setY(.1),i%2?c2:c,.07*big,.25,.6);burst(q.clone().setY(.2),10,c,'spark_06',4,.4,.4,.05,6);flash(c2,10,q.clone().setY(1),.25,6);shake=Math.max(shake,.08)});
  task(0,dur,()=>{if(Math.random()<.5){const a=rnd(0,6.28),b=a+rnd(.4,1);bolt(p.clone().add(V(Math.cos(a)*R,.15,Math.sin(a)*R)),p.clone().add(V(Math.cos(b)*R,.15,Math.sin(b)*R)),c,.03,.1,.25)}})}
 else if(k==='so'){D({tex:'twirl_02',p:g.clone().setY(.09),c:c2,norm:true,s0:R*2.8,s1:R*1.2,a0:.9,a1:0,life:dur+.6,vr:-3});
  for(let t=0;t<5;t++){const a0=t/5*6.283;task(t*.06,dur,(lt)=>{const h=lt*3.2,a=a0+lt*3;const q=p.clone().add(V(Math.cos(a)*R*(1-lt/dur*.6),h,Math.sin(a)*R*(1-lt/dur*.6)));P({tex:'smoke_04',p:q,c:t%2?c:c2,norm:t%2===1,s0:.7,s1:.1,a0:.9,a1:0,life:.5})})}
  task(0,dur,()=>{if(Math.random()<.6)P({tex:'smoke_04',p:p.clone().add(V(rnd(-R,R),.2,rnd(-R,R))),v:V(0,rnd(.5,1.5),0),c:0x1a0830,norm:true,s0:1,s1:2.4,a0:.7,a1:0,life:1.3})})}
 else if(k==='te'){D({tex:'circle_03',p:g.clone().setY(.09),c,s0:R*2.6,s1:R*2.6,a0:1,a1:0,life:dur+.4,vr:.6});D({tex:'symbol_02',p:g.clone().setY(.095),c:c2,s0:R*1.6,s1:R*1.6,a0:1,a1:0,life:dur+.4,vr:-1.2});
  const hand=new THREE.Mesh(new THREE.BoxGeometry(.08,.02,R*.9),new THREE.MeshBasicMaterial({color:c,transparent:true,blending:THREE.AdditiveBlending}));hand.position.copy(g).setY(.12);S.add(hand);extra.add(hand);task(0,dur+.4,lt=>{hand.rotation.y=-Math.floor(lt*6)*.52;hand.position.x=g.x+Math.sin(hand.rotation.y)*-R*.45;hand.position.z=g.z+Math.cos(hand.rotation.y)*-R*.45},()=>S.remove(hand));
  task(0,dur+.4,()=>{if(Math.random()<.7)P({tex:'star_06',p:p.clone().add(V(rnd(-R,R),rnd(0,.4),rnd(-R,R))),v:V(0,rnd(.6,1.4),0),c:Math.random()<.5?c:c2,s0:.22,s1:.05,life:1.6})})}
 else if(k==='ar'){for(let r=0;r<8;r++){const s0=P({tex:'symbol_02',p:p.clone(),c:r%2?c:c2,s0:.5,s1:.5,a0:1,a1:1,life:dur});const a0=r/8*6.283;task(0,dur,lt=>{const a=a0+lt*3;s0.position.set(p.x+Math.cos(a)*R*.9,.3+lt*2.2,p.z+Math.sin(a)*R*.9);s0.material.opacity=1-lt/dur})}
  task(0,dur,()=>{if(Math.random()<.8)P({tex:'magic_02',p:p.clone().add(V(rnd(-R,R)*.7,.1,rnd(-R,R)*.7)),v:V(0,rnd(2,4),0),c:Math.random()<.5?c:c2,s0:.5,s1:0,life:.8,vr:2})});
  const col3=new THREE.Mesh(new THREE.CylinderGeometry(R*.5,R*.7,4,24,1,true),new THREE.MeshBasicMaterial({color:c,map:TX.fadeV,transparent:true,opacity:.14,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,depthWrite:false}));col3.position.copy(p).setY(2);S.add(col3);extra.add(col3);task(0,dur,lt=>{col3.material.opacity=.14*(1-lt/dur);col3.scale.set(1+lt,1,1+lt)},()=>S.remove(col3))}
 else if(k==='ag')whirl(p,R,dur,big);
 else {burst(p.clone().setY(.2),26,0xc8b89a,'smoke_04',3,.8,.6,1.4,2);burst(p.clone().setY(.3),14,0x8a7a6a,'spark_05',5,.6,.25,.05,9)}}

function floatTxt(t,p,fc='#7dff9a',sc='#0b2a14'){return;const cv=document.createElement('canvas');cv.width=160;cv.height=64;const x=cv.getContext('2d');x.font='800 44px Inter,sans-serif';x.textAlign='center';x.lineWidth=7;x.strokeStyle=sc;x.strokeText(t,80,48);x.fillStyle=fc;x.fillText(t,80,48);
 const tx=new THREE.CanvasTexture(cv);tx.colorSpace=THREE.SRGBColorSpace;const m=new THREE.SpriteMaterial({map:tx,transparent:true,depthWrite:false,depthTest:false});const sp=new THREE.Sprite(m);sp.scale.set(1.3,.52,1);sp.position.copy(p);S.add(sp);extra.add(sp);
 task(0,1.1,lt=>{sp.position.y=p.y+lt*1.1;m.opacity=1-Math.max(0,lt-.6)/.5},()=>{S.remove(sp);tx.dispose();m.dispose()})}

// carga da escola na mão durante a preparação e rastro da arma no golpe
function charge(T,side='r'){if(phys())return;const k=sch.k;if(necro()){const sk2=[0,1].map(()=>P({tex:'skull',p:V(),c:col2(),s0:.3,s1:.3,a0:1,a1:1,life:T,rot:0},true));task(0,T,lt=>{const h=handP(side);sk2.forEach((q,i)=>{const a=lt*4+i*3.14;q.position.set(h.x+Math.cos(a)*.45,h.y+.1,h.z+Math.sin(a)*.45)})})}
 if(k==='al'){[0,1,2].forEach(i=>wisp(handP(side),null,T,.24,(q,lt)=>{const a=lt*5+i*2.094,h=hero.o.position;q.set(h.x+Math.cos(a)*.75,.5+i*.45+Math.sin(lt*3+i)*.15,h.z+Math.sin(a)*.75)}))}
 if(k==='so'){task(0,T,()=>{if(Math.random()<.4)vEmbers(hero.o.position.clone().setY(.2),1,.6)});voidOrb(handP(side),.16,T,(m,lt)=>{m.position.copy(handP(side));m.scale.setScalar(Math.min(lt/T*1.4,1)*(1+Math.sin(lt*20)*.1))})}
 if(k==='na')ringPts(hero.o.position,.55,2,q=>tendril(q,rnd(.7,1.1),T,{...VINE,r:.07,amp:.25}));
 const fq=k==='fo'?[flames(handP(side),{loop:true,rate:45,r:.08,sp:[.6,1.5],life:[.25,.45],size:[.3,.6]}),embers(handP(side),{loop:true,rate:35,r:.12,up:2})]:[];const runes=k==='ar'?[0,1,2,3,4,5].map(i=>P({tex:'rune'+i,norm:true,rot:0,p:V(),c:i%2?col():col2(),s0:.3,s1:.3,a0:1,a1:1,life:T})):[];
 let hg=null;if(k==='te'){hg=P({tex:'clock',p:V(),c:col(),s0:1.1,s1:1.1,a0:1,a1:1,life:T,vr:-5,rot:0},true)}
 const l=flash(col(),6,handP(side),T,5);
 task(0,T,lt=>{const h=handP(side);l.position.copy(h);l.intensity=rnd(3,9);
  if(k==='ar'){runes.forEach((r,i)=>{const a=lt*5+i/6*6.28;r.position.set(h.x+Math.cos(a)*.5,h.y+Math.sin(lt*3+i)*.15,h.z+Math.sin(a)*.5)});if(Math.random()<.5)P({tex:'magic_02',p:h,v:V(rnd(-.5,.5),rnd(.2,.8),rnd(-.5,.5)),c:col(),s0:.25,s1:0,life:.5})}
  else if(k==='fo'){fq.forEach(q=>q.emitter.position.copy(h));if(Math.random()<.06)sparks(h.clone(),6,4)}
  else if(k==='ge'){const a=rnd(0,6.28),r=.8;P({tex:'flake',vr:4,p:h.clone().add(V(Math.cos(a)*r,rnd(-.3,.5),Math.sin(a)*r)),v:V(-Math.cos(a)*r*2,0,-Math.sin(a)*r*2),c:col2(),s0:.3,s1:.05,life:.45})}
  else if(k==='ra'){if(Math.random()<.6)P({tex:'spark_06',p:h.clone().add(V(rnd(-.2,.2),rnd(-.2,.2),rnd(-.2,.2))),c:col2(),s0:rnd(.3,.5),s1:0,life:.12});if(Math.random()<.15)bolt(h,h.clone().add(V(rnd(-.7,.7),rnd(-.2,.8),rnd(-.7,.7))),col(),.025,.08,.2);if(Math.random()<.3)P({tex:'spark_06',p:hero.o.position.clone().add(V(rnd(-.4,.4),rnd(1.8,2.4),rnd(-.4,.4))),c:col(),s0:.35,s1:0,life:.12})}
  else if(k==='so'){P({tex:'smoke_04',p:hero.o.position.clone().add(V(rnd(-.4,.4),rnd(.4,1.4),rnd(-.4,.4))),v:V(0,rnd(.3,.8),0),c:Math.random()<.5?0x1a0830:col(),norm:true,s0:.5,s1:1.2,a0:.7,a1:0,life:.8})}
  else if(k==='na'){const a=rnd(0,6.28)+lt*4,r=.7;if(Math.random()<.6)P({tex:'leaf',p:h.clone().add(V(Math.cos(a)*r,rnd(-.3,.45),Math.sin(a)*r)),v:V(-Math.cos(a)*r*1.6+Math.sin(a)*2,.3,-Math.sin(a)*r*1.6-Math.cos(a)*2),c:Math.random()<.7?col():col2(),norm:true,s0:.26,s1:.14,a0:1,a1:0,life:.5,vr:5})}
  else if(k==='ag'){for(let j=0;j<2;j++){const a=rnd(0,6.28),r=.75;P({tex:'drop',norm:true,p:h.clone().add(V(Math.cos(a)*r,rnd(-.3,.45),Math.sin(a)*r)),v:V(-Math.cos(a)*r*2.2+Math.sin(a)*1.5,.2,-Math.sin(a)*r*2.2-Math.cos(a)*1.5),c:[0xffffff,col(),col2()][Math.floor(rnd(0,3))],s0:rnd(.08,.15),s1:.04,life:.42},true)}}
  else if(k==='te'){hg.position.copy(hero.o.position).add(V(0,2.6,0));if(Math.random()<.6)P({tex:'star_06',p:h,v:V(rnd(-.3,.3),rnd(.5,1),rnd(-.3,.3)),c:col2(),s0:.22,s1:0,life:.7})}},()=>qend(...fq))}
function swing(t0,dur,sides=['r']){task(t0,dur,()=>{for(const sd of sides){const h=handP(sd);const k=sch.k;
 if(phys()){P({tex:'trace_03',p:h,c:0xffffff,s0:.35,s1:0,a0:.6,life:.18});continue}
 P({tex:k==='fo'?'flame_03':k==='so'?'smoke_04':tex(),p:h.clone().add(V(rnd(-.08,.08),rnd(.05,.4),rnd(-.08,.08))),c:k==='so'?0x2a0a44:Math.random()<.5?col():col2(),norm:k==='so',s0:.45,s1:.05,a0:.9,a1:0,life:k==='ag'?.5:.3,vr:3,g:k==='ag'?7:0,...(k==='ag'?{norm:true,s0:rnd(.08,.16),c:[0xffffff,col(),col2()][Math.floor(rnd(0,3))]}:{})},k==='ag');if(k==='ag')for(let j=0;j<2;j++)P({tex:'drop',norm:true,p:h.clone(),v:V(rnd(-1.5,1.5),rnd(0,2),rnd(-1.5,1.5)),c:j?col():0xffffff,s0:rnd(.06,.12),s1:.03,life:.5,g:9},true);if(k==='fo'&&Math.random()<.7)P({tex:'ember',p:h.clone(),v:V(rnd(-1.5,1.5),rnd(0,2),rnd(-1.5,1.5)),c:0xffb030,s0:.12,s1:.03,life:.6,g:8},true);
 if(k==='ra'&&Math.random()<.25)bolt(h,h.clone().add(V(rnd(-.5,.5),rnd(0,.6),rnd(-.5,.5))),col2(),.02,.07,.2)}})}

// ---------- golpes ----------
// pulso que se expande pelo chão: faixa suave, mais fraca quanto mais longe do centro, com partículas da escola na crista
function pulseWave(p,R=8.5,n=3,T=.85){const so=sch.k==='so';for(let i=0;i<n;i++)at(i*.2,()=>{const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:so?THREE.NormalBlending:THREE.AdditiveBlending,uniforms:{u:{value:0},o:{value:1},c:{value:new THREE.Color(i%2?col2():col())},c2:{value:new THREE.Color(i%2?col():col2())}},vertexShader:'varying vec2 vU;void main(){vU=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'uniform float u;uniform float o;uniform vec3 c;uniform vec3 c2;varying vec2 vU;void main(){float r=length(vU);float e=smoothstep(u,u-.035,r)*smoothstep(u-.16,u-.02,r);float tr=smoothstep(u-.55,u,r)*step(r,u)*.1;gl_FragColor=vec4(mix(c2,c,e),(e+tr)*o);}'});
  const q=new THREE.Mesh(new THREE.PlaneGeometry(R*2,R*2),m);q.rotation.x=-Math.PI/2;q.position.copy(p).setY(.09+i*.004);S.add(q);extra.add(q);const k0=(so?.7:dim()*.55)*(i?.7:1);
  task(0,T,lt=>{const k=lt/T,e=1-Math.pow(1-k,2.2);m.uniforms.u.value=.05+e*.95;m.uniforms.o.value=k0*Math.pow(1-k,1.4);
   for(let j=0;j<(i?1:3);j++){const a=rnd(0,6.28),r=(.05+e*.95)*R,pp=p.clone().add(V(Math.cos(a)*r,.15,Math.sin(a)*r));if(so)vEmbers(pp,1,.1);else P({tex:phys()?'spark_05':sch.k==='al'?'flame_03':tex(),p:pp,v:V(Math.cos(a)*1.5,rnd(.8,2.2),Math.sin(a)*1.5),c:Math.random()<.5?col():col2(),norm:sch.k==='ag'||sch.k==='na',s0:.34,s1:.05,a0:1,a1:0,life:.5,vr:3},true)}},()=>{S.remove(q);q.geometry.dispose();m.dispose()})})}
const RUN={
 proj(d){const t0=d*.45;at(t0,()=>fly({from:handP(),to:chest(),dur:.45,size:1,done:()=>hit(true)}));at(0,()=>{for(let i=0;i<8;i++)at(i*.04,()=>trail(handP()))})},
 beam(d){const t0=.15,L=d-.25,k=sch.k;
  const H=()=>handP(),T=()=>chest();
  const along=(f,off=0)=>{const a=H(),b=T();return a.clone().lerp(b,f)};
  if(k==='ra'||phys()){task(t0,L,()=>{if(Math.random()<.5)bolt(H(),T(),col(),.05,.12,phys()?.12:.5);if(Math.random()<.4)P({tex:'spark_06',p:T(),c:col2(),s0:.5,s1:0,life:.15})})}
  else if(k==='fo'){// lança-chamas: labaredas em cone, fagulhas no caminho e faíscas no alvo
   at(t0,()=>{const dist=H().distanceTo(T());const sp=dist/.42;
    const fl=flames(H(),{loop:true,rate:170,to:T(),shape:new ConeEmitter({radius:.06,angle:.13,thickness:1}),sp:[sp*.85,sp*1.1],life:[.36,.46],size:[.5,1.1]});
    const em=QS({p:H(),at:T(),loop:true,rate:90,shape:new ConeEmitter({radius:.08,angle:.22,thickness:1}),life:[.5,1],speed:[sp*.4,sp*.9],size:[.06,.12],grav:-1.5,mode:RenderMode.StretchedBillBoard,sf:.03,lf:.8,tex:'ember',grad:FG,c1:0xffffff,wob:1.5});
    const bf=flames(TPOS.clone().setY(.2),{loop:true,rate:40,r:.45});
    task(0,L,()=>{for(const q of [fl,em]){q.emitter.position.copy(H());q.emitter.lookAt(T())}if(Math.random()<.1)sparks(T(),10,5);
     if(Math.random()<.3)P({tex:'smoke_04',p:T().add(V(0,.5,0)),v:V(0,1.2,0),c:0x2a2020,norm:true,s0:.8,s1:2,a0:.45,a1:0,life:1})},()=>qend(fl,em,bf))})}
  else if(k==='ge'){// corrente contínua de neve com flocos de espinhos girando até o alvo, e gelo crescendo nele
   let n=0;at(t0,()=>{const dist=H().distanceTo(T());const st=snow({p:H(),at:T(),loop:true,rate:190,speed:[dist/.5,dist/.36],life:[.38,.48],size:[.1,.22],grav:0,wob:.6},()=>new ConeEmitter({radius:.08,angle:.09,thickness:1}));
    const mi=QS({p:H(),at:T(),loop:true,rate:40,shape:new ConeEmitter({radius:.1,angle:.1,thickness:1}),life:[.4,.5],speed:[dist/.5,dist/.4],size:[.4,.8],tex:'smoke_04',add:false,c1:0xe6f6ff,c2:0xbfe4ff,a:.25,sz:[.5,1,1.3,1.5]});
    task(0,L,()=>{for(const q of [st,mi]){q.emitter.position.copy(H());q.emitter.lookAt(T())}
     if(Math.random()<.3){const a=H(),b=T(),m=flakeMesh(.5);S.add(m);extra.add(m);const tt=.34;task(0,tt,lt=>{m.position.lerpVectors(a,b,lt/tt);m.lookAt(b);m.rotateZ(lt*18)},()=>S.remove(m))}
     if(Math.random()<.08&&n<7){n++;spike(TPOS.clone().add(V(rnd(-.7,.7),0,rnd(-.7,.7))),rnd(.5,1),.18,L)}},()=>qend(st,mi))})}
  else if(k==='al'){// fila de almas voa da mão até o alvo, que queima em fogo verde
   at(t0,()=>{let n=0;task(0,L,lt=>{if(lt>n*.13){n++;const a=H(),b=T(),sd=V(rnd(-1,1),rnd(-.3,.7),rnd(-1,1)),TT=.45;wisp(a,null,TT,.34,(q,l2)=>{const e=Math.min(l2/TT,1);q.lerpVectors(a,b,e).addScaledVector(sd,Math.sin(e*Math.PI)*.7)});at(TT,()=>gflames(b.clone().setY(.6),{n:5,r:.25,size:[.5,.9]}))}});gflames(TPOS.clone().setY(.1),{rate:55,dur:L,r:.7,th:.3})})}
  else if(k==='so'){// fumaça corre até o alvo, que fica dentro de um domo de vazio
   const a0=hero.o.position.clone().setY(0),b0=TPOS.clone().setY(0),sd=V(-(b0.z-a0.z),0,b0.x-a0.x).normalize();
   at(t0,()=>{stream(()=>handP(),()=>chest(),L,.11,TX.flowD);voidPool(TPOS,1.4,L+.3);task(0,L,()=>{if(Math.random()<.35)crescents(chest(),1,3)})});
   at(t0+.15,()=>{voidDome(TPOS.clone().setY(1),1.5,L);smokeBig(TPOS.clone().setY(.3),8,1,1.8)});task(t0,L,()=>{if(Math.random()<.5)vEmbers(a0.clone().lerp(b0,Math.random()).setY(.3),1,.4);if(Math.random()<.5){const q=a0.clone().lerp(b0,Math.random());P({tex:'smoke_04',p:q.setY(.5),v:V(0,.7,0),c:0x3a0a80,norm:true,s0:.7,s1:1.5,a0:.6,a1:0,life:.9})}});
   D({tex:'twirl_02',p:TPOS.clone().setY(.08),c:0x0a0214,norm:true,s0:1.2,s1:2.6,a0:.45,a1:0,life:L+.3,vr:-4});
   task(t0,L,()=>{if(Math.random()<.3){const q=a0.clone().lerp(b0,Math.random());P({tex:'smoke_04',p:q.setY(.2),v:V(0,.6,0),c:0x1a0830,norm:true,s0:.6,s1:1.2,a0:.6,a1:0,life:.8})}})}
  else if(k==='na'){// rajada de folhas com espinhos e cipós prendendo o alvo
   at(t0,()=>{const dist=H().distanceTo(T());const lv=leaves(H(),{loop:true,rate:150,to:T(),shape:new ConeEmitter({radius:.1,angle:.12,thickness:1}),sp:[dist/.5,dist/.38],life:[.4,.5],size:[.2,.36],grav:0});
    ringPts(TPOS,.7,3,(q,i)=>tendril(q,rnd(1.6,2.1),L,{...(i%2?ROOT:VINE),lean:TPOS,r:.13}));
    task(0,L,()=>{lv.emitter.position.copy(H());lv.emitter.lookAt(T());if(Math.random()<.35){const a=H(),b=T();const gg=new THREE.ConeGeometry(.05,.5,5);gg.rotateX(Math.PI/2);const m=new THREE.Mesh(gg,new THREE.MeshStandardMaterial({color:0x6a4a22,emissive:0x2a5a12,emissiveIntensity:.5}));S.add(m);extra.add(m);task(0,.28,lt=>{m.position.lerpVectors(a,b,lt/.28);m.lookAt(b)},()=>S.remove(m))}},()=>qend(lv))})}
  else if(k==='ag'){// jorro contínuo com a água correndo, gotas escapando e respingos em pulsos no alvo
   at(t0,()=>{stream(H,T,L,.1);const sh=drops({p:H(),loop:true,rate:90,life:[.35,.6],speed:[.5,2]},()=>new SphereEmitter({radius:.1,thickness:1}));
    task(0,L,lt=>{const f=Math.random();sh.forEach(q=>q.emitter.position.copy(H().lerp(T(),f)))},()=>qend(...sh));
    const N=Math.floor(L/.22);for(let i=0;i<=N;i++)at(i*.22,()=>{const q=T();drops({p:q,at:H(),n:26,life:[.4,.7],speed:[2.5,6]},()=>new ConeEmitter({radius:.2,angle:1.1,thickness:1}));ribbons({p:q,at:H(),n:5,speed:[3,5]},()=>new ConeEmitter({radius:.15,angle:1,thickness:1}));ripple(TPOS,2.2,i)});
    D({tex:'foam',p:TPOS.clone().setY(.066),c:0x4f9fe0,norm:true,s0:1,s1:2.4,a0:.4,a1:0,life:L+1,vr:.5})})}
  else if(k==='te'){// corrente de areia dourada em espiral e relógios no alvo
   task(t0,L,lt=>{for(let j=0;j<3;j++){const f=Math.random();const a=H(),b=T();const p=a.clone().lerp(b,f);const dir=b.clone().sub(a).normalize();const sd=V(-dir.z,0,dir.x);const an=f*14-lt*10+j*2.1;p.addScaledVector(sd,Math.cos(an)*.3);p.y+=Math.sin(an)*.3;P({tex:'star_06',p,c:j?col():col2(),s0:.22,s1:0,life:.35})}});
   at(t0,()=>{astro(chest(),1,L);D({tex:'clock',p:TPOS.clone().setY(.09),c:col(),s0:2.4,s1:2.4,a0:1,a1:0,life:L+.3,vr:-3})});for(let i=0;i<3;i++)at(t0+i*L/3,()=>D({tex:'circle_03',p:TPOS.clone().setY(.08+i*.005),c:col(),s0:3,s1:.4,a0:0,a1:1,life:.7,vr:i%2?2:-2}))}
  else {// arcano: fluxo de runas e orbes em espiral dupla
   task(t0,L,lt=>{const a=H(),b=T();const dir=b.clone().sub(a).normalize();const sd=V(-dir.z,0,dir.x);for(let j=0;j<2;j++){const f=(lt*2+j*.5)%1;const p=a.clone().lerp(b,f);const an=f*12+j*3.14;p.addScaledVector(sd,Math.cos(an)*.35);p.y+=Math.sin(an)*.35;P({tex:'magic_02',p,c:j?col():col2(),s0:.4,s1:0,life:.35})}
    if(Math.random()<.15){const r=P({tex:'symbol_02',p:a.clone(),c:col2(),s0:.45,s1:.45,a0:1,a1:1,life:.4,vr:5});task(0,.4,l2=>r.position.lerpVectors(H(),T(),l2/.4))}})}
  for(let i=0;i<3;i++)at(t0+.3+i*.6,()=>hit(false))},
 summon(d){at(d*.15,()=>ground(TPOS,1.3,d*.55,1));const g=TPOS.clone().setY(.07);if(!['fo','ag','so','te','na','al'].includes(sch.k))D({tex:phys()?'circle_03':'symbol_02',p:g,c:col(),s0:.5,s1:3,a0:1,a1:.9,life:d*.6,vr:1.5});task(.2,d*.6,()=>{if(Math.random()<.6)P({tex:tex(),p:TPOS.clone().add(V(rnd(-1,1),.1,rnd(-1,1))),v:V(0,rnd(1.5,3),0),c:col(),s0:.4,s1:0,life:.8})});at(d*.62,()=>{for(let i=0;i<20;i++)P({tex:tex(),p:TPOS.clone().add(V(0,.2,0)),v:V(rnd(-.4,.4),rnd(3,6),rnd(-.4,.4)),c:col(),s0:.7,s1:.1,life:.7});hit(true)})},
 nova(d){at(d*.5,()=>ground(hero.o.position,3,1.4,1.5));at(d*.55,()=>{pulseWave(hero.o.position.clone());shake=Math.max(shake,.25)});if(sch.k==='ag')at(d*.55,()=>wave(hero.o.position,4.5));if(sch.k==='na')at(d*.55,()=>{leaves(hero.o.position.clone().setY(.4),{n:90,shape:new CircleEmitter({radius:.6,thickness:.1}),sp:[5,8],life:[.6,1],grav:.5});ringPts(hero.o.position,3,8,(q,i)=>tendril(q,rnd(1,1.6),1,{...ROOT,r:.12}))});if(sch.k==='ar')at(d*.55,()=>{const hp=hero.o.position.clone();runeRing(hp,2,9,1.1,2);runeBurst(hp.clone().setY(1),12,7);for(let i=0;i<3;i++)at(i*.1,()=>{const r=new THREE.Mesh(new THREE.TorusGeometry(1,.05,6,56),new THREE.MeshBasicMaterial({color:i%2?col2():col(),transparent:true}));r.position.copy(hp).setY(1);r.rotation.set(Math.PI/2+rnd(-.5,.5),0,rnd(-.5,.5));S.add(r);extra.add(r);task(0,.6,lt=>{const q=lt/.6;r.scale.setScalar(.5+q*4.5);r.rotation.z+=.1;r.material.opacity=1-q*q},()=>S.remove(r))})});if(sch.k==='al')at(d*.55,()=>{const hp=hero.o.position.clone();gflames(hp.clone().setY(.15),{n:110,shape:new CircleEmitter({radius:.6,thickness:.1}),sp:[5,7.5],life:[.4,.7],size:[.7,1.4]});D({tex:'circle_05',p:hp.clone().setY(.08),c:col(),s0:1,s1:9,a0:.8,a1:0,life:.7});for(let i=0;i<12;i++){const a=i/12*6.283;wisp(hp.clone().add(V(Math.cos(a)*.6,.9,Math.sin(a)*.6)),V(Math.cos(a)*5.5,.5,Math.sin(a)*5.5),.85,.4)}});if(sch.k==='so')at(d*.55,()=>{const hp=hero.o.position.clone();voidDome(hp.clone().setY(.1),5,1.25,{grow:.45});vEmbers(hp.clone().setY(.3),40,3.5,1.4);voidPool(hp,4.2,1.3);voidOrb(hp.clone().setY(1),1,.55,(m,lt,k)=>{m.scale.setScalar(.3+k*3.4);m.material.uniforms.o.value=(1-k)*(1-k)*.45});crescents(hp.clone().setY(1),8,7,.3);QS({p:hp.clone().setY(.5),rot:UP,n:90,shape:new CircleEmitter({radius:.8,thickness:.3}),life:[.8,1.5],speed:[3,6.5],size:[1.2,2.4],tex:'smoke_04',add:false,c1:0x3a0a80,c2:0x12041e,a:.8,sz:[.5,1,1.3,1.5]});at(.5,()=>tcham(hp.clone().setY(1),3))});if(sch.k==='te')at(d*.55,()=>{for(let i=0;i<3;i++)at(i*.12,()=>D({tex:'clock',p:hero.o.position.clone().setY(.09+i*.004),c:i%2?col2():col(),s0:1,s1:8,a0:.9,a1:0,life:.9,vr:i%2?3:-3}))});at(d*.55,()=>{const g=hero.o.position.clone().setY(.07);if(sch.k==='fo'){flames(g.clone().setY(.2),{n:110,shape:new CircleEmitter({radius:.6,thickness:.1}),sp:[5,7.5],life:[.4,.65],size:[.7,1.3]});sparks(hero.o.position.clone().add(V(0,1,0)),60,9);embers(hero.o.position.clone().setY(.3),{n:70,r:2.4,life:[1.2,2.2]})}else if(['na','so','te','al'].includes(sch.k)){}else{D({tex:'circle_05',p:g,c:sch.k==='ag'?colD():col(),s0:.5,s1:7,a0:.55,a1:0,life:.8});burst(hero.o.position.clone().add(V(0,1,0)),24,col(),tex(),5)}flash(col(),sch.k==='ag'?5:12,hero.o.position.clone().add(V(0,1.5,0)),.5);at(.18,()=>hit(true))})},
 slash(d){at(d*.42,()=>{arc(hero.o.position.clone().add(V(0,1.1,0)),hero.o.rotation.y,col());hit(true)})},
 slam(d){at(d*.5,()=>ground(TPOS,1.1,.9,.8));at(d*.5,()=>{const g=TPOS.clone().setY(.07);D({tex:'circle_03',p:g,c:col(),s0:.5,s1:3.4,a0:1,a1:0,life:.6});burst(TPOS.clone().add(V(0,.2,0)),20,col(),phys()?'spark_05':tex(),4.5);shake=.25;hit(true)})},
 spin(d){at(d*.3,()=>ground(hero.o.position,1.6,d*.6,.9));task(d*.2,d*.6,()=>{const a=now*14;const p=hero.o.position.clone().add(V(Math.sin(a)*1.1,1,Math.cos(a)*1.1));P({tex:phys()?'trace_03':tex(),p,c:col(),s0:.6,s1:.1,life:.25})});at(d*.4,()=>hit(true));if(d>1.2)at(d*.7,()=>hit(false))},
 arrow(d,d1){nock(d1+.06);at(d1+.08,()=>shoot(chest(),{done:()=>hit(true)}))},
 multi(d,d1){nock(d1+.06);at(d1+.08,()=>{const h=handP('l'),v=chest().sub(h);[-.42,0,.42].forEach(a=>{const to=h.clone().add(V(v.x*Math.cos(a)-v.z*Math.sin(a),v.y,v.x*Math.sin(a)+v.z*Math.cos(a)));shoot(to,{from:h.clone(),done:()=>{if(a===0)hit(true);else{burst(to,6,col(),phys()?'spark_05':tex(),3);D({tex:'circle_05',p:to.clone().setY(.07),c:col(),s0:.3,s1:1.6,a0:.8,a1:0,life:.4})}}})})})},
 power(d){const T=d-(CLIPS.Ranged_Bow_Release?.duration||.5);nock(T+.06);// puxa, segura juntando energia e solta um tiro que atravessa
  D({tex:'circle_05',p:hero.o.position.clone().setY(.07),c:col(),s0:3.4,s1:.7,a0:.15,a1:1,life:T});
  task(0,T,lt=>{const h=handP('l');if(Math.random()<.4+lt/T*.6){const o=V(rnd(-1,1),rnd(-1,1),rnd(-1,1)).normalize().multiplyScalar(1.3);P({tex:phys()?'spark_05':tex(),p:h.clone().add(o),v:o.clone().multiplyScalar(-3.2),c:Math.random()<.5?col():col2(),s0:.26,s1:.05,life:.36})}});
  at(T+.08,()=>{const from=handP('l'),to=chest(),dir=to.clone().sub(from),len=dir.length();dir.normalize();shake=Math.max(shake,.25);flash(col(),12,from,.3,7);
   const bm=new THREE.Mesh(new THREE.CylinderGeometry(.06,.06,len,8,1,true),new THREE.MeshBasicMaterial({color:col(),transparent:true,blending:THREE.AdditiveBlending,depthWrite:false}));bm.position.copy(from).addScaledVector(dir,len/2);bm.quaternion.setFromUnitVectors(V(0,1,0),dir);S.add(bm);extra.add(bm);task(0,.32,lt=>{bm.material.opacity=1-lt/.32;bm.scale.set(1+lt*7,1,1+lt*7)},()=>S.remove(bm));
   for(let i=1;i<=4;i++)at(i*.03,()=>{const r=new THREE.Mesh(new THREE.TorusGeometry(.25,.035,6,24),new THREE.MeshBasicMaterial({color:i%2?col():col2(),transparent:true,blending:THREE.AdditiveBlending,depthWrite:false}));r.position.copy(from).addScaledVector(dir,len*i/5);r.quaternion.setFromUnitVectors(V(0,0,1),dir);S.add(r);extra.add(r);task(0,.42,lt=>{r.scale.setScalar(1+lt*5);r.material.opacity=1-lt/.42},()=>S.remove(r))});
   shoot(to,{from,dur:.14,arc:0,size:1.2,keep:1.5,done:()=>{hit(true);floatTxt('-'+(40+Math.round(rnd(0,9))),chest().add(V(0,1.2,0)),'#ffd27a','#3a1a00');if(phys())burst(to,16,0xffffff,'spark_05',5);else ground(TPOS,1.2,.9,.9)}})})},
 rain(d,d1){nock(d1+.06);const dir=TPOS.clone().sub(hero.o.position).setY(0).normalize();// salva para o alto, área marcada no chão e as flechas caem inclinadas e ficam cravadas
  at(d1+.08,()=>{for(let i=0;i<5;i++){const f=handP('l');fly({from:f,to:f.clone().addScaledVector(dir,1.6+rnd(-.4,.4)).add(V(rnd(-.7,.7),9,rnd(-.7,.7))),dur:.4,arc:0,mesh:GL['arrow_bow.gltf'],z:1,size:.4})}
   D({tex:'circle_03',p:TPOS.clone().setY(.07),c:col(),s0:3.8,s1:3.3,a0:.9,a1:.25,life:1.7,vr:1});D({tex:'circle_05',p:TPOS.clone().setY(.075),c:col2(),s0:.4,s1:3.6,a0:.8,a1:0,life:.5});
   if(!phys())at(.55,()=>ground(TPOS,1.5,1.1,.8));
   for(let i=0;i<14;i++)at(.5+i*.07,()=>{const to=TPOS.clone().add(V(rnd(-1.5,1.5),.05,rnd(-1.5,1.5))),from=to.clone().addScaledVector(dir,-2.6).add(V(0,8,0)),dd=to.clone().sub(from).normalize();
    fly({from,to,dur:.3,arc:0,mesh:GL['arrow_bow.gltf'],z:1,size:.45,done:()=>{stick(to,dd,1.1);burst(to.clone().setY(.1),5,col(),phys()?'spark_05':tex(),2);D({tex:'circle_05',p:to.clone().setY(.07),c:col(),s0:.2,s1:1.1,a0:.8,a1:0,life:.3});if(i%3===0)hit(false)}})})})},
 throw(d){at(d*.45,()=>fly({from:handP(),to:chest(),dur:.4,arc:.5,mesh:cls.k==='witch'?null:GL[(wOf(cls).tm||'dagger')+'.gltf'],spin:cls.k==='witch'||/spear/.test(wOf(cls).tm||'')?0:(wOf(cls).tm?14:25),size:.7,done:()=>hit(true)}))},
 heal(d){const hp=hero.o.position,L=Math.max(d,1.6),G1=0x4dff7a,G2=0xb8ffc8,G3=0x1fae4c;// cura: sempre verde, em pulsos que se dissolvem
  const N=Math.max(3,Math.round(L/.45));
  for(let i=0;i<N;i++)at(i*L/N,()=>{const g=hp.clone().setY(.08+i*.002);
   D({tex:'circle_05',p:g,c:G1,s0:.5,s1:3.6,a0:.9,a1:0,life:.75});D({tex:'light_02',p:g.clone().setY(.07),c:G3,s0:1.2,s1:3,a0:.4,a1:0,life:.6});
   const sh=new THREE.Mesh(new THREE.SphereGeometry(1,28,18),new THREE.MeshBasicMaterial({color:G1,transparent:true,opacity:.34,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide}));sh.position.copy(hp).setY(1);S.add(sh);extra.add(sh);
   task(0,.75,lt=>{const k=lt/.75;sh.scale.setScalar(.4+k*1.3);sh.material.opacity=.34*(1-k)*(1-k)},()=>{S.remove(sh);sh.geometry.dispose();sh.material.dispose()});
   const l=flash(G1,9,hp.clone().add(V(0,1.2,0)),.6,6);
   QS({p:hp.clone().setY(.15),rot:UP,n:22,shape:new ConeEmitter({radius:.9,angle:.12,thickness:1}),life:[.8,1.4],speed:[1.2,2.6],size:[.08,.16],tex:'ember',grad:[[0xe8fff0,0],[0x4dff7a,.4],[0x1fae4c,1]],c1:0xffffff,wob:1});
   floatTxt('+'+(8+Math.round(rnd(0,6))),hp.clone().add(V(rnd(-.4,.4),2.1,rnd(-.4,.4))))});
  // quem drena (Necromante): a energia sai do alvo e chega verde ao herói
  if(cls.k==='necro'||cls.k==='vamp')task(0,L*.8,()=>{if(Math.random()<.5){const from=chest().add(V(rnd(-.3,.3),rnd(-.3,.3),rnd(-.3,.3))),to=hp.clone().add(V(0,1,0));const sp=P({tex:'light_02',p:from.clone(),c:G1,s0:.35,s1:.35,a0:1,a1:1,life:.5},true);task(0,.5,lt=>{const k=lt/.5;sp.position.lerpVectors(from,to,k);sp.position.y+=Math.sin(k*Math.PI)*.6;P({tex:'ember',p:sp.position.clone(),c:G2,s0:.12,s1:.02,life:.35},true)})}});
  // pilar verde suave que respira com os pulsos
  const pil=new THREE.Mesh(new THREE.CylinderGeometry(.6,.85,3,20,1,true),new THREE.MeshBasicMaterial({color:G1,transparent:true,opacity:0,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,depthWrite:false}));pil.position.copy(hp).setY(1.5);S.add(pil);extra.add(pil);
  task(0,L+.5,lt=>{const ph=(lt%(L/N))/(L/N);pil.material.opacity=.2*(1-ph)*Math.min(1,(L+.5-lt)*2);pil.rotation.y+=.05},()=>S.remove(pil))},
 minions(d){// lacaios pequenos saem do chão, batem no alvo e se desfazem
  for(let i=0;i<3;i++)at(d*.35+i*.15,()=>{const a=i/3*6.283+.6,q=TPOS.clone().add(V(Math.cos(a)*1.15,0,Math.sin(a)*1.15));
   D({tex:'twirl_02',p:q.clone().setY(.08),c:0x0a0214,norm:true,s0:.4,s1:1.5,a0:.45,a1:0,life:1,vr:-5});D({tex:'circle_05',p:q.clone().setY(.085),c:col(),s0:.3,s1:1.6,a0:.8,a1:0,life:.6});skulls(q,1,.1);flash(col(),5,q.clone().setY(.6),.4,4);
   const mn=actor(GL['Skeleton_Minion.glb'],q.x,q.z);mn.o.scale.setScalar(.55);mn.o.rotation.y=Math.atan2(TPOS.x-q.x,TPOS.z-q.z);mn.o.traverse(c=>{if(c.isMesh){c.material=c.material.clone();c.material.emissive=new THREE.Color(col());c.material.emissiveIntensity=.45}});minis.add(mn);
   const t1=play(mn,'Spawn_Ground',{once:true})||.8;let tt=t1;for(let h=0;h<3;h++){at(tt,()=>{if(!minis.has(mn))return;play(mn,h%2?'Melee_1H_Attack_Slice_Diagonal':'Melee_1H_Attack_Chop',{once:true})});at(tt+.35,()=>{if(!minis.has(mn))return;hit(false);floatTxt('-'+(6+Math.round(rnd(0,4))),chest().add(V(rnd(-.4,.4),1,rnd(-.4,.4))),'#ffd27a','#3a1a00')});tt+=.85}
   at(tt,()=>{if(!minis.has(mn))return;play(mn,'Death_A',{once:true});skulls(q,1,.1)});at(tt+1.1,()=>{S.remove(mn.o);minis.delete(mn)})})},
 bubbles(d){// controle de grupo: bolhas grandes prendem, erguem e seguram vários inimigos
  const L=3.6,t0=d*.42;if(cls.k==='vamp')[[0,0],[2.1,.5],[-.3,-2.2],[-2.1,1.3]].forEach(([dx,dz],i)=>at(t0+.6+i*.16,()=>bloodSwirl(TPOS.clone().add(V(dx,0,dz)),L-.3)));const foes=[{a:target,p:TPOS.clone(),own:false}];target.ry=target.o.rotation.y;
  foes.push(...api.foes(3));
  at(t0-.1,()=>{D({tex:'circle_03',p:TPOS.clone().setY(.07),c:col(),s0:.5,s1:7,a0:.9,a1:0,life:.8});flash(col(),6,TPOS.clone().setY(1.2),.6,9)});
  foes.forEach((f,i)=>at(t0+i*.16,()=>{if(f.own&&!minis.has(f.a))return;const R0=1.12,ph=i*1.7;
   {const K=sch.k,h0=hero.o.position.clone();// cada escola prende do seu jeito: o efeito corre pelo chão e só prende ao chegar
    const run=fn=>{const dd=f.p.clone().sub(h0).setY(0),len=dd.length();dd.normalize();const n=Math.max(0,Math.round((len-1.4)/.55));for(let j=0;j<n;j++)at(j*.07,()=>fn(h0.clone().addScaledVector(dd,.8+j*.55).add(V(rnd(-.15,.15),0,rnd(-.15,.15))),j));return n*.07+.12};
    const fin=()=>{floatTxt('-'+(18+Math.round(rnd(0,8))),f.p.clone().add(V(0,2,0)),'#ffd27a','#3a1a00');if(f.own){if(minis.has(f.a)){play(f.a,'Death_A',{once:true});at(1.3,()=>{S.remove(f.a.o);minis.delete(f.a)})}}else{shake=Math.max(shake,.2);play(target,'Hit_A',{once:true,done:()=>play(target,'Idle_A')});if(target.ry!=null){target.o.rotation.y=target.ry;target.ry=null}}};
    const hold=(arr,setup,ts=.15)=>at(arr,()=>{if(f.own&&!minis.has(f.a))return;floatTxt('Preso!',f.p.clone().add(V(0,2.9,0)),'#ffffff','#1a1030');play(f.a,'Hit_A',{once:true,done:()=>play(f.a,'Idle_A')});flash(col(),6,f.p.clone().setY(1.2),.5,6);const o=setup()||{};f.a.m.timeScale=ts;task(0,L,(lt,dt)=>o.tick&&o.tick(lt,dt),()=>{f.a.m.timeScale=1;f.a.o.position.y=0;o.end&&o.end();fin()})});
    const cage=(mat)=>{const g=new THREE.Group();g.position.copy(f.p).setY(0);for(let k=0;k<8;k++){const a=k/8*6.283,b=new THREE.Mesh(new THREE.CylinderGeometry(.04,.04,2.4,8),mat);b.position.set(Math.cos(a)*.9,1.2,Math.sin(a)*.9);g.add(b)}for(const y of [.06,2.4]){const r=new THREE.Mesh(new THREE.TorusGeometry(.9,.05,8,40),mat);r.rotation.x=Math.PI/2;r.position.y=y;g.add(r)}g.scale.set(1,.01,1);S.add(g);extra.add(g);return g};
    if(K==='fo'){hold(run(q=>{flames(q.clone().setY(.1),{n:7,r:.15,size:[.4,.8]});embers(q.clone().setY(.2),{n:5,r:.2});D({tex:'scorch_02',p:q.clone().setY(.065),c:0x1a0a04,norm:true,s0:.5,s1:.7,a0:.7,a1:0,life:1.6})}),()=>{const qs=[];ringPts(f.p,.9,6,q=>qs.push(flames(q.clone().setY(.08),{loop:true,rate:11,r:.12,sp:[1.8,3.4],life:[.3,.5],size:[.35,.7]})));qs.push(embers(f.p.clone().setY(.3),{loop:true,rate:28,r:.9,up:2.4}));
      D({tex:'scorch_02',p:f.p.clone().setY(.066),c:0x1a0a04,norm:true,s0:2.2,s1:2.6,a0:.85,a1:0,life:L+1});D({tex:'circle_03',p:f.p.clone().setY(.07),c:0xff8a1e,s0:2,s1:2.2,a0:.8,a1:.3,life:L,vr:1.5});const li=flash(0xff7a1e,6,f.p.clone().setY(1),L,6);
      return{tick(lt){if(Math.random()<.04)floatTxt('-'+(3+Math.round(rnd(0,3))),f.p.clone().add(V(rnd(-.4,.4),2,0)),'#ffb060','#3a1000')},end(){qend(...qs);sparks(f.p.clone().setY(.8),36,8);flames(f.p.clone().setY(.1),{n:14,r:.6,size:[.7,1.3]})}}},.6);return}
    if(K==='ra'||K==='fi'){const M=K==='fi';let prev=h0.clone().setY(.3);
     hold(run(q=>{if(M){D({tex:'circle_05',p:q.clone().setY(.07),c:0xcfcfd8,s0:.2,s1:1,a0:.6,a1:0,life:.4});P({tex:'smoke_04',p:q.clone().setY(.2),c:0x888888,norm:true,s0:.3,s1:.7,a0:.5,a1:0,life:.5},true)}else{const b=q.clone().setY(.3);bolt(prev,b,col(),.03,.2,.18);prev=b;D({tex:'circle_05',p:q.clone().setY(.07),c:col(),s0:.2,s1:.9,a0:.5,a1:0,life:.3})}}),()=>{
      const mat=M?new THREE.MeshStandardMaterial({color:0x8a8f9c,metalness:.85,roughness:.35}):new THREE.MeshBasicMaterial({color:col(),transparent:true,opacity:.55,blending:THREE.AdditiveBlending,depthWrite:false}),g=cage(mat);D({tex:'circle_03',p:f.p.clone().setY(.07),c:M?0xcfcfd8:col(),s0:.5,s1:3,a0:.8,a1:0,life:.5});if(M)shake=Math.max(shake,.12);
      return{tick(lt){g.scale.y=Math.max(.01,Math.min(lt/.14,1));if(!M){mat.opacity=.35+Math.random()*.3;g.rotation.y+=.01;if(Math.random()<.1){const a=rnd(0,6.28),a2=a+rnd(1.5,3);bolt(f.p.clone().add(V(Math.cos(a)*.9,rnd(.3,2.2),Math.sin(a)*.9)),f.p.clone().add(V(Math.cos(a2)*.9,rnd(.3,2.2),Math.sin(a2)*.9)),col2(),.018,.12,.2)}}},
       end(){S.remove(g);mat.dispose();if(M)burst(f.p.clone().setY(1),14,0xffffff,'spark_05',4);else{bolt(f.p.clone().add(V(rnd(-.5,.5),8,rnd(-.5,.5))),f.p.clone().setY(.2),col(),.06,.25,.5);D({tex:'circle_03',p:f.p.clone().setY(.07),c:col2(),s0:.5,s1:3.4,a0:.7,a1:0,life:.4});starPop(f.p.clone().setY(1.1),col2(),5,4,.4)}}}},M?.6:.3);return}
    if(K==='te'){hold(run(q=>D({tex:'clock',p:q.clone().setY(.07),c:col(),s0:.2,s1:1.1,a0:.9,a1:0,life:.6,vr:-4})),()=>{astro(f.p.clone().setY(1.2),1.25,L);D({tex:'clock',p:f.p.clone().setY(.07),c:col(),s0:.6,s1:2.8,a0:.95,a1:.5,life:L,vr:-2.5});
      return{tick(lt){f.a.o.position.y=Math.min(lt/.4,1)*.3+Math.sin(lt*2)*.05;if(Math.random()<.25)P({tex:'star_06',p:f.p.clone().add(V(rnd(-.8,.8),rnd(2,2.6),rnd(-.8,.8))),v:V(0,-1.2,0),c:Math.random()<.5?col():col2(),s0:.14,s1:.05,life:.9},true)},end(){D({tex:'clock',p:f.p.clone().setY(.07),c:col2(),s0:2.8,s1:.3,a0:.8,a1:0,life:.3,vr:12});starPop(f.p.clone().setY(1.2),col(),6,4,.45)}}},0);return}
   if(K==='al'){const arr=run(q=>{gflames(q.clone().setY(.1),{n:6,r:.2,size:[.4,.8]});wisp(q.clone().setY(.3),V(0,1.6,0),.5,.26)});
    hold(arr,()=>{gflames(f.p.clone().setY(.1),{rate:45,dur:L,shape:new CircleEmitter({radius:.8,thickness:.05}),sp:[1.5,3],size:[.5,1]});[0,1,2,3,4].forEach(j=>wisp(f.p.clone(),null,L,.34,(q,lt)=>{const a=lt*3.2+j*1.2566;q.set(f.p.x+Math.cos(a)*.8,.5+((j*.37+lt*.35)%1)*1.5,f.p.z+Math.sin(a)*.8)}));
     return{tick(lt){f.a.o.position.y=Math.min(lt/.4,1)*.35+Math.sin(lt*5+ph)*.05},end(){gflames(f.p.clone().setY(.3),{n:24,r:.5,size:[.6,1.2]});for(let j=0;j<4;j++){const a=j*1.57;wisp(f.p.clone().setY(1),V(Math.cos(a)*2,2.2,Math.sin(a)*2),.7,.3)}}}});return}
   if(K==='so'){const arr=run(q=>{smokeBig(q.clone().setY(.1),2,.6,.8);vEmbers(q.clone().setY(.2),2,.3)});
    hold(arr,()=>{voidPool(f.p,1.3,L);voidDome(f.p.clone().setY(1.05),1.4,L);return{tick(lt,dt){f.a.o.position.y=Math.min(lt/.4,1)*.4+Math.sin(lt*3+ph)*.06;f.a.o.rotation.y+=dt*.8},end(){tcham(f.p.clone().setY(1),1.2);smokeBig(f.p.clone().setY(.6),8,1,2.5)}}});return}
    if(K==='ar'){hold(run((q,j)=>{D({tex:'runeRing',norm:true,p:q.clone().setY(.08),c:j%2?col():col2(),s0:.2,s1:1.1,a0:1,a1:0,life:.6,vr:3});P({tex:'rune'+j%6,norm:true,rot:0,p:q.clone().setY(.4),v:V(0,1.4,0),c:col2(),s0:.34,s1:.2,a0:1,a1:0,life:.6},true)}),()=>{const g=new THREE.Group();g.position.copy(f.p).setY(1.3);const og=new THREE.OctahedronGeometry(1.45),fill=new THREE.Mesh(og,new THREE.MeshBasicMaterial({color:col(),transparent:true,opacity:.13,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide})),ed=new THREE.LineSegments(new THREE.EdgesGeometry(og),new THREE.LineBasicMaterial({color:col2()}));g.add(fill,ed);
      const rs=[0,1].map(k=>{const r=new THREE.Mesh(new THREE.TorusGeometry(1.15,.03,6,48),new THREE.MeshBasicMaterial({color:k?col():col2()}));r.rotation.x=Math.PI/2;g.add(r);return r});g.scale.setScalar(.01);S.add(g);extra.add(g);
      runeRing(f.p,1,3,L,1.5);const dc=0,ru=[0,1,2,3,4,5,6,7].map(k=>P({tex:'rune'+k%6,norm:true,rot:0,p:f.p.clone(),c:k%2?col():col2(),s0:.34,s1:.34,a0:1,a1:1,life:L},true));
      return{tick(lt){g.scale.setScalar(Math.max(.01,Math.min(lt/.2,1)*(lt>L-.2?(L-lt)/.2:1)));g.rotation.y=lt*1.4;rs[0].rotation.x=Math.PI/2+Math.sin(lt*2)*.6;rs[1].rotation.z=lt*2;rs[1].rotation.x=lt*1.3;ru.forEach((q,k)=>{const a=lt*2.2+k*.785;q.position.set(f.p.x+Math.cos(a)*1.2,1.2+Math.sin(lt*3+k)*.6,f.p.z+Math.sin(a)*1.2)})},end(){S.remove(g);og.dispose();starPop(f.p.clone().setY(1.2),col(),7,4.5,.45);D({tex:'circle_03',p:f.p.clone().setY(.07),c:col2(),s0:.5,s1:3.6,a0:.8,a1:0,life:.45})}}});return}}
   if(sch.k==='ge'){// Gelo: trilha de espinhos corre pelo chão e fecha cada inimigo num bloco de cristal, que depois estilhaça
    const h0=hero.o.position.clone(),dd=f.p.clone().sub(h0).setY(0),len=dd.length();dd.normalize();const n=Math.max(0,Math.round((len-1.4)/.55));
    const spike=(q,hh,r,life,tilt=.3)=>{const g=new THREE.ConeGeometry(r,hh,5);g.translate(0,hh/2,0);const m=new THREE.Mesh(g,iceMat);m.position.copy(q).setY(0);m.rotation.set(rnd(-tilt,tilt),rnd(0,6),rnd(-tilt,tilt));m.scale.set(1,.01,1);m.castShadow=true;S.add(m);extra.add(m);task(0,life,lt=>{m.scale.y=Math.max(.01,Math.min(lt/.12,1)*(lt>life-.3?(life-lt)/.3:1))},()=>{S.remove(m);g.dispose()})};
    for(let j=0;j<n;j++)at(j*.07,()=>{const q=h0.clone().addScaledVector(dd,.8+j*.55).add(V(rnd(-.2,.2),0,rnd(-.2,.2)));spike(q,rnd(.55,.95),.15,1.3);spike(q.clone().add(V(rnd(-.3,.3),0,rnd(-.3,.3))),rnd(.3,.5),.1,1.2);D({tex:'circle_05',p:q.clone().setY(.07),c:0xbfefff,s0:.2,s1:1.2,a0:.7,a1:0,life:.5});for(let k=0;k<2;k++)P({tex:'flake',p:q.clone().setY(.5),v:V(rnd(-.6,.6),rnd(.6,1.6),rnd(-.6,.6)),c:0xe6f8ff,s0:.2,s1:.08,a0:1,a1:0,life:.6,vr:4},true)});
    at(n*.07+.12,()=>{if(f.own&&!minis.has(f.a))return;const im=iceMat.clone();im.opacity=.5;im.flatShading=true;im.depthWrite=false;const blk=new THREE.Group(),b1=new THREE.Mesh(new THREE.CylinderGeometry(.72,.95,1.9,6),im),b2=new THREE.Mesh(new THREE.ConeGeometry(.72,.75,6),im);b1.position.y=.95;b2.position.y=2.27;blk.add(b1,b2);blk.position.copy(f.p).setY(0);blk.rotation.y=rnd(0,1);blk.scale.set(1,.01,1);S.add(blk);extra.add(blk);
     ringPts(f.p,.95,6,q=>spike(q,rnd(.8,1.4),.2,L,.45));D({tex:'flake',p:f.p.clone().setY(.07),c:0xbfefff,s0:.5,s1:3.2,a0:.9,a1:0,life:L+.4,vr:.3});flash(0x8fe4ff,7,f.p.clone().setY(1.2),.5,6);
     floatTxt('Preso!',f.p.clone().add(V(0,3.1,0)),'#d6f6ff','#0a3050');f.a.m.timeScale=0;
     for(let k=0;k<14;k++)P({tex:'flake',p:f.p.clone().add(V(rnd(-.8,.8),rnd(.2,2.2),rnd(-.8,.8))),v:V(rnd(-1,1),rnd(.3,1.4),rnd(-1,1)),c:0xffffff,s0:.24,s1:.08,a0:1,a1:0,life:rnd(.5,.9),vr:4},true);
     task(0,L,lt=>{const g=Math.min(lt/.16,1),jit=lt>L-.5?Math.sin(lt*70)*.04:0;blk.scale.set(1+jit,Math.max(.01,g),1-jit);if(Math.random()<.12)P({tex:'sparkle',p:f.p.clone().add(V(rnd(-.7,.7),rnd(.4,2.4),rnd(-.7,.7))),c:0xffffff,s0:.3,s1:0,life:.35,vr:5},true);if(Math.random()<.2)P({tex:'smoke_04',p:f.p.clone().add(V(rnd(-.9,.9),.2,rnd(-.9,.9))),v:V(0,.3,0),c:0xd6f2ff,norm:true,s0:.5,s1:1,a0:.35,a1:0,life:.9},true)},
      ()=>{S.remove(blk);im.dispose();f.a.m.timeScale=1;const c0=f.p.clone().setY(1.2);flash(0xbfefff,8,c0,.3,7);D({tex:'circle_03',p:f.p.clone().setY(.07),c:0xbfefff,s0:.5,s1:4,a0:.9,a1:0,life:.5});
       for(let k=0;k<14;k++){const sh=new THREE.Mesh(new THREE.OctahedronGeometry(rnd(.1,.22)),iceMat);sh.scale.set(.6,1.5,.6);sh.position.copy(c0).add(V(rnd(-.6,.6),rnd(-.8,.9),rnd(-.6,.6)));const v=V(rnd(-1,1),rnd(.3,1.3),rnd(-1,1)).normalize().multiplyScalar(rnd(3,6.5)),w=V(rnd(-9,9),rnd(-9,9),rnd(-9,9));S.add(sh);extra.add(sh);task(0,.8,(lt,dt)=>{v.y-=14*dt;sh.position.addScaledVector(v,dt);if(sh.position.y<.1){sh.position.y=.1;v.multiplyScalar(.5);v.y=Math.abs(v.y)*.4}sh.rotation.x+=w.x*dt;sh.rotation.y+=w.y*dt;sh.scale.multiplyScalar(lt>.5?.9:1)},()=>S.remove(sh))}
       for(let k=0;k<16;k++)P({tex:'flake',p:c0.clone(),v:V(rnd(-1,1),rnd(-.2,1),rnd(-1,1)).multiplyScalar(4),c:k%2?0xffffff:0xbfefff,s0:.3,s1:.05,a0:1,a1:0,life:rnd(.4,.8),vr:5,drag:2},true);
       floatTxt('-'+(18+Math.round(rnd(0,8))),f.p.clone().add(V(0,2,0)),'#ffd27a','#3a1a00');
       if(f.own){if(minis.has(f.a)){play(f.a,'Death_A',{once:true});at(1.3,()=>{S.remove(f.a.o);minis.delete(f.a)})}}else{shake=Math.max(shake,.25);play(target,'Hit_A',{once:true,done:()=>play(target,'Idle_A')});if(target.ry!=null){target.o.rotation.y=target.ry;target.ry=null}}})});
    return}
   if(sch.k==='so'||sch.k==='na'){const NA=sch.k==='na';// mesma prisão, com tentáculos (Sombra) ou cipós e raízes (Natureza)
    const arr=divePath(hero.o.position.clone(),f.p,L,NA)||0;at(arr,()=>{if(f.own&&!minis.has(f.a))return;
    if(NA){D({tex:'foam',p:f.p.clone().setY(.066),c:0x2f7a2a,norm:true,s0:.6,s1:2.6,a0:.8,a1:0,life:L+.8,vr:.2});bloom3(f.p,1,4)}else{D({tex:'twirl_02',p:f.p.clone().setY(.07),c:0x0a0214,norm:true,s0:.6,s1:2.8,a0:.45,a1:0,life:L+.6,vr:-3});D({tex:'circle_05',p:f.p.clone().setY(.075),c:col(),s0:.4,s1:2.4,a0:.6,a1:0,life:.6})}
    ringPts(f.p,.62,5,(q,j)=>at(j*.05,()=>tendril(q,rnd(1.9,2.4),L-j*.05,{...(NA?(j%2?VINE:ROOT):{}),lean:f.p,r:NA?.14:.18,amp:.22})));
    floatTxt('Preso!',f.p.clone().add(V(0,2.7,0)),NA?'#c8ffb0':'#d8b0ff',NA?'#0b2a14':'#1a0630');play(f.a,'Hit_A',{once:true,done:()=>play(f.a,'Idle_A')});flash(col(),5,f.p.clone().setY(1),.5,5);
    task(0,L,(lt,dt)=>{const e=Math.min(lt/.4,1);f.a.o.position.y=e*.3+Math.sin(lt*9+ph)*.04*e;f.a.o.rotation.y+=Math.sin(lt*14+ph)*dt*1.6;f.a.m.timeScale=1-.85*e;
     if(Math.random()<.3){if(NA)P({tex:'leaf',norm:true,p:f.p.clone().add(V(rnd(-.6,.6),rnd(.3,2),rnd(-.6,.6))),v:V(rnd(-.4,.4),rnd(.2,.8),rnd(-.4,.4)),c:Math.random()<.5?0x6fdc5a:0xc8e86b,s0:.2,s1:.12,a0:1,a1:0,life:.8,vr:3},true);else P({tex:'smoke_04',p:f.p.clone().add(V(rnd(-.6,.6),rnd(.2,1.8),rnd(-.6,.6))),v:V(0,rnd(.3,.9),0),c:Math.random()<.5?0x1a0830:col(),norm:true,s0:.6,s1:1.2,a0:.6,a1:0,life:.9},true)}},
     ()=>{f.a.m.timeScale=1;f.a.o.position.y=0;const c0=f.p.clone().setY(1);if(NA){leaves(f.p.clone().setY(.4),{n:30,r:.5,sp:[1.5,4]});bloom3(f.p,1.2,4)}else{for(let j=0;j<8;j++)P({tex:'smoke_04',p:c0.clone().add(V(rnd(-.4,.4),rnd(-.6,.6),rnd(-.4,.4))),v:V(rnd(-1.5,1.5),rnd(0,1.5),rnd(-1.5,1.5)),c:j%2?0x1a0830:col(),norm:true,s0:.7,s1:1.5,a0:.8,a1:0,life:.8},true);cut(c0,.7,col());cut(c0,-.7,col2())}
      flash(col(),7,c0,.3,6);floatTxt('-'+(18+Math.round(rnd(0,8))),f.p.clone().add(V(0,2,0)),'#ffd27a','#3a1a00');
      if(f.own){if(minis.has(f.a)){play(f.a,'Death_A',{once:true});at(1.3,()=>{S.remove(f.a.o);minis.delete(f.a)})}}else{shake=Math.max(shake,.2);play(target,'Hit_A',{once:true,done:()=>play(target,'Idle_A')});if(target.ry!=null){target.o.rotation.y=target.ry;target.ry=null}}})});
    return}
   const mat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{c:{value:new THREE.Color(cls.k==='vamp'?0x7a0010:col())},c2:{value:new THREE.Color(cls.k==='vamp'?0xff2a3a:col2())},o:{value:1},t:{value:0},uB:{value:cls.k==='vamp'?.5:.16}},
    vertexShader:'uniform float t;varying vec3 vN;varying vec3 vP;void main(){vec3 p=position*(1.+.045*sin(t*5.+position.y*4.)+.03*sin(t*7.+position.x*5.));vN=normalize(normalMatrix*normal);vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',
    fragmentShader:'uniform vec3 c;uniform vec3 c2;uniform float o;uniform float t;uniform float uB;varying vec3 vN;varying vec3 vP;void main(){float f=pow(1.-abs(vN.z),2.);float s=pow(max(dot(vN,normalize(vec3(-.45,.6,.66))),0.),36.);float s2=pow(max(dot(vN,normalize(vec3(.5,-.5,.7))),0.),60.)*.5;float band=.5+.5*sin(vP.y*5.+t*2.+vP.x*3.);vec3 col=mix(c,c2,f*.7+band*.15)+vec3(1.)*(s+s2);gl_FragColor=vec4(col,(uB+f*.75+s+s2)*o);}'});
   const b=new THREE.Mesh(new THREE.SphereGeometry(R0,36,24),mat);b.position.copy(f.p).setY(.2);S.add(b);extra.add(b);
   splash(f.p.clone().setY(.1),.5);floatTxt('Preso!',f.p.clone().add(V(0,2.9,0)),'#bff4ff','#06305a');play(f.a,'Hit_A',{once:true,done:()=>play(f.a,'Idle_A')});
   task(0,L,(lt,dt)=>{const up=Math.min(lt/.5,1),e=1-Math.pow(1-up,3),bob=Math.sin(lt*2.2+ph)*.13*e;mat.uniforms.t.value=lt;
    const sq=1+Math.sin(lt*6+ph)*.05;b.scale.set(e*sq,e*(2-sq),e*sq);b.position.y=.2+e*1.05+bob;f.a.o.position.y=e*.62+bob;f.a.o.rotation.y+=dt*.9;f.a.m.timeScale=1-.8*e;
    if(lt>L-.5)mat.uniforms.o.value=.75+.25*Math.sin(lt*40);
    if(Math.random()<.35){const a=rnd(0,6.28),r=rnd(.2,.8);P({tex:'bubble',norm:true,p:b.position.clone().add(V(Math.cos(a)*r,rnd(-.8,.2),Math.sin(a)*r)),v:V(0,rnd(.5,1.1),0),c:0xffffff,s0:rnd(.1,.22),s1:.06,a0:.9,a1:0,life:.8},true)}
    if(Math.random()<.2)P({tex:'drop',norm:true,p:b.position.clone().add(V(rnd(-.5,.5),-R0*.9,rnd(-.5,.5))),v:V(0,-2.5,0),c:col(),s0:.11,s1:.05,life:.4,g:6},true)},
   ()=>{S.remove(b);b.geometry.dispose();mat.dispose();const c0=b.position.clone();// estouro
    drops({p:c0,n:90,life:[.4,.8],speed:[3,7]},()=>new SphereEmitter({radius:R0*.8,thickness:.2}));ripple(f.p,3.2,i);D({tex:'foam',p:f.p.clone().setY(.066),c:col(),norm:true,s0:.8,s1:2.4,a0:.5,a1:0,life:1});flash(col(),7,c0,.3,6);P({tex:'circle_05',p:c0,c:0xffffff,s0:R0*2,s1:R0*3.2,a0:.9,a1:0,life:.25},true);
    const y0=f.a.o.position.y;f.a.m.timeScale=1;task(0,.16,lt=>{f.a.o.position.y=y0*(1-Math.min(lt/.16,1))},()=>{f.a.o.position.y=0;floatTxt('-'+(18+Math.round(rnd(0,8))),f.p.clone().add(V(0,2,0)),'#ffd27a','#3a1a00');
     if(f.own){if(minis.has(f.a)){play(f.a,'Death_A',{once:true});at(1.3,()=>{S.remove(f.a.o);minis.delete(f.a)})}}else{shake=Math.max(shake,.2);play(target,'Hit_A',{once:true,done:()=>play(target,'Idle_A')});if(target.ry!=null){target.o.rotation.y=target.ry;target.ry=null}}})})}))},
 creep(d){// raízes abrem em cone numa só direção (a Prisão em grupo cerca todos de todos os lados); na Sombra viram tentáculos
  const K=sch.k,SO=K==='so',ISV=phys()||K==='na',NA=ISV,RC={fo:0x8a2a08,ge:0xeaf8ff,ra:0x10205a,te:0xb08a30,ar:0x2a8f8a,ag:0x1f78d0},RE={fo:0xff5a14,ge:0xcfefff,ra:0x2a4acc,te:0xffcf6e,ar:0x3fe0d0,ag:0x3ab8ff},L=2.2,t0=d*.4,h=hero.o.position.clone(),foes=[{a:target,p:TPOS.clone(),own:false}];
  foes.push(...api.foes(3));
  at(t0,()=>{D({tex:'circle_05',p:h.clone().setY(.07),c:col(),s0:.4,s1:3,a0:.8,a1:0,life:.6});if(NA)bloom3(h,1,3);
   foes.forEach((f,i)=>{const dir=f.p.clone().sub(h),len=dir.length();dir.normalize();const sd=V(-dir.z,0,dir.x),pts=[],ph=rnd(0,6);
    for(let j=0;j<=14;j++){const t=j/14;pts.push(h.clone().addScaledVector(dir,.5+t*(len-.9)).addScaledVector(sd,Math.sin(t*7+ph)*.5*Math.sin(t*Math.PI)).setY(.1+Math.sin(t*20+ph)*.03))}
    const curve=new THREE.CatmullRomCurve3(pts),geo=new THREE.TubeGeometry(curve,60,.075,6,false),mat=new THREE.MeshStandardMaterial({color:ISV?0x2c6a24:(RC[K]??0x241040),emissive:ISV?0x1c5a12:(RE[K]??col()),emissiveIntensity:K==='fo'?1.1:K==='ra'?.7:K==='ge'?.55:.45,roughness:K==='ge'?.15:.5,transparent:true,opacity:1}),m=new THREE.Mesh(geo,mat),lg=new THREE.Group();
    m.castShadow=true;m.visible=!SO;geo.setDrawRange(0,0);S.add(m);extra.add(m);S.add(lg);extra.add(lg);const total=geo.index.count,T=.75+i*.1;let lv=0;
    task(0,T,lt=>{const k=Math.min(lt/T,1),e=k*k*(3-2*k);geo.setDrawRange(0,Math.floor(total*e/36)*36);const tip=curve.getPoint(e);
     while(lv<e*18){const q=curve.getPoint(lv/18);lv++;
      if(NA){const lf=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({map:TX.leaf,color:lv%3?0x6fdc5a:0xb8e86b,transparent:true,alphaTest:.3,side:THREE.DoubleSide}));lf.position.copy(q).addScaledVector(sd,(lv%2?1:-1)*.16).setY(.2);lf.rotation.set(-1.1+rnd(-.3,.3),rnd(0,6.28),0);lf.scale.setScalar(.01);lg.add(lf);const sz=rnd(.26,.4);task(0,.25,l2=>lf.scale.setScalar(Math.max(.01,Math.min(l2/.25,1)*sz)))}
      else if(SO)P({tex:'smoke_04',p:q.clone().setY(.3),v:V(0,rnd(.3,.8),0),c:lv%2?0x1a0830:col(),norm:true,s0:.4,s1:.9,a0:.7,a1:0,life:.8},true);
      else{// cada escola deixa o seu rastro ao longo da raiz: forma própria e um par de luz e escuro
       const y0=q.clone().setY(.2);
       if(K==='fo'){P({tex:'flame_03',p:y0,v:V(rnd(-.2,.2),rnd(.8,1.6),rnd(-.2,.2)),c:lv%2?0xff7a1e:0xffc040,s0:.4,s1:.05,life:.7},true);P({tex:'smoke_04',norm:true,p:y0.clone().setY(.5),v:V(0,.7,0),c:0x1a0a06,s0:.3,s1:.8,a0:.5,a1:0,life:.9},true)}
       else if(K==='ge'){const sp=new THREE.Mesh(new THREE.ConeGeometry(.12,.7,5),new THREE.MeshStandardMaterial({color:0xf4fcff,emissive:0xbfe8ff,emissiveIntensity:.55,transparent:true,opacity:.95,roughness:.1}));sp.position.copy(q).setY(.02);sp.rotation.set(rnd(-.7,.7),0,rnd(-.7,.7));sp.scale.setScalar(.01);S.add(sp);extra.add(sp);const z=rnd(.7,1.3);task(0,.22,l2=>sp.scale.setScalar(Math.max(.01,Math.min(l2/.22,1)*z)));burst(y0,2,0xdff8ff,'star_04',1.5,.5)}
       else if(K==='ra'){for(let k2=0;k2<3;k2++){const a2=rnd(0,6.28),r2=rnd(.25,.5),q2=q.clone().add(V(Math.cos(a2)*r2,rnd(.05,.45),Math.sin(a2)*r2)),q1=q.clone().add(V(Math.cos(a2+.9)*.12,.08,Math.sin(a2+.9)*.12));bolt(q1,q2,k2?0xbfe6ff:0xffffff,.012,.1,.18)}if(Math.random()<.5)P({tex:'spark_06',p:y0,v:V(rnd(-.5,.5),rnd(.3,1),rnd(-.5,.5)),c:0xffffff,s0:.25,s1:0,life:.2},true)}
       else if(K==='te'){P({tex:'symbol_02',p:y0.clone().setY(.1),v:V(0,.3,0),c:lv%2?0xffcf6e:0xfff0b0,s0:.45,s1:.2,a0:.9,a1:0,life:.8,vr:2},true);P({tex:'smoke_04',norm:true,p:y0,v:V(0,.3,0),c:0x3a2a0a,s0:.3,s1:.7,a0:.4,a1:0,life:.8},true)}
       else if(K==='ag'){for(let k2=0;k2<2;k2++)P({tex:'drop',norm:true,p:y0,v:V(rnd(-.8,.8),rnd(1.5,3),rnd(-.8,.8)),c:k2?0xffffff:0xbff4ff,s0:.22,s1:.06,g:9,life:.6},true)}
       else{P({tex:lv%2?'magic_02':'symbol_02',p:y0.clone().setY(.1),v:V(0,.4,0),c:col(),s0:.4,s1:.15,a0:1,a1:0,life:.8,vr:3},true);P({tex:'smoke_04',norm:true,p:y0,v:V(0,.3,0),c:0x0a2a2a,s0:.3,s1:.7,a0:.4,a1:0,life:.8},true)}}}
     if(Math.random()<.6)P({tex:NA?'leaf':SO?'smoke_04':K==='ag'?'drop':tex(),norm:NA||SO||K==='ag',p:tip.clone().setY(.25),v:V(rnd(-.6,.6),rnd(.5,1.4),rnd(-.6,.6)),c:NA?0x9be86b:SO?0x3a1466:col(),s0:.2,s1:.08,a0:1,a1:0,life:.5,vr:4},true)},
    ()=>{geo.setDrawRange(0,total);if(f.own&&!minis.has(f.a))return;if(NA)ringPts(f.p,.55,4,q=>tendril(q,rnd(1.7,2.2),L,{...VINE,lean:f.p,r:.13,amp:.2}));else if(SO){voidDome(f.p.clone().setY(1),1.25,L);smokeBig(f.p.clone().setY(.3),5,.8,1.5)}else{ground(f.p,1.3,L,.9);burst(f.p.clone().setY(.4),14,col(),phys()?'spark_05':tex(),3.5)}if(NA)bloom3(f.p,1,3);
     floatTxt('Preso!',f.p.clone().add(V(0,2.7,0)),NA?'#c8ffb0':'#d8b0ff',NA?'#0b2a14':'#1a0630');play(f.a,'Hit_A',{once:true,done:()=>play(f.a,'Idle_A')});f.a.m.timeScale=.2;flash(col(),5,f.p.clone().setY(1),.4,5);
     for(let n=1;n<=3;n++)at(n*L/3.2,()=>floatTxt('-'+(6+Math.round(rnd(0,4))),f.p.clone().add(V(rnd(-.4,.4),2,0)),'#ffd27a','#3a1a00'));
     at(L,()=>{f.a.m.timeScale=1;task(0,.5,lt=>{mat.opacity=1-lt/.5;lg.scale.setScalar(Math.max(.01,1-lt/.5))},()=>{S.remove(m);S.remove(lg);geo.dispose()});if(NA)leaves(f.p.clone().setY(.4),{n:24,r:.5,sp:[1.5,4]});
      if(f.own){if(minis.has(f.a)){play(f.a,'Death_A',{once:true});at(1.3,()=>{S.remove(f.a.o);minis.delete(f.a)})}}else{shake=Math.max(shake,.15);play(target,'Hit_A',{once:true,done:()=>play(target,'Idle_A')})}})})})})},
 shield(d){ground(hero.o.position,1.2,Math.max(d,1.5),.7);if(sch.k==='ag'){const L=Math.max(d,1.8);const b=new THREE.Mesh(new THREE.SphereGeometry(1.25,32,20),wMat());b.material.opacity=.28;b.position.copy(hero.o.position).setY(1);S.add(b);extra.add(b);task(0,L,lt=>{const k=Math.min(lt/.25,1)*(lt>L-.3?Math.max(0,(L-lt)/.3):1);const w=Math.sin(lt*7)*.05;b.scale.set(k*(1+w),k*(1-w),k*(1+w));if(Math.random()<.5){const a=rnd(0,6.28),y=rnd(.3,1.9);P({tex:'drop',norm:true,p:hero.o.position.clone().add(V(Math.cos(a)*1.1,y,Math.sin(a)*1.1)),v:V(0,-1.6,0),c:Math.random()<.5?0xffffff:col(),s0:.12,s1:.05,life:.6},true)}},()=>S.remove(b))}const s=P({tex:'circle_05',p:hero.o.position.clone().add(V(0,1,0)),c:col(),s0:2.4,s1:2.6,a0:.7,a1:0,life:Math.max(d,1.5)});task(0,1.5,()=>{if(Math.random()<.3)P({tex:tex(),p:hero.o.position.clone().add(V(rnd(-1,1),rnd(.3,2),rnd(-1,1))),c:col(),s0:.3,s1:0,life:.5})})},
 dodge(d){task(0,d*.6,()=>{if(Math.random()<.5)P({tex:phys()?'smoke_04':tex(),p:hero.o.position.clone().add(V(0,.8,0)),c:phys()?0x777777:col(),norm:phys(),s0:.8,s1:1.4,a0:.5,a1:0,life:.5})})},
 dash(d){const from=hero.o.position.clone(),to=spot(1.7),T=d*.5;task(0,T,lt=>{hero.o.position.lerpVectors(from,to,Math.min(lt/T,1));mtrail()},()=>{hero.o.position.copy(to);streak(from,to,col())})},
 leap(d){const from=hero.o.position.clone(),to=spot(1.5),T=d*.55;// salta por cima e cai cravando as armas
  task(0,T,lt=>{const k=Math.min(lt/T,1);hero.o.position.lerpVectors(from,to,k);hero.o.position.y=Math.sin(k*Math.PI)*1.5;mtrail()},
   ()=>{hero.o.position.copy(to);faceT();streak(from,to,col());cut(chest(),.8,col2());cut(chest(),-.8,col());ground(TPOS,1.2,.9,.9);D({tex:'circle_03',p:TPOS.clone().setY(.07),c:col(),s0:.5,s1:4.2,a0:1,a1:0,life:.5});burst(TPOS.clone().add(V(0,.2,0)),18,col(),phys()?'spark_05':tex(),4.5);shake=.3;hit(true);dmg(28,8)})},
 chain(d,d1){// Guardião das Marés: lança a corrente, enrola o inimigo, puxa para perto, golpeia e devolve
  const hp=hero.o.position.clone(),dir=TPOS.clone().sub(hp).setY(0).normalize(),near=hp.clone().addScaledVector(dir,1.8),c=col(),c2=col2();
  const CH=new THREE.InstancedMesh(new THREE.TorusGeometry(.1,.034,6,12),new THREE.MeshStandardMaterial({color:0xb8c6d0,metalness:.9,roughness:.3,emissive:c,emissiveIntensity:phys()?.15:.9}),110);CH.frustumCulled=false;CH.count=0;CH.castShadow=true;S.add(CH);extra.add(CH);
  const XA=V(1,0,0),roll=new THREE.Quaternion().setFromAxisAngle(XA,Math.PI/2),mm=new THREE.Matrix4(),sc=V(1.45,1,1),qq=new THREE.Quaternion(),tg=V();let reach=0,wrap=0,spin=0,on=true;
  const draw=()=>{if(!on)return;const a=handP(),tp=target.o.position,b=a.clone().lerp(tp.clone().setY(1.05),reach),dd=b.clone().sub(a),len=dd.length(),n=Math.max(1,Math.min(70,Math.round(len/.165))),q0=new THREE.Quaternion().setFromUnitVectors(XA,dd.clone().normalize());let k=0;
   for(let i=0;i<n;i++){const t=(i+.5)/n,pp=a.clone().addScaledVector(dd,t);pp.y-=Math.sin(t*Math.PI)*.25*Math.min(1,len/4);pp.y+=Math.sin(t*14-spin*3)*.05*(1-reach*.5);mm.compose(pp,i%2?q0.clone().multiply(roll):q0,sc);CH.setMatrixAt(k++,mm)}
   const nw=Math.round(34*wrap);for(let i=0;i<nw;i++){const t=i/34,an=t*6.283*3+spin,R=.5-.08*wrap,pp=V(tp.x+Math.cos(an)*R,.45+t*1.05,tp.z+Math.sin(an)*R);tg.set(-Math.sin(an),.06,Math.cos(an)).normalize();qq.setFromUnitVectors(XA,tg);mm.compose(pp,i%2?qq.clone().multiply(roll):qq,sc);CH.setMatrixAt(k++,mm)}
   CH.count=k;CH.instanceMatrix.needsUpdate=true};
  const drip=(p,n=1)=>{for(let i=0;i<n;i++)P({tex:phys()?'spark_05':tex(),norm:sch.k==='ag'||sch.k==='so',p:p.clone().add(V(rnd(-.3,.3),rnd(-.2,.3),rnd(-.3,.3))),v:V(rnd(-1,1),rnd(1,2.6),rnd(-1,1)),c:Math.random()<.5?c:c2,s0:.2,s1:.05,g:7,life:.5})};
  const t0=d1*.42;
  task(t0,.24,lt=>{reach=Math.min(lt/.22,1);spin+=.1;draw();if(Math.random()<.6)drip(handP().lerp(chest(),reach))},()=>{reach=1;hit(false);dmg(8,4);burst(chest(),10,c,phys()?'spark_05':tex(),3.5);D({tex:'circle_03',p:TPOS.clone().setY(.07),c,s0:.4,s1:2.6,a0:1,a1:0,life:.4})});
  task(t0+.24,.3,lt=>{wrap=Math.min(lt/.28,1);spin+=.35;draw()},()=>{wrap=1;shake=Math.max(shake,.12)});
  task(t0+.54,.4,lt=>{const k=Math.min(lt/.4,1),e=k*k*(3-2*k);target.o.position.lerpVectors(TPOS,near,e);spin+=.2;draw();if(Math.random()<.8)drip(target.o.position.clone().setY(.3))},()=>{target.o.position.copy(near)});
  task(t0+.94,Math.max(.1,d1+(d-d1)*.42-t0-.94),()=>{spin+=.08;draw()});
  at(d1+(d-d1)*.42,()=>{on=false;CH.count=0;ground(near,1.3,.9,.9);D({tex:'circle_03',p:near.clone().setY(.07),c,s0:.5,s1:4.4,a0:1,a1:0,life:.5});burst(near.clone().setY(1),20,c,phys()?'spark_05':tex(),5);starPop(near.clone().setY(1.1),c2,8,4,.4);flash(c,8,near.clone().setY(1),.35);shake=.32;hit(true);floatTxt('-'+(34+Math.round(rnd(0,8))),near.clone().add(V(0,2.2,0)),'#ffd27a','#3a1a00');
   task(.05,.32,lt=>{const k=Math.min(lt/.32,1);target.o.position.lerpVectors(near,TPOS,1-(1-k)*(1-k));target.o.position.y=Math.sin(k*Math.PI)*.5},()=>{target.o.position.copy(TPOS)})})},
 through(d,d1){const from=hero.o.position.clone(),dir=TPOS.clone().sub(from).setY(0).normalize(),to=TPOS.clone().addScaledVector(dir,1.7),T=.2;// atravessa o alvo cortando e sai do outro lado
  at(d1*.2,()=>task(0,T,lt=>{hero.o.position.lerpVectors(from,to,Math.min(lt/T,1));mtrail()},()=>{hero.o.position.copy(to);faceT();streak(from,to,col());[.7,-.7,0].forEach((a,i)=>at(i*.08,()=>{cut(chest(),a,i%2?col2():col(),2.6);hit(i===2);dmg(9,4)}))}));
  at(d1+(d-d1)*.4,()=>{arc(hero.o.position.clone().add(V(0,1.1,0)),hero.o.rotation.y,col());hit(true);dmg(16,6);burst(chest(),12,col(),phys()?'spark_05':tex(),4)})},
 backthrow(d,d1){const from=hero.o.position.clone(),to=spot(4.8),T=d1*.6;// corta, salta para trás e solta um leque de adagas
  arc(hero.o.position.clone().add(V(0,1.1,0)),hero.o.rotation.y,col());hit(false);
  task(d1*.1,T,lt=>{const k=Math.min(lt/T,1);hero.o.position.lerpVectors(from,to,k);hero.o.position.y=Math.sin(k*Math.PI)*.7;mtrail()},()=>{hero.o.position.copy(to);faceT();streak(from,to,col())});
  at(d1+(d-d1)*.45,()=>{const h=handP(),v=chest().sub(h);[-.3,0,.3].forEach(a=>{const t2=h.clone().add(rotY(v,a));fly({from:h.clone(),to:t2,dur:.3,arc:.15,mesh:GL['dagger.gltf'],spin:25,size:.6,done:()=>{cut(t2,rnd(-1,1),col(),1.5);if(a===0){hit(true);dmg(14,6)}}})})})}
};
// ---------- relíquias: o objeto aparece sobre a cabeça do herói enquanto o poder acontece ----------
function relClone(file,size=.8,tint){const o=GL[file].scene.clone();const b=new THREE.Box3().setFromObject(o),sz=b.getSize(V()),c=b.getCenter(V());const g=new THREE.Group();o.position.sub(c);g.add(o);g.scale.setScalar(size/Math.max(sz.x,sz.y,sz.z));
 o.traverse(m=>{if(m.isMesh){m.material=m.material.clone();if(tint){m.material.color.set(tint);m.material.emissive=new THREE.Color(tint);m.material.emissiveIntensity=.5}}});return g}
function hourglass(){const g=new THREE.Group(),gold=new THREE.MeshStandardMaterial({color:0xd8a032,emissive:0x8a5a10,emissiveIntensity:.5,metalness:.7,roughness:.3}),glass=new THREE.MeshStandardMaterial({color:0xcfefff,transparent:true,opacity:.35,roughness:.05}),sand=new THREE.MeshStandardMaterial({color:0xffd870,emissive:0xffb020,emissiveIntensity:.8});
 for(const y of [-.42,.42]){const d=new THREE.Mesh(new THREE.CylinderGeometry(.3,.3,.07,20),gold);d.position.y=y;g.add(d)}
 for(const sgn of [1,-1]){const c=new THREE.Mesh(new THREE.ConeGeometry(.24,.4,20,1,true),glass);c.position.y=sgn*.2;c.rotation.x=sgn>0?Math.PI:0;g.add(c)}
 const s1=new THREE.Mesh(new THREE.ConeGeometry(.15,.2,16),sand);s1.position.y=-.29;g.add(s1);const s2=new THREE.Mesh(new THREE.ConeGeometry(.16,.18,16),sand);s2.rotation.x=Math.PI;s2.position.y=.16;g.add(s2);
 for(let i=0;i<3;i++){const p=new THREE.Mesh(new THREE.CylinderGeometry(.025,.025,.84,6),gold);const a=i/3*6.283;p.position.set(Math.cos(a)*.26,0,Math.sin(a)*.26);g.add(p)}return g}
function moonSeed(){const g=new THREE.Group();const sd=new THREE.Mesh(new THREE.SphereGeometry(.26,18,14),new THREE.MeshStandardMaterial({color:0xe8ffd0,emissive:0x9fe87a,emissiveIntensity:.9,roughness:.3}));sd.scale.set(.8,1.15,.8);g.add(sd);
 for(const sgn of [1,-1]){const l=new THREE.Mesh(new THREE.PlaneGeometry(.42,.42),new THREE.MeshBasicMaterial({map:TX.leaf,color:0x6fdc5a,transparent:true,side:THREE.DoubleSide,depthWrite:false}));l.position.set(sgn*.2,.38,0);l.rotation.z=-sgn*.7;g.add(l)}return g}
// relíquias das fases novas (Porto Naufragado, Mina Esquecida, Solar dos Ecos)
function anchorMesh(){const g=new THREE.Group(),iron=new THREE.MeshStandardMaterial({color:0x9db4c2,metalness:.85,roughness:.3,emissive:0x1a5a78,emissiveIntensity:.5}),tipM=new THREE.MeshStandardMaterial({color:0x58c8e8,emissive:0x58c8e8,emissiveIntensity:1.6});
 const sh=new THREE.Mesh(new THREE.CylinderGeometry(.05,.05,.8,10),iron);g.add(sh);const eye=new THREE.Mesh(new THREE.TorusGeometry(.1,.035,8,18),iron);eye.position.y=.48;g.add(eye);
 const bar=new THREE.Mesh(new THREE.CylinderGeometry(.04,.04,.46,8),iron);bar.rotation.z=Math.PI/2;bar.position.y=.26;g.add(bar);
 const arc=new THREE.Mesh(new THREE.TorusGeometry(.33,.055,8,22,Math.PI),iron);arc.rotation.z=Math.PI;arc.position.y=-.1;g.add(arc);
 for(const sx of [-1,1]){const t=new THREE.Mesh(new THREE.ConeGeometry(.1,.24,4),tipM);t.position.set(sx*.33,.0,0);g.add(t)}return g}
function gearMesh(R=.38,teeth=10,color=0xf2b84b,em=.35){const g=new THREE.Group(),mat=new THREE.MeshStandardMaterial({color,metalness:.85,roughness:.3,emissive:color,emissiveIntensity:em});
 g.add(new THREE.Mesh(new THREE.CylinderGeometry(R,R,R*.22,20),mat));for(let i=0;i<teeth;i++){const a=i/teeth*6.283,t=new THREE.Mesh(new THREE.BoxGeometry(R*.34,R*.2,R*.26),mat);t.position.set(Math.cos(a)*R*1.08,0,Math.sin(a)*R*1.08);t.rotation.y=-a;g.add(t)}
 g.add(new THREE.Mesh(new THREE.CylinderGeometry(R*.3,R*.3,R*.34,12),new THREE.MeshStandardMaterial({color:0x3a2c22,metalness:.6,roughness:.5})));return g}
function gearRelic(){const g=new THREE.Group(),a=gearMesh(.36);a.rotation.x=Math.PI/2;g.add(a);const b=gearMesh(.18,8,0xb87333);b.rotation.x=Math.PI/2;b.position.set(.38,.36,-.04);g.add(b);return g}
function veilMesh(){// fantasminha: cabeça redonda, corpo de lençol com barra ondulada, olhos e boca escuros, dois bracinhos
 const g=new THREE.Group(),pr=[];for(let i=0;i<=8;i++){const a=i/8*Math.PI/2;pr.push(new THREE.Vector2(Math.sin(a)*.3,.14+Math.cos(a)*.3))}for(let i=1;i<=8;i++)pr.push(new THREE.Vector2(.3+i*.006,.14-i*.065));
 const geo=new THREE.LatheGeometry(pr,28),p=geo.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i);if(y<.05){const t=Math.min(1,(.05-y)/.42),an=Math.atan2(z,x),w=Math.sin(an*6);p.setXYZ(i,x*(1+.16*w*t),y+.07*w*t*t,z*(1+.16*w*t))}}geo.computeVertexNormals();
 const mat=new THREE.MeshStandardMaterial({color:0xe6fffa,emissive:0x4fd8c4,emissiveIntensity:.45,transparent:true,opacity:.9,side:THREE.DoubleSide,roughness:.35});g.add(new THREE.Mesh(geo,mat));
 const dk=new THREE.MeshBasicMaterial({color:0x0c1a22});for(const sx of [-1,1]){const e=new THREE.Mesh(new THREE.SphereGeometry(.06,10,8),dk);e.scale.set(.8,1.25,.5);e.position.set(sx*.11,.24,.25);g.add(e);const arm=new THREE.Mesh(new THREE.SphereGeometry(.09,10,8),mat);arm.scale.set(1.3,.8,.8);arm.position.set(sx*.33,.05,.06);arm.rotation.z=sx*-.5;g.add(arm)}
 const mo=new THREE.Mesh(new THREE.SphereGeometry(.05,10,8),dk);mo.scale.set(1,1.3,.5);mo.position.set(0,.1,.285);g.add(mo);return g}
let ghostKeep=null;ENG.relReset=()=>{target.o.position.copy(TPOS);if(ghostKeep){ghostKeep.forEach(([m,mat])=>{m.material=mat});ghostKeep=null}};
const REL=[
 {n:'Escudo',s:'te',c:0xffcf6e,make:()=>amulet(1),fx:'esc'},
 {n:'Passo',s:'so',c:0xa866ff,make:()=>relClone('star_blue.gltf',.75,0xa866ff),fx:'passo'},
 {n:'Brasa',s:'fo',c:0xff7a1e,make:()=>relClone('lantern_hanging.gltf',.9),fx:'brasa'},
 {n:'Gelo',s:'ge',c:0x8fe4ff,make:()=>relClone('Gem_Large.gltf',.8,0x8fd8ff),fx:'gelo'},
 {n:'Ampulheta',s:'te',c:0xffcf6e,make:hourglass,fx:'amp'},
 {n:'Semente do Luar',s:'na',c:0x9fe87a,make:moonSeed,fx:'sem'},
 {n:'Âncora do Naufrágio',s:'ag',c:0x58c8e8,make:anchorMesh,fx:'anc'},
 {n:'Engrenagem Mestra',s:'te',c:0xffb450,make:gearRelic,fx:'eng'},
 {n:'Véu Espectral',s:'so',c:0xb8f4e8,make:veilMesh,fx:'veu'}];
function relicShow(r,dur){const g=new THREE.Group(),m=r.make();g.add(m);S.add(g);extra.add(g);flash(r.c,4,hero.o.position.clone().add(V(0,3.1,0)),dur,5);
 const halo=P({tex:'circle_05',p:V(),c:r.c,s0:1.7,s1:1.7,a0:.45,a1:.45,life:dur,rot:0},true),glow=P({tex:'light_02',p:V(),c:r.c,s0:1.9,s1:1.9,a0:.12,a1:.12,life:dur},true);
 task(0,dur,lt=>{const k=Math.min(lt/.25,1)*(lt>dur-.3?Math.max(0,(dur-lt)/.3):1),pop=lt<.35?1+Math.sin(lt/.35*Math.PI)*.35:1;const p=hero.o.position.clone().add(V(0,3.1+Math.sin(lt*3)*.08,0));
  g.position.copy(p);g.scale.setScalar(Math.max(k*pop,.01));m.rotation.y=lt*2.4;halo.position.copy(p);glow.position.copy(p);halo.material.rotation=lt;
  if(Math.random()<.4)P({tex:'star_06',p:p.clone().add(V(rnd(-.4,.4),rnd(-.3,.3),rnd(-.4,.4))),v:V(0,rnd(-1.2,-.4),0),c:r.c,s0:.16,s1:0,life:.6},true)},()=>{S.remove(g);halo.material.opacity=0;glow.material.opacity=0})}
// ---------- relíquias fortes: pegam o grupo inteiro e têm começo, meio e fim ----------
function heater(sz=1){const g=new THREE.Group(),shp=k=>{const q=new THREE.Shape();q.moveTo(-.5*k,.55*k);q.lineTo(.5*k,.55*k);q.lineTo(.5*k,.05*k);q.quadraticCurveTo(.48*k,-.45*k,0,-.75*k);q.quadraticCurveTo(-.48*k,-.45*k,-.5*k,.05*k);q.closePath();return q};
 const gold=new THREE.MeshStandardMaterial({color:0xe0b040,emissive:0x8a5a10,emissiveIntensity:.5,metalness:.8,roughness:.3}),field=new THREE.MeshStandardMaterial({color:0x2f55b0,emissive:0x10204a,emissiveIntensity:.5,metalness:.3,roughness:.5});
 const rim=new THREE.Mesh(new THREE.ExtrudeGeometry(shp(1.13),{depth:.06,bevelEnabled:false}),gold);rim.position.set(0,.01,-.03);const face=new THREE.Mesh(new THREE.ExtrudeGeometry(shp(1),{depth:.1,bevelEnabled:true,bevelSize:.03,bevelThickness:.03,bevelSegments:2}),field);
 const v=new THREE.Mesh(new THREE.BoxGeometry(.12,1.1,.05),gold);v.position.set(0,-.05,.15);const h=new THREE.Mesh(new THREE.BoxGeometry(.85,.12,.05),gold);h.position.set(0,.2,.15);const boss=new THREE.Mesh(new THREE.SphereGeometry(.15,14,10),gold);boss.position.set(0,.2,.17);boss.scale.z=.6;g.add(rim,face,v,h,boss);g.scale.setScalar(sz);return g}
function amulet(sz=1){const g=new THREE.Group(),gold=new THREE.MeshStandardMaterial({color:0xe0b040,emissive:0x8a5a10,emissiveIntensity:.6,metalness:.85,roughness:.28});
 const ring=new THREE.Mesh(new THREE.TorusGeometry(.36,.075,10,36),gold),disc=new THREE.Mesh(new THREE.CylinderGeometry(.33,.33,.06,28),new THREE.MeshStandardMaterial({color:0x7a5210,metalness:.7,roughness:.5}));disc.rotation.x=Math.PI/2;
 const gem=new THREE.Mesh(new THREE.OctahedronGeometry(.19),new THREE.MeshStandardMaterial({color:0x4aa8ff,emissive:0x1f6fe0,emissiveIntensity:1.1,roughness:.1,flatShading:true}));gem.scale.z=.6;const loop=new THREE.Mesh(new THREE.TorusGeometry(.09,.03,8,18),gold);loop.position.y=.5;
 g.add(ring,disc,gem,loop);for(let i=0;i<8;i++){const a=i/8*6.283,st=new THREE.Mesh(new THREE.SphereGeometry(.035,8,6),gold);st.position.set(Math.cos(a)*.36,Math.sin(a)*.36,.07);g.add(st)}g.scale.setScalar(sz);return g}
function mob(){const foes=[{a:target,p:TPOS.clone(),own:false}];foes.push(...api.foes(3));return foes}
const alive=f=>!f.own||minis.has(f.a);
function smack(f,n,kill){if(!alive(f))return;floatTxt('-'+Math.round(n),f.p.clone().add(V(rnd(-.4,.4),2+rnd(0,.6),0)),'#ffd27a','#3a1a00');if(kill&&f.own){play(f.a,'Death_A',{once:true});at(1.3,()=>{S.remove(f.a.o);minis.delete(f.a)})}else play(f.a,'Hit_A',{once:true,done:()=>play(f.a,'Idle_A')})}
function shock(p,c,R,T=.6,y=.25){const m=new THREE.Mesh(new THREE.TorusGeometry(1,.13,8,64),new THREE.MeshBasicMaterial({color:c,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false}));m.rotation.x=-Math.PI/2;m.position.copy(p).setY(y);S.add(m);extra.add(m);task(0,T,lt=>{const q=lt/T,e=1-Math.pow(1-q,2.4),r=.4+e*R;m.scale.set(r,r,1.6-q*1.3);m.material.opacity=.75*(1-q)*(1-q)},()=>S.remove(m));D({tex:'circle_03',p:p.clone().setY(.07),c,s0:.6,s1:R*2.1,a0:.45,a1:0,life:T})}
function relicCast(c){const hp=hero.o.position.clone();const bm=new THREE.Mesh(new THREE.CylinderGeometry(.5,.9,3.2,20,1,true),new THREE.MeshBasicMaterial({color:c,map:TX.fadeV,transparent:true,opacity:.35,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,depthWrite:false}));bm.position.copy(hp).setY(1.6);S.add(bm);extra.add(bm);task(0,.7,lt=>{bm.material.opacity=.35*(1-lt/.7);bm.scale.x=bm.scale.z=1+lt},()=>S.remove(bm));
 D({tex:'magic_02',p:hp.clone().setY(.075),c,s0:2.5,s1:3.4,a0:.8,a1:0,life:1.2,vr:2});shock(hp,c,3.5,.5,.1);starPop(hp.clone().setY(3.1),c,6,4,.45);shake=Math.max(shake,.2)}
function iceRock(r){const g=new THREE.IcosahedronGeometry(r,1),p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),h=1+.3*Math.sin((x*12.9+y*78.2+z*37.7)/r);p.setXYZ(i,x*h,y*h*1.2,z*h)}g.computeVertexNormals();return g}
function iceShards(c0,n,spd,spread=.6){for(let k=0;k<n;k++){const sh=new THREE.Mesh(new THREE.OctahedronGeometry(rnd(.1,.26)),iceMat);sh.scale.set(.6,1.5,.6);sh.position.copy(c0).add(V(rnd(-spread,spread),rnd(-spread,spread),rnd(-spread,spread)));const v=V(rnd(-1,1),rnd(.3,1.3),rnd(-1,1)).normalize().multiplyScalar(rnd(spd*.45,spd)),w=V(rnd(-9,9),rnd(-9,9),0);S.add(sh);extra.add(sh);task(0,.9,(lt,dt)=>{v.y-=14*dt;sh.position.addScaledVector(v,dt);if(sh.position.y<.1){sh.position.y=.1;v.multiplyScalar(.5);v.y=Math.abs(v.y)*.4}sh.rotation.x+=w.x*dt;sh.rotation.y+=w.y*dt;if(lt>.6)sh.scale.multiplyScalar(.9)},()=>S.remove(sh))}}
function iceSpike(q,hh,r,life,tilt=.3){const g=new THREE.ConeGeometry(r,hh,5);g.translate(0,hh/2,0);const m=new THREE.Mesh(g,iceMat);m.position.copy(q).setY(0);m.rotation.set(rnd(-tilt,tilt),rnd(0,6),rnd(-tilt,tilt));m.scale.set(1,.01,1);m.castShadow=true;S.add(m);extra.add(m);task(0,life,lt=>{m.scale.y=Math.max(.01,Math.min(lt/.12,1)*(lt>life-.3?(life-lt)/.3:1))},()=>{S.remove(m);g.dispose()})}
const RFX={
 anc(){// corrente sai do herói, fisga o inimigo e arrasta até perto; a água espirra na chegada
  const hp=hero.o.position,dir=hp.clone().sub(TPOS).setY(0).normalize(),to=hp.clone().addScaledVector(dir,-1.7),from=TPOS.clone();
  const CH=new THREE.InstancedMesh(new THREE.TorusGeometry(.1,.032,6,12),new THREE.MeshStandardMaterial({color:0xaebfca,metalness:.9,roughness:.28,emissive:0x3ab0d0,emissiveIntensity:.85}),70);CH.frustumCulled=false;CH.count=0;S.add(CH);extra.add(CH);
  const head=anchorMesh();head.scale.setScalar(.8);head.visible=false;S.add(head);extra.add(head);const XA=V(1,0,0),roll=new THREE.Quaternion().setFromAxisAngle(XA,Math.PI/2),mm=new THREE.Matrix4(),sc=V(1.45,1,1);let reach=0;
  // corrente de elos de ferro: sai da mão, a âncora fisga o inimigo e a corrente recolhe
  const chain=()=>{const a=hp.clone().add(V(0,1.15,0)),b=a.clone().lerp(target.o.position.clone().setY(1.1),reach),d=b.clone().sub(a),len=d.length(),n=Math.max(1,Math.min(70,Math.round(len/.165))),q0=new THREE.Quaternion().setFromUnitVectors(XA,d.clone().normalize());
   for(let i=0;i<n;i++){const t=(i+.5)/n,pp=a.clone().addScaledVector(d,t);pp.y-=Math.sin(t*Math.PI)*.22*Math.min(1,len/4);mm.compose(pp,i%2?q0.clone().multiply(roll):q0,sc);CH.setMatrixAt(i,mm)}CH.count=n;CH.instanceMatrix.needsUpdate=true;head.visible=true;head.position.copy(b);head.rotation.set(0,Math.atan2(d.x,d.z),Math.PI/2)};
  D({tex:'circle_05',p:hp.clone().setY(.08),c:0x58c8e8,s0:11,s1:1.2,a0:.15,a1:.9,life:.45});
  task(.3,.3,lt=>{reach=Math.min(lt/.28,1);chain()});task(1.05,1.4,lt=>{chain();if(lt>1.1){const k=Math.max(0,(1.4-lt)/.3);CH.count=Math.round(CH.count*k);head.scale.setScalar(Math.max(.8*k,.01))}},()=>{CH.count=0;head.visible=false});at(.6,()=>{burst(from.clone().setY(1),10,0x9fd8e8,'spark_05',3);hit(false)});
  task(.6,.45,lt=>{const k=Math.min(lt/.45,1),e=k*k*(3-2*k);target.o.position.lerpVectors(from,to,e);chain();if(Math.random()<.7)P({tex:'drop',norm:true,p:target.o.position.clone().add(V(rnd(-.4,.4),.15,rnd(-.4,.4))),v:V(rnd(-1,1),rnd(1.5,3),rnd(-1,1)),c:Math.random()<.5?0xffffff:0x58c8e8,s0:.16,s1:.05,g:8,life:.5},true)},
   ()=>{target.o.position.copy(to);D({tex:'circle_03',p:to.clone().setY(.08),c:0x58c8e8,s0:.5,s1:3.4,a0:1,a1:0,life:.5});for(let i=0;i<22;i++){const a=rnd(0,6.28);P({tex:'drop',norm:true,p:to.clone().setY(.2),v:V(Math.cos(a)*rnd(1,3),rnd(2.5,5),Math.sin(a)*rnd(1,3)),c:i%2?0xffffff:0x58c8e8,s0:.2,s1:.06,g:10,life:.7},true)}flash(0x58c8e8,9,to.clone().setY(1),.4);shake=.3;hit(true);dmg(38,8)});
  task(1.05,1.2,()=>{if(Math.random()<.25)P({tex:'drop',norm:true,p:target.o.position.clone().add(V(rnd(-.5,.5),rnd(1.6,2.2),rnd(-.5,.5))),v:V(0,-1.5,0),c:0x9fd8e8,s0:.12,s1:.05,life:.5},true)});
  at(2.6,()=>{const b=target.o.position.clone();task(0,.35,lt=>target.o.position.lerpVectors(b,TPOS,Math.min(lt/.35,1)),()=>target.o.position.copy(TPOS))})},
 eng(){// três serras dentadas giram em volta do herói e cortam quem está perto
  placeHero(1.9,true);const hp=hero.o.position,grp=new THREE.Group();grp.position.copy(hp).setY(1.05);S.add(grp);extra.add(grp);
  const saws=[0,1,2].map(i=>{const sw=gearMesh(.42,10,0xffb450,.8);grp.add(sw);return sw});
  D({tex:'circle_05',p:hp.clone().setY(.08),c:0xffb450,s0:.6,s1:4.6,a0:.9,a1:0,life:.5});burst(hp.clone().setY(1),8,0xffc060,'spark_05',5,.4,.3,.05);
  task(.15,2.5,lt=>{const k=Math.min(lt/.3,1)*(lt>2.2?Math.max(0,(2.5-lt)/.3):1);grp.scale.setScalar(Math.max(k,.01));grp.rotation.y=lt*6;
   saws.forEach((sw,i)=>{const a=i/3*6.283;sw.position.set(Math.cos(a)*1.75,Math.sin(lt*5+i*2)*.12,Math.sin(a)*1.75);sw.rotation.y=-lt*16;
    if(Math.random()<.4){const w=sw.getWorldPosition(V());P({tex:'spark_05',p:w,v:V(rnd(-2,2),rnd(1,3),rnd(-2,2)),c:Math.random()<.5?0xffc060:0xfff0c0,s0:.28,s1:0,g:6,life:.35})}})},()=>S.remove(grp));
  for(let i=0;i<5;i++)at(.45+i*.42,()=>{const c=TPOS.clone().setY(1.1);burst(c,5,0xffc060,'spark_05',4.5,.4,.28,.05);bolt(c.clone().add(V(-.5,.3,0)),c.clone().add(V(.5,-.3,0)),0xfff0c0,.05,.1,.05);hit(i===4);dmg(13,3);shake=Math.max(shake,.1)})},
 veu(){// vira fantasma aos poucos, desliza flutuando em curva por dentro do inimigo e volta a ser sólido do outro lado
  const from=hero.o.position.clone(),to=spot(-2.6),dir=to.clone().sub(from).setY(0),len=dir.length();dir.normalize();const sd=V(-dir.z,0,dir.x),gm=[];
  const mk=x=>{const c=x.clone();c.transparent=true;c.opacity=1;c.depthWrite=false;if(c.emissive){c.emissive=new THREE.Color(0x7fe8d8);c.emissiveIntensity=0}gm.push(c);return c};
  const setG=k=>gm.forEach(c=>{c.opacity=1-.66*k;if(c.emissive)c.emissiveIntensity=.75*k});
  const mist=(p,n,sp=1)=>{for(let i=0;i<n;i++){const a=rnd(0,6.28);P({tex:'smoke_04',norm:true,p:p.clone().add(V(Math.cos(a)*.35,rnd(.2,1.7),Math.sin(a)*.35)),v:V(Math.cos(a)*sp*rnd(.2,1),rnd(.2,.7),Math.sin(a)*sp*rnd(.2,1)),c:i%2?0xb8f4e8:0x6fd8c8,s0:.45,s1:1.5,a0:.32,a1:0,life:rnd(1,1.6),drag:1.4},true)}};
  // manto: casca translúcida que ondula e se estica para trás conforme ele desliza
  const vm=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,uniforms:{t:{value:0},o:{value:0}},vertexShader:'uniform float t;varying vec3 vN;varying vec3 vP;void main(){vec3 q=position;float w=smoothstep(.4,-1.,q.y);q.x+=sin(t*3.+q.y*5.)*.12*w;q.z+=cos(t*2.3+q.y*4.)*.12*w-w*.45;q*=1.+.04*sin(t*5.+q.y*7.);vN=normalize(normalMatrix*normal);vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.);}',
   fragmentShader:'uniform float t;uniform float o;varying vec3 vN;varying vec3 vP;void main(){float f=pow(1.-abs(vN.z),1.8);float b=.5+.5*sin(vP.y*9.-t*4.+sin(vP.x*6.+t*2.)*2.);vec3 k=mix(vec3(.35,.82,.76),vec3(.85,1.,.96),f*.6+b*.25);float fade=smoothstep(-1.05,-.2,vP.y);gl_FragColor=vec4(k,(.03+f*.3+b*.06)*fade*o);}'}),veil=new THREE.Mesh(new THREE.SphereGeometry(1,32,24),vm);veil.scale.set(.72,1.25,.72);S.add(veil);extra.add(veil);veil.visible=false;
  at(.3,()=>{ghostKeep=[];hero.o.traverse(m=>{if(m.isMesh){ghostKeep.push([m,m.material]);m.material=Array.isArray(m.material)?m.material.map(mk):mk(m.material)}});mist(from,10,1.4);D({tex:'circle_05',p:from.clone().setY(.08),c:0x8fe8d8,s0:.5,s1:3.4,a0:.5,a1:0,life:.9});veil.visible=true});
  task(.3,.45,lt=>setG(Math.min(lt/.45,1)));
  const T=1.7;let tr=0;task(.5,T,(lt,dt)=>{const k=Math.min(lt/T,1),e=k*k*(3-2*k),bob=Math.sin(lt*3.2)*.1;hero.o.position.copy(from).addScaledVector(dir,len*e).addScaledVector(sd,Math.sin(e*Math.PI*2)*.7);hero.o.position.y=.28*Math.sin(Math.min(k*4,1)*Math.PI/2)*(k>.85?(1-k)/.15:1)+bob*.5;
    const e2=Math.min(1,e+.03),nx=from.clone().addScaledVector(dir,len*e2).addScaledVector(sd,Math.sin(e2*Math.PI*2)*.7);if(k<.97)hero.o.rotation.y=Math.atan2(nx.x-hero.o.position.x,nx.z-hero.o.position.z);
    vm.uniforms.t.value=lt;vm.uniforms.o.value=Math.min(lt/.3,1)*(k>.8?(1-k)/.2:1);veil.position.copy(hero.o.position).add(V(0,1.05,0));veil.rotation.y=hero.o.rotation.y;
    tr+=dt;if(tr>.06){tr=0;const hp=hero.o.position;P({tex:'smoke_04',norm:true,p:hp.clone().add(V(rnd(-.25,.25),rnd(.3,1.6),rnd(-.25,.25))),v:dir.clone().multiplyScalar(-.8).add(V(0,.3,0)),c:Math.random()<.5?0xb8f4e8:0x6fd8c8,s0:.5,s1:1.3,a0:.3,a1:0,life:1.1,drag:1},true);
     if(Math.random()<.5)P({tex:'sparkle',norm:true,p:hp.clone().add(V(rnd(-.4,.4),rnd(.3,1.8),rnd(-.4,.4))),v:V(0,rnd(.2,.6),0),c:0xdffff8,s0:.16,s1:0,a0:.9,a1:0,life:.7,vr:3},true);
     D({tex:'circle_05',p:hp.clone().setY(.07),c:0x8fe8d8,s0:.9,s1:1.6,a0:.16,a1:0,life:.8})}},
   ()=>{hero.o.position.copy(to);hero.o.position.y=0;faceT();play(hero,'Idle_A')});
  at(.5,()=>play(hero,'Running_A'));
  task(2.2,.5,lt=>setG(1-Math.min(lt/.5,1)),()=>{if(ghostKeep){ghostKeep.forEach(([m,mat])=>{m.material=mat});ghostKeep=null}veil.visible=false;mist(hero.o.position.clone(),8,.8);D({tex:'circle_05',p:hero.o.position.clone().setY(.08),c:0x8fe8d8,s0:3,s1:.5,a0:.5,a1:0,life:.7})})},
 esc(){const hp=hero.o.position.clone(),foes=mob(),G=0xffcf6e,T=3.4;relicCast(G);// cúpula dourada lisa em volta do herói: rebate os ataques e solta 3 pulsos que acertam todos
  D({tex:'circle_03',p:hp.clone().setY(.07),c:G,s0:3.4,s1:3.7,a0:.7,a1:.2,life:T,vr:-.6});
  const mat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{o:{value:1},t:{value:0}},vertexShader:'varying vec3 vN;varying vec3 vP;void main(){vN=normalize(normalMatrix*normal);vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform float o;uniform float t;varying vec3 vN;varying vec3 vP;void main(){float f=pow(1.-abs(vN.z),2.2);float s=pow(max(dot(vN,normalize(vec3(-.45,.6,.66))),0.),30.);float band=.5+.5*sin(vP.y*7.-t*3.);vec3 k=mix(vec3(1.,.72,.2),vec3(1.,.93,.6),f*.7+band*.12)+vec3(s);gl_FragColor=vec4(k,(.1+f*.7+s+band*.04)*o);}'}),b=new THREE.Mesh(new THREE.SphereGeometry(1.6,40,26),mat);b.position.copy(hp).setY(1);S.add(b);extra.add(b);let hitT=0;
  task(0,T,(lt,dt)=>{const k=Math.min(lt/.25,1)*(lt>T-.3?Math.max(0,(T-lt)/.3):1);hitT=Math.max(0,hitT-dt*4);b.position.copy(hero.o.position).setY(1);b.scale.setScalar(Math.max(k*(1+Math.sin(lt*8)*.015+hitT*.08),.01));mat.uniforms.t.value=lt;mat.uniforms.o.value=1+hitT*.6},()=>{S.remove(b);b.geometry.dispose();mat.dispose();starPop(hero.o.position.clone().setY(1),G,8,5,.5)});
  for(let i=0;i<3;i++)at(.6+i*.85,()=>{foes.forEach(f=>{if(!alive(f))return;const from=f.p.clone().setY(1.1),edge=hp.clone().setY(1.1).add(f.p.clone().sub(hp).setY(0).normalize().multiplyScalar(1.6));bolt(from,edge,0xff5a5a,.025,.12,.15);at(.12,()=>{burst(edge,3,G,'spark_05',3);ray(edge,from,G,.06,.3,.5)});at(.34,()=>smack(f,10+rnd(0,6),i===2))});at(.14,()=>{hitT=1;shock(hero.o.position.clone(),G,6.5,.55,.6);shake=Math.max(shake,.18)})})},
 passo(){const a=hero.o.position.clone(),foes=mob();relicCast(0xa866ff);// some na fumaça e reaparece atrás de cada inimigo dando um corte, depois volta
  task(0,.3,lt=>{for(let j=0;j<2;j++){const an=lt*16+j*3.14,r=.9*(1-lt/.3)+.15;P({tex:'smoke_04',p:a.clone().add(V(Math.cos(an)*r,.2+lt*5,Math.sin(an)*r)),v:V(0,.6,0),c:j?0x9a58f0:0x4a1a80,norm:true,s0:.5,s1:.9,a0:.8,a1:0,life:.5},true)}});
  at(.26,()=>smokePuff(a));at(.36,()=>{hero.o.visible=false});let prev=a.clone();
  foes.forEach((f,i)=>{const t=.75+i*.5,q=f.p.clone().add(V(Math.cos(i*2.1)*1.2,0,Math.sin(i*2.1)*1.2));
   at(t,()=>{streak(prev,q,0xa866ff,.6);prev=q.clone();smokePuff(q,.6);hero.o.position.copy(q);hero.o.rotation.y=Math.atan2(f.p.x-q.x,f.p.z-q.z);hero.o.visible=true;play(hero,'Melee_1H_Attack_Slice_Horizontal',{once:true,fade:.03})});
   at(t+.2,()=>{const c0=f.p.clone().setY(1.1);cut(c0,.7,0xd0a0ff,2.6);cut(c0,-.7,0xa866ff,2.6);smack(f,24+rnd(0,8),true);shake=Math.max(shake,.15)});at(t+.38,()=>{hero.o.visible=false})});
  const te=.75+foes.length*.5;at(te,()=>{streak(prev,a,0xa866ff,.6);smokePuff(a)});at(te+.14,()=>{hero.o.position.copy(a);faceT();hero.o.visible=true;play(hero,'Idle_A');flash(0xa866ff,8,a.clone().setY(1),.4)})},
 brasa(){const foes=mob();relicCast(0xff7a1e);// chuva de meteoros com aviso no chão e um meteoro gigante no fim
  const drop=(to,size,t,done)=>{D({tex:'circle_03',p:to.clone().setY(.07),c:0xff5a1e,s0:size*1.7,s1:size*.5,a0:.2,a1:1,life:t});at(Math.max(0,t-.45),()=>fly({from:to.clone().add(V(2.5,9,-2.5)),to,dur:.45,arc:0,size,done:()=>{fireGround(to,.7*size,.6,.6*size);sparks(to.clone().setY(.3),24,8);D({tex:'scorch_02',p:to.clone().setY(.066),c:0x1a0a04,norm:true,s0:size*1.4,s1:size*1.6,a0:.8,a1:0,life:2});shake=Math.max(shake,.13*size);done&&done()}}))};
  foes.forEach((f,i)=>drop(f.p.clone(),1.4,.75+i*.25,()=>smack(f,18+rnd(0,6),false)));for(let i=0;i<6;i++)drop(TPOS.clone().add(V(rnd(-3,3),0,rnd(-3,3))),1.1,.95+i*.22);
  drop(TPOS.clone(),2.6,2.8,()=>{[[0xffd84a,5.5],[0xff7a1e,4.6],[0xc02a10,3.8]].forEach(([c,R],i)=>at(i*.07,()=>shock(TPOS,c,R,.6)));flames(TPOS.clone().setY(.1),{n:30,r:1.6,size:[.8,1.5]});embers(TPOS.clone().setY(.3),{n:60,r:2});shake=.45;foes.forEach(f=>smack(f,42+rnd(0,12),true))})},
 gelo(){const hp=hero.o.position.clone(),foes=mob(),C=0x8fe4ff,c=TPOS.clone(),HOLD=2.2;relicCast(C);// pedrona de gelo cai sobre o grupo e prende todos; pedras menores caem em volta; depois tudo estilhaça
  const im=iceMat.clone();im.opacity=.68;im.flatShading=true;im.depthWrite=false;im.emissiveIntensity=.35;
  const rock=(q,r,t,big)=>{D({tex:'circle_03',p:q.clone().setY(.07),c:C,s0:r*2.6,s1:r*1.3,a0:.15,a1:.9,life:t});const g=iceRock(r),m=new THREE.Mesh(g,im);m.rotation.y=rnd(0,6);m.visible=false;S.add(m);extra.add(m);
   task(t-.35,.35,lt=>{m.visible=true;const k=Math.min(lt/.35,1);m.position.copy(q).setY(r*1.05+(1-k*k)*11)},()=>{m.position.copy(q).setY(r*1.05);shock(q,C,r*2.3,.45,.1);shake=Math.max(shake,big?.5:.15);flash(0xbfefff,big?12:5,q.clone().setY(1.5),.4,big?12:6);
    ringPts(q,r*1.05,Math.round(r*5),sp=>iceSpike(sp,rnd(.4,.9)*(big?1.5:1),.17,HOLD,.5));D({tex:'flake',p:q.clone().setY(.07),c:0xbfefff,s0:r,s1:r*4,a0:.9,a1:0,life:HOLD+.6,vr:.2});
    for(let k=0;k<(big?24:8);k++)P({tex:'flake',p:q.clone().setY(.4),v:V(rnd(-1,1),rnd(.2,1),rnd(-1,1)).multiplyScalar(big?6:3.5),c:k%2?0xffffff:0xbfefff,s0:.3,s1:.06,a0:1,a1:0,life:rnd(.5,.9),vr:5,drag:2},true);
    if(big){floatTxt('Gelo!',q.clone().add(V(0,6.4,0)),'#d6f6ff','#0a3050');foes.forEach(f=>{if(alive(f)){f.a.m.timeScale=0;smack(f,14+rnd(0,5),false);f.a.m.timeScale=0}})}});return{m,g,q,r,big}};
  const RK=[rock(c.clone(),2.7,.9,true)];[[3.5,1.3],[-3.3,2.3],[1.3,-3.7],[-2.7,-2.5],[3.7,-2.1]].forEach(([x,z],i)=>RK.push(rock(c.clone().add(V(x,0,z)),rnd(.6,.95),1.15+i*.13,false)));
  task(.3,3,()=>{for(let k=0;k<3;k++)P({tex:'flake',p:c.clone().add(V(rnd(-6,6),rnd(3,5.5),rnd(-6,6))),v:V(-2,-4,1),c:0xffffff,s0:rnd(.15,.3),s1:.1,a0:1,a1:0,life:1,vr:3},true)});
  task(.9+HOLD-.5,.5,lt=>{RK[0].m.position.x=c.x+Math.sin(lt*70)*.06});
  at(.9+HOLD,()=>{RK.forEach(o=>{S.remove(o.m);o.g.dispose();iceShards(o.q.clone().setY(o.r),o.big?30:6,o.big?9:5,o.r)});shock(c,C,6.5);shock(c,0xffffff,4.5,.45);shake=.45;flash(0xbfefff,14,c.clone().setY(2),.4,14);foes.forEach(f=>{if(alive(f)){f.a.m.timeScale=1;smack(f,40+rnd(0,12),true)}})})},
 amp(){const hp=hero.o.position.clone(),foes=mob(),G=0xffcf6e;relicCast(G);// para o tempo de todos, guarda os golpes e solta tudo de uma vez quando o tempo volta
  at(.3,()=>{clockGround(hp,4.6,2.7,1.4);astro(hp.clone().setY(1.2),2.2,2.7);foes.forEach(f=>{if(alive(f))f.a.m.timeScale=0});tmats.forEach(m=>m.color.set(0xffe0a0));
   task(0,2.5,lt=>{foes.forEach((f,i)=>{if(alive(f))f.a.o.position.y=Math.min(lt/.4,1)*.35+Math.sin(lt*2+i)*.05});if(Math.random()<.4)P({tex:'star_06',p:hp.clone().add(V(rnd(-.3,.3),3,rnd(-.3,.3))),v:V(rnd(-.4,.4),-2.4,rnd(-.4,.4)),c:G,s0:.14,s1:.04,life:1},true)});
   for(let n=0;n<3;n++)at(.5+n*.6,()=>foes.forEach(f=>{if(alive(f)){cut(f.p.clone().setY(1.3),rnd(-1,1),G,1.9);P({tex:'clock',p:f.p.clone().add(V((n-1)*.5,2.7,0)),c:G,s0:.42,s1:.42,a0:1,a1:1,life:2.5-.5-n*.6,rot:0},true)}}));
   at(2.5,()=>{tmats.forEach(m=>m.color.set(0xffffff));shock(hp,G,6.5);shake=.3;foes.forEach(f=>{if(!alive(f))return;f.a.m.timeScale=1;f.a.o.position.y=0;starPop(f.p.clone().setY(1.2),G,5,4,.4);for(let k=0;k<3;k++)at(k*.09,()=>smack(f,12+rnd(0,6),k===2))})})})},
 sem(){const hp=hero.o.position.clone();relicCast(0x9fe87a);// luz da lua desce no herói, cura um pouco e os cipós saem atrás de todos os inimigos
  const pil=new THREE.Mesh(new THREE.CylinderGeometry(.9,1.2,9,20,1,true),new THREE.MeshBasicMaterial({color:0xd8ffd0,transparent:true,opacity:.2,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,depthWrite:false}));pil.position.copy(hp).setY(4.5);S.add(pil);extra.add(pil);task(0,2.2,lt=>{pil.material.opacity=.22*Math.sin(lt/2.2*Math.PI)},()=>S.remove(pil));
  bloom3(hp,1.6,8);floatTxt('+30',hp.clone().add(V(0,2.4,0)));at(.3,()=>RUN.creep(.6))}};

// ---------- classes novas em teste: Ilusionista (clones), Monge (chi em combo), Licantropo (transformação) ----------
let FORM='man',CHI=0,FURY=60;const chiOrbs=[];
let WPN={};try{WPN=JSON.parse(localStorage.getItem('mq-wpn-v1')||'{}')}catch(e){}delete WPN.tide;
// armas de teste feitas à mão (não há espelho, cartas nem orbe no catálogo CC0)
function PROPW(w){const mk={
 __mirror(){const g=new THREE.Group();const gold=new THREE.MeshStandardMaterial({color:0xe8c26a,metalness:.85,roughness:.3});
  const hd=new THREE.Mesh(new THREE.CylinderGeometry(.025,.03,.26,10),gold);hd.position.y=.06;g.add(hd);
  const rim=new THREE.Mesh(new THREE.TorusGeometry(.15,.025,10,28),gold);rim.position.y=.34;g.add(rim);
  const gl=new THREE.Mesh(new THREE.CircleGeometry(.14,28),new THREE.MeshStandardMaterial({color:0xcfe8ff,metalness:.3,roughness:.1,emissive:0x5a7a9a,emissiveIntensity:.5,side:THREE.DoubleSide}));gl.position.y=.34;g.add(gl);
  for(const a of [0,2.1,4.2]){const gm=new THREE.Mesh(new THREE.OctahedronGeometry(.03),gold);gm.position.set(Math.sin(a)*.17,.34+Math.cos(a)*.17,0);g.add(gm)}return g},
 __cards(){const g=new THREE.Group();const face=new THREE.MeshStandardMaterial({color:0xf4efe2,roughness:.6});const back=new THREE.MeshStandardMaterial({color:0x5a2a8a,roughness:.4});
  for(let i=0;i<5;i++){const k=new THREE.Group();const a=(i-2)*.28;k.rotation.z=a;const c1=new THREE.Mesh(new THREE.BoxGeometry(.13,.19,.004),face);c1.position.y=.14;k.add(c1);const c2=new THREE.Mesh(new THREE.BoxGeometry(.11,.17,.004),back);c2.position.set(0,.14,-.003);k.add(c2);k.position.z=i*.008;g.add(k)}g.position.y=.02;g.scale.setScalar(1.7);return g},
 __orb(){const g=new THREE.Group();const met=new THREE.MeshStandardMaterial({color:0x8a8fa8,metalness:.8,roughness:.35});
  for(let i=0;i<3;i++){const cl=new THREE.Mesh(new THREE.ConeGeometry(.02,.16,6),met);const a=i/3*6.283;cl.position.set(Math.cos(a)*.08,.12,Math.sin(a)*.08);cl.rotation.set(Math.sin(a)*.5,0,-Math.cos(a)*.5);g.add(cl)}
  const orb=new THREE.Mesh(new THREE.SphereGeometry(.12,20,14),new THREE.MeshStandardMaterial({color:0xbfe6ff,transparent:true,opacity:.55,metalness:.2,roughness:.05}));orb.position.y=.24;g.add(orb);
  const core=new THREE.Mesh(new THREE.SphereGeometry(.05,12,10),new THREE.MeshStandardMaterial({color:0xffffff,emissive:0xffffff,emissiveIntensity:.6}));core.position.y=.24;g.add(core);g.scale.setScalar(1.7);return g}}[w];
 return mk?{scene:{clone:mk}}:null}
function wOf(c){const w=c.wpns&&WPN[c.k]!=null&&c.wpns[WPN[c.k]];return w?{r:w[1],l:w[2],tm:w[1][0]}:c}
function wpnUI(){if(!cls.wpns)return '';const cur=WPN[cls.k]??0;return `<p style="margin:4px 0 2px;color:#f2b84b;font-weight:600">Arma (teste)</p><div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:6px">`+cls.wpns.map(([n],i)=>`<button class="b" data-wpn="${i}" aria-pressed="${i===cur}" style="min-height:36px;font-size:13px">${esc(n)}</button>`).join('')+'</div>'}
let MODEL={};try{MODEL=JSON.parse(localStorage.getItem('mq-model-v1')||'{}')}catch(e){}delete MODEL.tide;delete MODEL.witch;
function heroF(c){return c.ff&&FORM==='wolf'?'__heroForm':'__hero'}
function altsUI(){if(!cls.alts)return '';const cur=heroF(cls);return `<p style="margin:4px 0 2px;color:#f2b84b;font-weight:600">Modelo (teste)</p><div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:6px">`+cls.alts.map(([n,f])=>`<button class="b" data-alt="${esc(f)}" aria-pressed="${f===cur}" style="min-height:36px;font-size:13px">${esc(n)}</button>`).join('')+'</div>'}
const meterEl={hidden:true};
function meter(){return;const k=cls.k;meterEl.hidden=!['illu','monk','lyc'].includes(k);
 if(k==='monk')meterEl.innerHTML=`<b>Chi</b> ${[0,1,2,3,4].map(i=>`<i class="${i<CHI?'on':''}"></i>`).join('')}<small>cada golpe junta 1 · a Palma gasta tudo</small>`;
 else if(k==='lyc')meterEl.innerHTML=`<b>${FORM==='wolf'?'Forma de lobo':'Forma humana'}</b><span class="fb"><span style="width:${FURY}%"></span></span><small>Fúria ${FURY}% · ${FORM==='wolf'?'cada golpe de lobo gasta 10 (até 10 golpes); zerou, volta a humano':'golpes humanos enchem a fúria'}</small>`;
 else if(k==='illu')meterEl.innerHTML=`<b>Clones</b><small>cópias de vidro que repetem o seu golpe e estouram em cacos</small>`}
// ---- clones de vidro ----
function ghostMat(c,op=.5){return new THREE.MeshStandardMaterial({color:new THREE.Color(c).lerp(new THREE.Color(0xffffff),.45),emissive:c,emissiveIntensity:.28,transparent:true,opacity:op,depthWrite:false,roughness:.15,metalness:.55})}
function ghostify(o,c,op){o.traverse(m=>{if(m.isMesh){m.material=ghostMat(c,op);m.castShadow=false;m.receiveShadow=false}});return o}
function mirrorClone(p,ry,c=col(),op=.55){const a=actor(GL[heroF(cls)],p.x,p.z);a.o.rotation.y=ry;ghostify(a.o,c,op);
 for(const [side,list] of [['r',wOf(cls).r],['l',wOf(cls).l]])for(const w of list||[]){const h=bone(a.o,new RegExp('handslot.?'+side,'i'));const g=GL[w+'.gltf'];if(h&&g)h.add(ghostify(g.scene.clone(),c,op))}
 minis.add(a);play(a,'Idle_A');return a}
function fadeClone(a,T=.25){const ms=[];a.o.traverse(m=>{if(m.isMesh)ms.push([m.material,m.material.opacity])});task(0,T,lt=>ms.forEach(([m,o])=>m.opacity=o*(1-lt/T)),()=>{S.remove(a.o);minis.delete(a)})}
function afterimage(c,life=.45,op=.42){const o=SU.clone(hero.o);o.children.slice().forEach(ch=>{if(ch.isLight||(ch.isMesh&&ch.geometry?.type==='PlaneGeometry'))o.remove(ch)});ghostify(o,c,op);S.add(o);extra.add(o);const ms=[];o.traverse(m=>{if(m.isMesh)ms.push(m.material)});task(0,life,lt=>ms.forEach(m=>m.opacity=op*(1-lt/life)),()=>S.remove(o));return o}
const shardG=(()=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([0,.2,0,-.1,-.11,0,.12,-.08,0],3));g.computeVertexNormals();return g})();
function shards(p,n,c,spd=4,toward=null,quiet=false){for(let i=0;i<n;i++){const m=new THREE.Mesh(shardG,new THREE.MeshStandardMaterial({color:0xe6eeff,emissive:c,emissiveIntensity:quiet?.25:.8,metalness:1,roughness:.06,side:THREE.DoubleSide,transparent:true,opacity:quiet?.7:1}));if(quiet&&Math.random()<.35){const tw=new THREE.Sprite(new THREE.SpriteMaterial({map:TX.star_06,color:0xffffff,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false}));tw.scale.setScalar(.22);m.add(tw)}m.scale.setScalar(rnd(.6,1.7));m.position.copy(p).add(V(rnd(-.3,.3),rnd(-.6,.6),rnd(-.3,.3)));
  const v=toward?toward.clone().sub(m.position).normalize().multiplyScalar(rnd(spd*.8,spd*1.2)).add(V(rnd(-.8,.8),rnd(-.3,.6),rnd(-.8,.8))):V(rnd(-1,1),rnd(.2,1.4),rnd(-1,1)).normalize().multiplyScalar(rnd(spd*.4,spd));const w=V(rnd(-14,14),rnd(-14,14),rnd(-14,14));S.add(m);extra.add(m);const L=rnd(.7,1.1);
  task(0,L,(lt,dt)=>{v.y-=(toward?3:12)*dt;m.position.addScaledVector(v,dt);if(m.position.y<.05){m.position.y=.05;v.multiplyScalar(.35);v.y=Math.abs(v.y)*.3}m.rotation.x+=w.x*dt;m.rotation.y+=w.y*dt;if(lt>L-.25)m.material.opacity=(L-lt)/.25},()=>S.remove(m))}
 if(quiet)return;for(let i=0;i<12;i++)P({tex:'star_06',p:p.clone().add(V(rnd(-.4,.4),rnd(-.5,.5),rnd(-.4,.4))),c:i%2?0xffffff:c,s0:.4,s1:0,life:.45});flash(c,7,p,.3,5)}
function shatter(a,c=col(),toward=null,n=18){if(!minis.has(a))return;const p=a.o.position.clone().setY(1);fadeClone(a,.08);shards(p,n,c,toward?7:4,toward)}
function shimmer(p,c=col()){const g=p.clone().setY(.07);D({tex:'circle_05',p:g,c,s0:.3,s1:2.2,a0:.9,a1:0,life:.45});const bm=new THREE.Mesh(new THREE.PlaneGeometry(1.3,2.6),new THREE.MeshBasicMaterial({color:c,map:TX.fadeV,transparent:true,opacity:.6,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide}));bm.position.copy(p).setY(1.3);bm.quaternion.copy(cam.quaternion);S.add(bm);extra.add(bm);task(0,.4,lt=>{bm.scale.x=1-lt/.4;bm.material.opacity=.6*(1-lt/.4)},()=>S.remove(bm));for(let i=0;i<8;i++)P({tex:'star_06',p:p.clone().add(V(rnd(-.4,.4),rnd(.3,2),rnd(-.4,.4))),c:i%2?0xffffff:c,s0:.35,s1:0,life:.5})}
const handOf=(a,side='r')=>{const h=bone(a.o,new RegExp('handslot.?'+side,'i'));const p=V();(h||a.o).getWorldPosition(p);if(!h)p.y+=1.2;return p};
function mirrorPane(p,face){const g=new THREE.Group();const gl=new THREE.Mesh(new THREE.PlaneGeometry(1.15,2.1),new THREE.MeshStandardMaterial({color:0xcfdcff,emissive:col(),emissiveIntensity:.12,metalness:1,roughness:.04,transparent:true,opacity:.85,side:THREE.DoubleSide}));gl.position.y=1.15;g.add(gl);
 const fm=new THREE.MeshStandardMaterial({color:0xd8a845,metalness:.8,roughness:.3,emissive:0x5a3a08,emissiveIntensity:.6});for(const [w,h,x,y] of [[1.35,.1,0,.08],[1.35,.1,0,2.22],[.1,2.24,-.62,1.15],[.1,2.24,.62,1.15]]){const b=new THREE.Mesh(new THREE.BoxGeometry(w,h,.1),fm);b.position.set(x,y,0);g.add(b)}
 const orn=new THREE.Mesh(new THREE.OctahedronGeometry(.13),new THREE.MeshStandardMaterial({color:col(),emissive:col(),emissiveIntensity:1.4}));orn.position.y=2.42;g.add(orn);
 g.position.copy(p).setY(0);g.lookAt(face.x,0,face.z);g.scale.set(1,.01,1);S.add(g);extra.add(g);task(0,.35,lt=>g.scale.y=Math.max(.01,lt/.35));return {g,gl}}
// ---- chi do Monge ----
function addChi(n=1){return;const before=CHI;CHI=Math.max(0,Math.min(5,CHI+n));if(CHI>before)for(let i=before;i<CHI;i++){const m=new THREE.Mesh(new THREE.IcosahedronGeometry(.1,1),new THREE.MeshBasicMaterial({color:col()}));const hl=new THREE.Sprite(new THREE.SpriteMaterial({map:TX.light_02,color:col(),transparent:true,blending:THREE.AdditiveBlending,depthWrite:false}));hl.scale.setScalar(.6);m.add(hl);S.add(m);chiOrbs.push(m);m.userData.born=now;P({tex:'star_06',p:hero.o.position.clone().add(V(0,1.2,0)),c:col(),s0:.6,s1:0,life:.4})}
 meter()}
function spendChi(to){const n=api.chi();if(n>0)for(let i=0;i<n;i++)at(i*.04,()=>burst(to(),5,col(),'star_06',2,.3,.3,.05,0));return n;chiOrbs.splice(0).forEach((m,i)=>{const from=m.position.clone();task(0,.22,lt=>m.position.lerpVectors(from,to(),lt/.22),()=>{S.remove(m);burst(to(),5,col(),'star_06',2,.3,.3,.05,0)})});CHI=0;meter();return n}
function clearChi(){chiOrbs.splice(0).forEach(m=>S.remove(m));CHI=0}
ENG.tick=dt=>{chiOrbs.forEach((m,i)=>{if(!hero)return;const a=now*2.4+i/Math.max(1,chiOrbs.length)*6.283;const k=Math.min(1,(now-m.userData.born)*4);m.position.set(hero.o.position.x+Math.cos(a)*.75*k,1.15+Math.sin(now*3+i)*.12,hero.o.position.z+Math.sin(a)*.75*k);m.material.color.set(col());m.children[0].material.color.set(col())})};
const palmTex=cvTex(128,(x,n)=>{x.fillStyle='#fff';x.translate(n/2,n*.62);x.beginPath();x.ellipse(0,0,n*.2,n*.24,0,0,6.283);x.fill();[[-.2,-.2,-.42],[-.08,-.3,-.14],[.05,-.31,.06],[.17,-.26,.26]].forEach(([dx,dy,r])=>{x.save();x.translate(dx*n,dy*n);x.rotate(r);x.beginPath();x.ellipse(0,-n*.1,n*.055,n*.16,0,0,6.283);x.fill();x.restore()});x.save();x.translate(n*.2,n*.02);x.rotate(.9);x.beginPath();x.ellipse(0,-n*.06,n*.055,n*.13,0,0,6.283);x.fill();x.restore()});
function fistHit(strong,amt){const c=chest();const dir=c.clone().sub(hero.o.position.clone().setY(1)).normalize();const r=new THREE.Mesh(new THREE.TorusGeometry(.35,.05,6,32),new THREE.MeshBasicMaterial({color:col(),transparent:true,blending:sch.k==='so'?THREE.NormalBlending:THREE.AdditiveBlending,depthWrite:false}));r.position.copy(c).addScaledVector(dir,-.3);r.quaternion.setFromUnitVectors(V(0,0,1),dir);S.add(r);extra.add(r);task(0,.3,lt=>{r.scale.setScalar(1+lt*6);r.material.opacity=1-lt/.3},()=>S.remove(r));
 hit(strong);dmg(amt,5);addChi(1)}
// ---- licantropo ----
const clawTex=cvTex(128,(x,n)=>{x.strokeStyle='#fff';x.lineCap='round';for(let i=0;i<3;i++){const o=(i-1)*n*.18;x.lineWidth=n*.07-Math.abs(i-1)*n*.015;x.beginPath();x.moveTo(n*.2+o,n*.12);x.quadraticCurveTo(n*.48+o,n*.5,n*.42+o,n*.9);x.stroke()}});
function claw(p,ang,c,s=1.5){const m=new THREE.Mesh(new THREE.PlaneGeometry(s,s),new THREE.MeshBasicMaterial({map:clawTex,color:c,transparent:true,blending:sch.k==='so'?THREE.NormalBlending:THREE.AdditiveBlending,depthWrite:false,depthTest:false,side:THREE.DoubleSide}));m.position.copy(p);m.quaternion.copy(cam.quaternion);m.rotateZ(ang);S.add(m);extra.add(m);task(0,.45,lt=>{const k=lt/.45;m.scale.set(1,Math.min(1,k*6),1);m.material.opacity=1-k*k},()=>S.remove(m))}
function setForm(f,fx=true){if(FORM===f)return;FORM=f;const p=hero.o.position.clone();
 if(fx){const g=p.clone().setY(.07);for(let i=0;i<14;i++)P({tex:'smoke_04',p:p.clone().add(V(rnd(-.6,.6),rnd(.2,1.8),rnd(-.6,.6))),v:V(rnd(-1,1),rnd(.3,1.2),rnd(-1,1)),c:f==='wolf'?0x2a2238:0x8a8aa0,norm:true,s0:.8,s1:2,a0:.75,a1:0,life:.9});D({tex:'circle_05',p:g,c:col(),s0:.6,s1:3.6,a0:.9,a1:0,life:.5});flash(f==='wolf'?0xdfe6ff:col(),9,p.clone().setY(1.2),.4,6)}
 meter();if(typeof moves==='function'&&cls.k==='lyc')moves()}
function useFury(n){return;FURY=Math.max(0,Math.min(100,FURY+n));meter()}
function moon(p,T){const g=new THREE.Group();g.position.copy(p).setY(3.4);const m=new THREE.Mesh(new THREE.SphereGeometry(.55,24,16),new THREE.MeshStandardMaterial({color:0xf2f4ff,emissive:0xdfe6ff,emissiveIntensity:1.3,roughness:.9}));g.add(m);
 const hl=new THREE.Sprite(new THREE.SpriteMaterial({map:TX.light_02,color:col(),transparent:true,blending:THREE.AdditiveBlending,depthWrite:false}));hl.scale.setScalar(3.2);g.add(hl);S.add(g);extra.add(g);g.scale.setScalar(.01);
 task(0,T,lt=>{const k=Math.min(1,lt/.3)*(lt>T-.3?Math.max(0,(T-lt)/.3):1);g.scale.setScalar(Math.max(.01,k));g.position.y=3+lt*.4},()=>S.remove(g))}
function wolfFirst(){if(FORM!=='wolf'){setForm('wolf');moon(hero.o.position,1)}}
function manFirst(){if(FORM!=='man')setForm('man')}
function afterWolf(T){useFury(-10);if(FURY<=0)at(T+.2,()=>{floatTxt('Fúria acabou',hero.o.position.clone().add(V(0,3.2,0)),'#ffffff','#1a1030');howlBlast('man',CLIPS.Ranged_Magic_Raise?.duration||1.5)})}
// Licantropo: transformar e voltar ao normal = uivo com dano em área grande
function howlBlast(go,d){const hp=hero.o.position.clone(),toW=go==='wolf';d=d||1.5;const foes=mob();play(hero,'Ranged_Magic_Raise',{once:true,fade:.1});
 moon(hp,d+1.2);
 task(0,d*.45,()=>{if(Math.random()<.8){const a=rnd(0,6.28),r=rnd(.6,1.2);P({tex:'smoke_04',p:hp.clone().add(V(Math.cos(a)*r,rnd(.1,.6),Math.sin(a)*r)),v:V(-Math.sin(a)*1.8,rnd(.8,1.6),Math.cos(a)*1.8),c:toW?0x1e1828:0x6a6a80,norm:true,s0:.6,s1:1.8,a0:.7,a1:0,life:.9})}});
 D({tex:'twirl_02',p:hp.clone().setY(.07),c:col(),s0:.6,s1:4,a0:.8,a1:0,life:d*.5,vr:-3});
 at(d*.4,()=>{setForm(go);play(hero,'Ranged_Magic_Raise',{once:true,fade:.05,done:()=>play(hero,'Idle_A')});const a=act(hero,'Ranged_Magic_Raise');if(a)a.time=(CLIPS.Ranged_Magic_Raise?.duration||1.5)*.45;
  HS=.14;shake=Math.max(shake,.5);floatTxt(toW?'AUUUUU!':'Auuu...',hp.clone().add(V(0,3.3,0)),'#ffffff','#1a1030');flash(toW?0xdfe6ff:col(),14,hp.clone().setY(1.6),.6,14);
  const C=phys()?0xdfe6ff:col(),C2=phys()?0xffffff:col2(),R=6.5;
  // ondas do uivo: anéis que saem da cabeça e varrem a sala
  for(let i=0;i<6;i++)at(i*.09,()=>{const r=new THREE.Mesh(new THREE.TorusGeometry(1,.06,6,64),new THREE.MeshBasicMaterial({color:i%2?C2:C,transparent:true,blending:sch.k==='so'?THREE.NormalBlending:THREE.AdditiveBlending,depthWrite:false}));r.rotation.x=-Math.PI/2+rnd(-.12,.12);r.position.copy(hp).setY(2-(i%3)*.5);S.add(r);extra.add(r);task(0,.9,lt=>{const k=lt/.9,e=1-Math.pow(1-k,2);r.scale.set(.5+e*R,.5+e*R,1);r.material.opacity=.9*(1-k)},()=>S.remove(r))});
  pulseWave(hp,R+1,3,.9);shock(hp,C,R,.7,.25);shock(hp,0xdfe6ff,R*.6,.55,1.2);D({tex:'circle_03',p:hp.clone().setY(.07),c:C,s0:.6,s1:R*2.2,a0:.9,a1:0,life:1});crack(hp,C);dust(hp,22,2.2);
  ringPts(hp,2.6,10,(q,i)=>at(.08+i*.02,()=>elemPoint(q)));ringPts(hp,4.6,14,(q,i)=>at(.18+i*.02,()=>elemPoint(q)));
  // inimigos ao redor: dano, empurrão e voltam
  at(.15,()=>foes.forEach(f=>{if(!alive(f))return;const from=f.a.o.position.clone(),away=from.clone().sub(hp).setY(0).normalize(),to=from.clone().addScaledVector(away,1.7);
   play(f.a,'Hit_B',{once:true,done:()=>play(f.a,'Idle_A')});floatTxt('-'+Math.round(rnd(26,34)),from.clone().add(V(0,2.3,0)),'#ffd27a','#3a1a00');elemTap(from.clone().setY(1),away,true);
   task(0,.25,lt=>{const k=Math.min(1,lt/.25);f.a.o.position.lerpVectors(from,to,k);f.a.o.position.y=Math.sin(k*Math.PI)*.6},()=>{f.a.o.position.copy(to);f.a.o.position.y=0;at(1,()=>task(0,.4,lt=>f.a.o.position.lerpVectors(to,from,Math.min(1,lt/.4)),()=>f.a.o.position.copy(from)))})}))})}

Object.assign(RUN,{
 // Ilusionista
 mirror(d){const hp=hero.o.position.clone(),dir=TPOS.clone().sub(hp).setY(0).normalize(),sd=V(-dir.z,0,dir.x),ry=hero.o.rotation.y;const cl=[];
  [-1,1].forEach(s=>{const a=mirrorClone(hp,ry);cl.push(a);play(a,'Ranged_Magic_Shoot',{once:true});task(0,.22,lt=>a.o.position.copy(hp).addScaledVector(sd,s*1.4*lt/.22).addScaledVector(dir,-.4*lt/.22));at(.05,()=>shimmer(hp.clone().addScaledVector(sd,s*1.4)))});
  at(d*.45,()=>{fly({from:handP(),to:chest(),dur:.45,size:1,done:()=>{hit(true);dmg(16,4)}});cl.forEach((a,i)=>fly({from:handOf(a),to:chest().add(V(0,(i?.25:-.2),0)),dur:.5,size:.8,done:()=>{burst(chest(),10,col(),tex(),3);dmg(10,4)}}))});
  at(d+.4,()=>cl.forEach(a=>shatter(a)))},
 swap(d){const hp=hero.o.position.clone(),dir=TPOS.clone().sub(hp).setY(0).normalize(),sd=V(-dir.z,0,dir.x),spotC=TPOS.clone().addScaledVector(sd,1.5).addScaledVector(dir,-.4);
  let a=null;at(.1,()=>{shimmer(spotC);a=mirrorClone(spotC,Math.atan2(TPOS.x-spotC.x,TPOS.z-spotC.z));play(a,'Melee_Block',{once:true})});
  at(d*.62,()=>{if(!a)return;shimmer(hp);shimmer(spotC);hero.o.position.copy(spotC);faceT();a.o.position.copy(hp);a.o.rotation.y=Math.atan2(TPOS.x-hp.x,TPOS.z-hp.z);flash(col(),12,spotC.clone().setY(1),.4);floatTxt('Troca!',spotC.clone().add(V(0,2.5,0)),'#ffffff','#1a1030')});
  at(d*.62+.35,()=>{if(!a)return;shatter(a,col(),chest(),22);at(.16,()=>{hit(true);dmg(28,8)})});
  at(d*.62+.5,()=>play(hero,'Melee_1H_Attack_Stab',{once:true,done:()=>play(hero,'Idle_A')}));at(d*.62+.75,()=>{hit(false);dmg(12,4)})},
 decoy(d){const hp=hero.o.position.clone(),dir=TPOS.clone().sub(hp).setY(0).normalize(),end=TPOS.clone().addScaledVector(dir,-1.3);let a=null;
  at(d*.35,()=>{shimmer(hp.clone().addScaledVector(dir,.8));a=mirrorClone(hp.clone().addScaledVector(dir,.8),hero.o.rotation.y);play(a,'Dodge_Forward');const from=a.o.position.clone();task(0,.55,lt=>{if(minis.has(a)){a.o.position.lerpVectors(from,end,Math.min(1,lt/.55));if(Math.random()<.5)P({tex:'star_06',p:a.o.position.clone().add(V(0,rnd(.3,1.6),0)),c:col(),s0:.3,s1:0,life:.4})}},()=>{if(minis.has(a))play(a,'Melee_Block',{once:true})})});
  at(d*.35+.6,()=>{target.ry=target.o.rotation.y;play(target,'Melee_1H_Attack_Chop',{once:true,done:()=>play(target,'Idle_A')});floatTxt('Isca!',TPOS.clone().add(V(0,2.6,0)),'#ffffff','#1a1030')});
  at(d*.35+1.05,()=>{if(!a)return;shatter(a,col(),chest(),24);at(.15,()=>{hit(true);dmg(24,6);floatTxt('Confuso!',TPOS.clone().add(V(0,3,0)),'#ffd27a','#3a1a00');
   const st=[0,1,2,3].map(i=>P({tex:'star_06',p:V(),c:i%2?0xffffff:col(),s0:.45,s1:.45,a0:1,a1:1,life:2.2},true));task(0,2.2,lt=>st.forEach((s,i)=>{const an=lt*5+i*1.57;s.position.set(TPOS.x+Math.cos(an)*.5,2.3+Math.sin(lt*7+i)*.06,TPOS.z+Math.sin(an)*.5)}));target.m.timeScale=.5;at(2.2,()=>target.m.timeScale=1)})})},
 mirrorRing(d){const t0=d*.3,ps=[0,1,2,3].map(i=>{const an=i/4*6.283+.4;return V(Math.cos(an),0,Math.sin(an))});const panes=[],cl=[];
  at(t0,()=>{D({tex:'circle_03',p:TPOS.clone().setY(.07),c:col(),s0:1,s1:5,a0:.9,a1:.3,life:2.4,vr:.6});ps.forEach((u,i)=>at(i*.08,()=>{const pp=TPOS.clone().addScaledVector(u,2.4);panes.push(mirrorPane(pp,TPOS));shimmer(pp)}))});
  at(t0+.55,()=>ps.forEach(u=>{const q=TPOS.clone().addScaledVector(u,1.95);const a=mirrorClone(q,Math.atan2(TPOS.x-q.x,TPOS.z-q.z),col(),.0);cl.push(a);const ms=[];a.o.traverse(m=>{if(m.isMesh)ms.push(m.material)});task(0,.35,lt=>ms.forEach(m=>m.opacity=.55*lt/.35))}));
  at(t0+1,()=>cl.forEach(a=>play(a,'Ranged_Magic_Shoot',{once:true})));
  at(t0+1.4,()=>{cl.forEach((a,i)=>fly({from:handOf(a),to:chest(),dur:.35,size:.8,done:()=>{if(i===0){hit(true);dmg(40,10)}else burst(chest(),8,col(),tex(),3)}}))});
  at(t0+2.1,()=>{cl.forEach(a=>shatter(a,col(),chest(),12));panes.forEach(({g})=>{const p=g.position.clone().setY(1.1);S.remove(g);shards(p,16,col(),7,chest())});at(.2,()=>{hit(true);dmg(30,10);shake=Math.max(shake,.3)})})},
 // Monge
 combo(d){const p=CLIPS.Melee_Unarmed_Attack_Punch_A?.duration||.6,k=CLIPS.Melee_Unarmed_Attack_Kick?.duration||.8;at(p*.45,()=>fistHit(false,9));at(p+p*.45,()=>fistHit(false,9));at(2*p+k*.45,()=>{fistHit(true,15);shake=Math.max(shake,.15)})},
 kickup(d){at(d*.45,()=>{fistHit(true,14);play(target,'Hit_B',{once:true});const y0=0;task(0,1,lt=>{const k=lt/1;target.o.position.y=y0+Math.sin(k*Math.PI)*2.2;target.o.rotation.x=0},()=>{target.o.position.y=0;D({tex:'circle_03',p:TPOS.clone().setY(.07),c:0xbfb39a,s0:.4,s1:2.4,a0:.8,a1:0,life:.45});for(let i=0;i<8;i++)P({tex:'smoke_04',p:TPOS.clone().add(V(rnd(-.5,.5),.2,rnd(-.5,.5))),v:V(rnd(-1.5,1.5),rnd(.3,1),rnd(-1.5,1.5)),c:0x9a8e7a,norm:true,s0:.5,s1:1.3,a0:.6,a1:0,life:.7});shake=Math.max(shake,.15);play(target,'Idle_A')});
   for(let i=0;i<10;i++)P({tex:tex(),p:TPOS.clone().add(V(rnd(-.4,.4),.2,rnd(-.4,.4))),v:V(0,rnd(4,7),0),c:col(),s0:.4,s1:0,life:.5})})},
 windstep(d){const from=hero.o.position.clone(),to=spot(-1.9);at(.08,()=>{task(0,.24,lt=>{hero.o.position.lerpVectors(from,to,Math.min(1,lt/.24));if(Math.random()<.6)afterimage(col())},()=>{hero.o.position.copy(to);faceT()})});
  at(.2,()=>{const c=chest();cut(c,.25,col(),3);at(.06,()=>cut(c,-.35,col2(),2.6));fistHit(true,18)})},
 palm(d){const T=d*.45;const n=CHI;const H=()=>handP('r');spendChi(H);
  at(T,()=>{const from=H(),to=chest(),dir=to.clone().sub(from).normalize();if(!n){floatTxt('Sem chi',from.clone().add(V(0,1,0)),'#ffffff','#1a1030');burst(from,8,col(),tex(),2);hit(false);dmg(8,3);return}
   const s1=.8+n*.28;const m=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({map:palmTex,color:col(),transparent:true,blending:sch.k==='so'?THREE.NormalBlending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide}));m.position.copy(from);m.lookAt(to);S.add(m);extra.add(m);
   const len=from.distanceTo(to),dur=.22+len*.02;task(0,dur,lt=>{const k=lt/dur;m.position.lerpVectors(from,to,k);m.scale.setScalar(.4+(s1-.4)*k);if(Math.random()<.8)P({tex:tex(),p:m.position.clone().add(V(rnd(-.2,.2),rnd(-.2,.2),rnd(-.2,.2))),c:Math.random()<.5?col():col2(),s0:.4,s1:0,life:.3})},
    ()=>{task(0,.3,lt=>{m.scale.setScalar(s1*(1+lt*2));m.material.opacity=1-lt/.3},()=>S.remove(m));for(let i=0;i<=n;i++)at(i*.06,()=>shock(TPOS,i%2?col2():col(),1.5+i*.8,.5,.4+i*.15));hit(true);dmg(20+25*n,6);floatTxt(n+' chi',TPOS.clone().add(V(0,3.2,0)),'#ffffff','#1a1030');shake=Math.max(shake,.12+n*.06);
     const back=TPOS.clone().addScaledVector(dir.setY(0).normalize(),.4+n*.3);task(0,.18,lt=>target.o.position.lerpVectors(TPOS,back,lt/.18));at(.9,()=>task(0,.3,lt=>target.o.position.lerpVectors(back,TPOS,lt/.3),()=>target.o.position.copy(TPOS)))})})},
 meditate(d){RUN.heal(d);at(d*.6,()=>addChi(1))},
 // Licantropo
 wslash(d){manFirst();RUN.slash(d);at(d*.42,()=>{useFury(34);dmg(14,5)})},
 wthrow(d){manFirst();const axe=()=>bone(hero.o,/handslot.?r/i);at(d*.45,()=>{if(axe())axe().visible=false;fly({from:handP(),to:chest(),dur:.4,arc:.4,mesh:GL['ww_axe.gltf'],spin:22,size:.9,done:()=>{hit(true);useFury(34);dmg(18,6);const b=chest();fly({from:b,to:handP(),dur:.4,arc:.4,mesh:GL['ww_axe.gltf'],spin:22,size:.9,done:()=>{if(axe())axe().visible=true}})}})})},
 shift(d){howlBlast(FORM==='man'?'wolf':'man',d)},
 claws(d){wolfFirst();[.35,.58].forEach((f,i)=>at(d*f,()=>{claw(chest().add(V(0,.1,0)),i?.6:-.6,i?col2():col(),1.7);hit(i===1);dmg(16,6);if(i)shake=Math.max(shake,.15)}));afterWolf(d)},
 howl(d){wolfFirst();const hp=hero.o.position.clone(),head=()=>hero.o.position.clone().add(V(0,1.9,0));const dir=TPOS.clone().sub(hp).setY(0).normalize();
  for(let i=0;i<6;i++)at(d*.3+i*.1,()=>{const AL=Math.PI*.7,g0=new THREE.TorusGeometry(1,.045,6,40,AL);g0.rotateZ(-AL/2);g0.rotateX(-Math.PI/2);const r=new THREE.Mesh(g0,new THREE.MeshBasicMaterial({color:i%2?col2():col(),transparent:true,blending:sch.k==='so'?THREE.NormalBlending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide}));const p0=head();p0.y=1.9-(i%3)*.45;r.position.copy(p0);r.rotation.y=Math.atan2(-dir.z,dir.x);S.add(r);extra.add(r);task(0,.8,lt=>{const k=lt/.8;r.scale.set(.4+k*5,1,.4+k*5);r.material.opacity=1-k},()=>S.remove(r))});
  D({tex:'circle_03',p:hp.clone().setY(.07),c:col(),s0:.6,s1:7,a0:.8,a1:0,life:.9});
  const foes=mob();at(d*.3+.45,()=>{floatTxt('Medo!',TPOS.clone().add(V(0,2.8,0)),'#ffd27a','#3a1a00');foes.forEach(f=>{if(!alive(f))return;const from=f.p.clone(),away=f.p.clone().sub(hp).setY(0).normalize(),to=from.clone().addScaledVector(away,1.6);f.a.ry=f.a.o.rotation.y;if(!f.own)target.ry=target.o.rotation.y;f.a.o.rotation.y=Math.atan2(away.x,away.z);play(f.a,'Hit_B',{once:true,done:()=>play(f.a,'Idle_A')});
    task(0,.5,lt=>f.a.o.position.lerpVectors(from,to,lt/.5));for(let j=0;j<3;j++)P({tex:'smoke_04',p:from.clone().setY(.2),v:V(rnd(-1,1),rnd(.3,.8),rnd(-1,1)),c:0x8a7a6a,norm:true,s0:.4,s1:1,a0:.5,a1:0,life:.6});
    at(1.8,()=>{if(!alive(f))return;task(0,.4,lt=>f.a.o.position.lerpVectors(to,from,lt/.4),()=>{f.a.o.position.copy(from);if(!f.own){target.o.rotation.y=target.ry;target.ry=null}else f.a.o.rotation.y=f.a.ry})})});dmg(10,4)});afterWolf(d)},
 pounce(d){wolfFirst();const from=hero.o.position.clone(),to=spot(1.1);task(d*.15,d*.4,lt=>{const k=Math.min(1,lt/(d*.4));hero.o.position.lerpVectors(from,to,k);hero.o.position.y=Math.sin(k*Math.PI)*1.8;if(Math.random()<.4)afterimage(col(),.3,.3)},()=>{hero.o.position.copy(to);hero.o.position.y=0});
  at(d*.56,()=>{const g=TPOS.clone().setY(.07);D({tex:'circle_03',p:g,c:col(),s0:.5,s1:3.6,a0:1,a1:0,life:.6});claw(chest(),-.2,col(),2.2);at(.08,()=>claw(chest(),.5,col2(),1.9));burst(TPOS.clone().setY(.3),18,0x9a8e7a,'smoke_04',3,.7,.5,.15,1);shake=Math.max(shake,.35);hit(true);dmg(42,10)});afterWolf(d)}});


// ---- Bruxa em teste: Ladina com o chapéu da Bruxa + voo na vassoura ----
let EYE={x:.16,y:.32,z:.45,s:1,g:.2};let VEP=[.17,.34,.43];const eyeC=()=>cls&&cls.k==='illu'?0xffffff:cls&&cls.k==='vamp'?PAL[sch.k][0]:col();const EYES=[];
// Pintura no rosto: copia os triângulos da frente da cabeça (no espaço do osso head),
// afasta um fio na direção da normal e desenha a pintura por shader (segue a superfície do modelo).
function facePaint(root, kind, ep) {
  let head = null, hb = null;
  root.traverse(o => { if (!hb && /^head$/i.test(o.name)) hb = o; if (!head && o.isSkinnedMesh && /_Head$/.test(o.name)) head = o; });
  if (!head || !hb) return null;
  const sk = head.skeleton, bi = sk.bones.indexOf(sk.bones.find(b => b.name === hb.name));
  const M = new THREE.Matrix4().multiplyMatrices(sk.boneInverses[bi], head.bindMatrix);
  const N = new THREE.Matrix3().getNormalMatrix(M);
  const g = head.geometry, P = g.attributes.position, NO = g.attributes.normal, I = g.index;
  const n = I ? I.count : P.count, pos = [], nor = [];
  const v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], w = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (let t = 0; t < n; t += 3) {
    let ok = true;
    for (let k = 0; k < 3; k++) {
      const i = I ? I.getX(t + k) : t + k;
      v[k].fromBufferAttribute(P, i).applyMatrix4(M); w[k].fromBufferAttribute(NO, i).applyMatrix3(N).normalize();
      if (v[k].z < ep[2] - 0.2 || Math.abs(v[k].x) > 0.4 || v[k].y < ep[1] - 0.3 || v[k].y > ep[1] + 0.2 || w[k].z < 0.2) ok = false;
    }
    if (!ok) continue;
    for (let k = 0; k < 3; k++) { const q = v[k].clone().addScaledVector(w[k], 0.004); pos.push(q.x, q.y, q.z); nor.push(w[k].x, w[k].y, w[k].z); }
  }
  if (!pos.length) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const FS = {
    // sombra escura em volta do olho, com um puxado para fora e para cima
    bruxa: 'vec2 d=vec2(abs(p.x)-E.x,p.y-E.y-.03);float e=length(d/vec2(.105,.075));float a=1.-smoothstep(.55,1.,e);' +
      'vec2 w=d-vec2(.075,.035);float wing=(1.-smoothstep(.0,.022,abs(w.y-w.x*.55)))*(1.-smoothstep(.0,.06,w.x))*step(-.02,w.x);a=max(a*.9,wing*.85);col=vec3(.07,.02,.09);',
    // dois riscos: um saindo do meio de cada olho e descendo até a bochecha, afinando
    ilusionista: 'vec2 d=vec2(abs(p.x)-E.x,p.y-E.y);float L=clamp(-d.y,0.,.2);float x=d.x+L*.12;float wd=mix(.011,.004,L/.2);' +
      'float a=(1.-smoothstep(wd*.6,wd,abs(x)))*smoothstep(.035,.05,-d.y)*(1.-smoothstep(.17,.2,-d.y));col=vec3(.06,.05,.1);',
  }[kind];
  if (!FS) return null;
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    uniforms: { E: { value: new THREE.Vector2(ep[0], ep[1]) } },
    vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform vec2 E;varying vec3 p;void main(){vec3 col;' + FS + 'if(a<.01)discard;gl_FragColor=vec4(col,a);}',
  });
  const mesh = new THREE.Mesh(geo, m); mesh.name = 'facePaint'; mesh.renderOrder = 2;
  hb.add(mesh);
  return mesh;
}
function witchHat(c){EYES.length=0;if(!(c.k==='mage'||c.k==='witch'||c.k==='illu'||heroF(c)==='Vampire.glb'))return;const hb=bone(hero.o,/^head$/i);if(!hb)return;
 const EP=(ENG.EP||{})[heroF(c)]||{'Mage_M.glb':[.19,.375,.445,1.1],'Mage.glb':[.175,.32,.44],'Rogue.glb':[.18,.36,.425],'Vampire.glb':VEP}[heroF(c)]||[EYE.x,EYE.y,EYE.z];for(const sx of [-1,1]){const g=new THREE.Group();g.position.set(sx*EP[0],EP[1],EP[2]);g.scale.setScalar(EYE.s*(EP[3]||1));
  const core=new THREE.Mesh(new THREE.SphereGeometry(.036,12,8),new THREE.MeshBasicMaterial({color:0xffffff}));core.scale.set(1,.7,.5);g.add(core);
  const gl=new THREE.Sprite(new THREE.SpriteMaterial({map:TX.light_02,color:col(),transparent:true,blending:THREE.AdditiveBlending,depthWrite:false}));gl.scale.setScalar(EYE.g);g.add(gl);
  hb.add(g);EYES.push({g,core,gl})}
 const FK={witch:'bruxa',illu:'ilusionista'}[c.k];if(FK)facePaint(hero.o,FK,EP);}
{const t0=ENG.tick;ENG.tick=dt=>{t0&&t0(dt);EYES.forEach((e,i)=>{const c=new THREE.Color(eyeC());e.core.material.color.copy(c).lerp(new THREE.Color(0xffffff),.55);e.gl.material.color.copy(c);const f=.85+.15*Math.sin(now*6+i);e.gl.scale.setScalar(EYE.g*f);if(Math.random()<.04&&hero)P({tex:'light_02',p:e.g.getWorldPosition(V()),v:V(rnd(-.2,.2),rnd(.2,.5),rnd(-.2,.2)),c:eyeC(),s0:.18,s1:0,life:.5},true)})}}
let BPOSE='Crouching';
RUN.broom=function(d){const hp0=hero.o.position.clone(),R0=hp0.clone().sub(TPOS).setY(0).length(),a0=Math.atan2(hp0.z-TPOS.z,hp0.x-TPOS.x);hero.hold=true;
 const bg=new THREE.Group();const src=GL['Broom.gltf'];if(src){const b=src.scene.clone();sh(b);b.rotation.x=Math.PI/2;b.scale.setScalar(.8);b.position.set(0,.5,.2);bg.add(b)}S.add(bg);hero.broom=bg;
 const T=3;let last=hero.o.position.clone(),drops=0;
 at(.02,()=>play(hero,BPOSE,{fade:.2}));
 task(.05,T,(lt,dt)=>{const k=lt/T,a=a0+k*6.283,r=R0-3*Math.sin(k*Math.PI),h=Math.min(1,k*5)*Math.min(1,(1-k)*5)*1.7;
   const p=V(TPOS.x+Math.cos(a)*r,h,TPOS.z+Math.sin(a)*r);hero.o.position.copy(p);const v=p.clone().sub(last);if(v.lengthSq()>1e-6)hero.o.rotation.y=Math.atan2(v.x,v.z);last.copy(p);
   bg.position.copy(p);bg.rotation.y=hero.o.rotation.y;
   if(Math.random()<.7)P({tex:sch.k==='so'?'smoke_04':tex(),p:p.clone().add(V(0,.4,0)).addScaledVector(V(Math.sin(hero.o.rotation.y),0,Math.cos(hero.o.rotation.y)),-.8),c:sch.k==='so'?0x3a1466:(Math.random()<.5?col():col2()),norm:sch.k==='so',s0:.45,s1:.05,a0:.8,a1:0,life:.5});
   if(k>.25&&k<.8&&lt>drops*.28+.75){drops++;const q=TPOS.clone().add(V(rnd(-.9,.9),0,rnd(-.9,.9)));fly({from:p.clone().add(V(0,1,0)),to:q.clone().setY(.2),dur:.35,arc:0,size:.6,done:()=>{ground(q,.9,.6,.55);hit(drops%2===0);dmg(14,5)}})}},
  ()=>{hero.o.position.copy(hp0);hero.o.position.y=0;S.remove(bg);hero.broom=null;hero.hold=false;faceT();play(hero,'Idle_A');D({tex:'circle_05',p:hp0.clone().setY(.07),c:col(),s0:.4,s1:2.2,a0:.8,a1:0,life:.4})})};
ENG.bw={set:(o)=>{Object.assign(EYE,o.eye||{});if(o.pose)BPOSE=o.pose;if(o.by!=null)ENG.by=o.by}};


// ---- extras: varinha da Bruxa brilhando e coroa do Guardião ----
const GLOWS=[];let CROWN={y:.95,s:1.3};
function heroExtras(c){GLOWS.length=0;
 // brilho da escola nas armas de todas as classes: cajados acendem a ponta, as outras armas ganham brilho no corpo e uma ponta menor
 for(const side of ['r','l']){const h=bone(hero.o,new RegExp('handslot.?'+side,'i'));if(!h)continue;let has=false;h.traverse(o=>{if(o.isMesh)has=true});if(!has)continue;
  const staff=/staff/i.test((side==='r'?(wOf(c).r||[]):(wOf(c).l||[])).join(' '))&&c.k!=='witch',shield=/shield/i.test((side==='l'?(wOf(c).l||[]):[]).join(' '));
  if(!staff)h.traverse(o=>{if(o.isMesh){o.material=o.material.clone();o.material.emissive=new THREE.Color(col());o.material.emissiveIntensity=shield?.3:c.k==='witch'?.6:.45;GLOWS.push({m:o.material})}});
  if(shield)continue;
  const bb=new THREE.Box3();h.updateWorldMatrix(true,true);const inv=new THREE.Matrix4().copy(h.matrixWorld).invert();h.traverse(o=>{if(o.isMesh){o.geometry.computeBoundingBox();bb.union(o.geometry.boundingBox.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv,o.matrixWorld)))}});
  const tip=new THREE.Sprite(new THREE.SpriteMaterial({map:TX.light_02,color:col(),transparent:true,blending:sch.k==='so'?THREE.NormalBlending:THREE.AdditiveBlending,depthWrite:false}));tip.position.set((bb.min.x+bb.max.x)/2,bb.max.y,(bb.min.z+bb.max.z)/2);tip.scale.setScalar(staff?.75:c.k==='witch'?.45:.3);h.add(tip);GLOWS.push({tip,k:tip.scale.x});
  if(staff){const core=new THREE.Mesh(new THREE.SphereGeometry(.07,12,10),new THREE.MeshBasicMaterial({color:0xffffff}));core.position.copy(tip.position);h.add(core)}}
 if(c.k==='tide'){const hb=bone(hero.o,/^head$/i);if(!hb)return;const g=new THREE.Group();const gold=new THREE.MeshStandardMaterial({color:0xf2c14a,metalness:.85,roughness:.25,emissive:0x5a3a08,emissiveIntensity:.5});
  const band=new THREE.Mesh(new THREE.CylinderGeometry(.34,.36,.14,24,1,true),gold);band.material.side=THREE.DoubleSide;g.add(band);
  for(let i=0;i<8;i++){const a=i/8*6.283;const sp=new THREE.Mesh(new THREE.ConeGeometry(.055,i%2?.18:.3,5),gold);sp.position.set(Math.cos(a)*.34,.07+(i%2?.09:.15),Math.sin(a)*.34);g.add(sp);
   if(!(i%2)){const gm=new THREE.Mesh(new THREE.OctahedronGeometry(.045),new THREE.MeshStandardMaterial({color:col(),emissive:col(),emissiveIntensity:1.2,roughness:.1}));gm.position.set(Math.cos(a)*.37,0,Math.sin(a)*.37);g.add(gm);GLOWS.push({m:gm.material,gem:1})}}
  g.position.y=CROWN.y+(heroF(c)==='Cleric.glb'?-.1:-.08);g.scale.setScalar(CROWN.s);g.rotation.x=-.08;g.traverse(o=>{if(o.isMesh)o.castShadow=true});hb.add(g)}}
{const t1=ENG.tick;ENG.tick=dt=>{t1&&t1(dt);const c=col();GLOWS.forEach((x,i)=>{if(x.m){x.m.emissive.set(c);if(x.gem)x.m.color.set(c)}if(x.tip){x.tip.material.color.set(c);x.tip.scale.setScalar((x.k||.45)*(.85+.15*Math.sin(now*7)));if(Math.random()<.15)P({tex:'light_02',p:x.tip.getWorldPosition(V()),v:V(rnd(-.2,.2),rnd(.2,.6),rnd(-.2,.2)),c,s0:.16,s1:0,life:.5},true)}})}}
ENG.crown=o=>Object.assign(CROWN,o);

// ---- Vampiro (sangue sobre qualquer escola) + golpes extras das classes novas ----
const isVamp=()=>cls&&cls.k==='vamp';
const ICE0={c:iceMat.color.getHex(),e:iceMat.emissive.getHex()},WAT0={c:waterMat.color.getHex(),e:waterMat.emissive.getHex()},FG0=FG.map(x=>x.slice()),FL0=FL.map(x=>x.slice());
const BLOODG=[[0xffd0d0,0],[0xff3040,.25],[0xb00018,.6],[0x300006,1]];
function vampMats(){const v=isVamp();iceMat.color.set(v?0xff3a4a:ICE0.c);iceMat.emissive.set(v?0x7a0010:ICE0.e);waterMat.color.set(v?0xc8102e:WAT0.c);waterMat.emissive.set(v?0x5a0008:WAT0.e);
 FG.forEach((x,i)=>{x[0]=v?BLOODG[i][0]:FG0[i][0]});FL.forEach((x,i)=>{x[0]=v?BLOODG[i][0]:FL0[i][0]})}
const bloodMat=new THREE.MeshStandardMaterial({color:0xb0101e,emissive:0x5a0008,emissiveIntensity:.7,roughness:.12,metalness:.35,transparent:true});
const batTex=cvTex(128,(x,n)=>{x.translate(n/2,n/2);x.fillStyle='#fff';x.beginPath();x.moveTo(0,-n*.06);x.quadraticCurveTo(n*.12,-n*.22,n*.46,-n*.12);x.quadraticCurveTo(n*.36,-n*.02,n*.4,n*.08);x.quadraticCurveTo(n*.3,0,n*.24,n*.12);x.quadraticCurveTo(n*.16,n*.02,n*.08,n*.12);x.lineTo(0,n*.04);x.lineTo(-n*.08,n*.12);x.quadraticCurveTo(-n*.16,n*.02,-n*.24,n*.12);x.quadraticCurveTo(-n*.3,0,-n*.4,n*.08);x.quadraticCurveTo(-n*.36,-n*.02,-n*.46,-n*.12);x.quadraticCurveTo(-n*.12,-n*.22,0,-n*.06);x.fill();x.beginPath();x.arc(0,-n*.02,n*.07,0,6.283);x.fill()});
const fangTex=cvTex(128,(x,n)=>{x.fillStyle='#fff';for(const s of [-1,1]){x.beginPath();x.moveTo(n/2+s*n*.12-n*.07,n*.25);x.lineTo(n/2+s*n*.12+n*.07,n*.25);x.lineTo(n/2+s*n*.12,n*.8);x.closePath();x.fill()}});
function bloodDrops(p,n=16,sp=4,c1=0xc8102e){for(let i=0;i<n;i++)P({tex:'drop',norm:true,p:p.clone(),v:V(rnd(-1,1),rnd(.4,1.4),rnd(-1,1)).normalize().multiplyScalar(rnd(sp*.4,sp)),c:i%3?c1:0x5a0008,s0:rnd(.12,.24),s1:.05,g:10,life:rnd(.5,.9)},true);D({tex:'circle_05',p:p.clone().setY(.075),c:0x8a0010,norm:true,s0:.3,s1:1.6,a0:.85,a1:0,life:1.4})}
function bloodFlow(from,to,T,n=3){for(let j=0;j<n;j++)task(j*.06,T,()=>{if(Math.random()<.6){const a=from(),b=to();const sp=P({tex:'drop',norm:true,p:a.clone(),c:Math.random()<.5?0xc8102e:0xff3b4a,s0:.2,s1:.2,a0:1,a1:1,life:.45},true);const side=V(rnd(-1,1),0,rnd(-1,1));task(0,.45,lt=>{const k=lt/.45;const q=a.clone().lerp(b,k).addScaledVector(side,Math.sin(k*Math.PI)*.5);q.y+=Math.sin(k*Math.PI)*.4;sp.position.copy(q)})}})}
function bloodSwirl(p,T){const g=new THREE.Group();g.position.copy(p);S.add(g);extra.add(g);const ms=[0,1,2].map(i=>{const m=new THREE.Mesh(new THREE.TorusGeometry(.75-i*.08,.04,6,40,Math.PI*1.3),new THREE.MeshStandardMaterial({color:0xc8102e,emissive:0x6a0010,emissiveIntensity:.8,roughness:.1,transparent:true,opacity:.85}));m.position.y=.5+i*.55;m.rotation.x=Math.PI/2+rnd(-.3,.3);g.add(m);return m});
 task(0,T,(lt,dt)=>{ms.forEach((m,i)=>{m.rotation.z+=dt*(3+i)*(i%2?-1:1);m.material.opacity=.85*Math.min(1,lt*3,(T-lt)*3)});if(Math.random()<.35)P({tex:'drop',norm:true,p:p.clone().add(V(rnd(-.7,.7),rnd(.3,1.8),rnd(-.7,.7))),v:V(0,-1.2,0),c:0xc8102e,s0:.14,s1:.04,g:4,life:.6},true)},()=>S.remove(g))}
Object.assign(RUN,{
 // Vampiro
 bite(d){at(d*.4,()=>{const c=chest();const m=new THREE.Mesh(new THREE.PlaneGeometry(1.1,1.1),new THREE.MeshBasicMaterial({map:fangTex,color:0xff2a3a,transparent:true,depthTest:false,depthWrite:false}));m.position.copy(c).add(V(0,.3,0));m.quaternion.copy(cam.quaternion);S.add(m);extra.add(m);task(0,.4,lt=>{m.scale.set(1,Math.max(.01,1-lt/.4*.2),1);m.material.opacity=1-lt/.4},()=>S.remove(m));
   bloodDrops(c,22,4.5);hit(true);dmg(22,6);bloodFlow(()=>chest(),()=>hero.o.position.clone().add(V(0,1.2,0)),.9);at(.6,()=>floatTxt('+12',hero.o.position.clone().add(V(0,2.3,0))))})},
 stakes(d){const a=hero.o.position.clone().setY(0),b=TPOS.clone().setY(0),n=7;
  for(let i=0;i<n;i++)at(d*.3+i*.07,()=>{const q=a.clone().lerp(b,.18+.82*i/(n-1)).add(V(rnd(-.25,.25),0,rnd(-.25,.25)));const h=rnd(.8,1.4)+i*.12;iceSpike(q,h,.16+i*.015,1.4,.35);D({tex:'circle_05',p:q.clone().setY(.07),c:col(),s0:.2,s1:1.2,a0:.8,a1:0,life:.4});if(Math.random()<.6)P({tex:sch.k==='fi'?'spark_05':tex(),p:q.clone().setY(.4),v:V(0,rnd(2,4),0),c:col2(),s0:.35,s1:0,life:.5})});
  at(d*.3+n*.07+.05,()=>{for(let k=0;k<6;k++){const an=k/6*6.283;iceSpike(TPOS.clone().add(V(Math.cos(an)*.55,0,Math.sin(an)*.55)),rnd(1.6,2.2),.2,1.5,.5)}bloodDrops(chest(),18,4);hit(true);dmg(34,8);shake=Math.max(shake,.25)})},
 bats(d){const N=14,hp=()=>hero.o.position.clone().add(V(0,1.4,0));const bs=[];
  for(let i=0;i<N;i++)at(d*.35+i*.04,()=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(.55,.55),new THREE.MeshBasicMaterial({map:batTex,color:i%3?0x2a0408:0xc8102e,transparent:true,depthWrite:false,side:THREE.DoubleSide}));S.add(m);extra.add(m);const ph=rnd(0,6.28),r=rnd(.5,1),sp=rnd(5,8),from=hp(),T=2.2;
   task(0,T,lt=>{let p;if(lt<.55){const k=lt/.55;p=from.clone().lerp(chest(),k);p.y+=Math.sin(k*Math.PI)*1.2+Math.sin(lt*30+ph)*.15;p.x+=Math.sin(k*6+ph)*.4}else if(lt<1.7){const a=ph+lt*sp;p=chest().add(V(Math.cos(a)*r,Math.sin(lt*9+ph)*.5,Math.sin(a)*r))}else{const k=(lt-1.7)/.5;const a=ph+lt*sp;p=chest().add(V(Math.cos(a)*(r+k*5),k*3,Math.sin(a)*(r+k*5)))}
    m.position.copy(p);m.quaternion.copy(cam.quaternion);m.scale.set(1,.6+Math.abs(Math.sin(lt*28+ph))*.6,1);m.material.opacity=lt>1.9?(T-lt)/.3:1;if(Math.random()<.08)P({tex:'drop',norm:true,p:p.clone(),v:V(0,-1,0),c:0xc8102e,s0:.12,s1:.04,g:6,life:.5},true)},()=>S.remove(m))});
  for(let i=0;i<4;i++)at(d*.35+.7+i*.28,()=>{hit(i===3);dmg(8,4);bloodDrops(chest(),6,2.5)})},
 mist(d){const from=hero.o.position.clone(),to=spot(-1.6);const ms=()=>{for(let i=0;i<3;i++)P({tex:'smoke_04',norm:true,p:hero.o.position.clone().add(V(rnd(-.5,.5),rnd(.2,1.6),rnd(-.5,.5))),v:V(rnd(-.5,.5),rnd(.2,.8),rnd(-.5,.5)),c:Math.random()<.5?0x8a0010:0x3a0006,s0:.7,s1:1.6,a0:.75,a1:0,life:.8})};
  at(.1,()=>{ms();ms();hero.o.visible=false;task(0,.45,lt=>{hero.o.position.lerpVectors(from,to,lt/.45);ms();if(Math.random()<.5)P({tex:'drop',norm:true,p:hero.o.position.clone().add(V(0,1,0)),v:V(rnd(-1,1),rnd(0,1),rnd(-1,1)),c:0xc8102e,s0:.15,s1:.05,g:6,life:.5},true)},()=>{hero.o.position.copy(to);faceT();hero.o.visible=true;ms();ms();play(hero,'Melee_1H_Attack_Slice_Diagonal',{once:true,done:()=>play(hero,'Idle_A')})})});
  at(.85,()=>{claw(chest(),.4,0xff2a3a,1.8);bloodDrops(chest(),20,4);hit(true);dmg(30,8)})},
 // Ilusionista: espelho que rebate e dança dos clones
 reflect(d){const hp=hero.o.position.clone(),dir=TPOS.clone().sub(hp).setY(0).normalize();const pp=hp.clone().addScaledVector(dir,1.3);let pane=null;
  at(.15,()=>{pane=mirrorPane(pp,TPOS);shimmer(pp)});at(.5,()=>{target.ry=target.o.rotation.y;play(target,'Throw',{once:true,done:()=>play(target,'Idle_A')})});
  at(.85,()=>{const a=chest(),b=pp.clone().setY(1.1);const o=core(0xff7a3a,.8);task(0,.35,lt=>o.move(a.clone().lerp(b,lt/.35)),()=>{o.kill();shards(b,6,col(),3);flash(col(),12,b,.3);floatTxt('Rebatido!',b.clone().add(V(0,1.4,0)),'#ffffff','#1a1030');fly({from:b,to:chest(),dur:.3,size:1.2,done:()=>{hit(true);dmg(36,8)}})})});
  at(2,()=>{if(pane){const p=pane.g.position.clone().setY(1.1);S.remove(pane.g);shards(p,14,col(),4)}})},
 clonedash(d){const ps=[0,1,2].map(i=>{const an=i/3*6.283+.5;return TPOS.clone().add(V(Math.cos(an)*3,0,Math.sin(an)*3))});
  ps.forEach((p,i)=>at(.2+i*.12,()=>{shimmer(p);const a=mirrorClone(p,Math.atan2(TPOS.x-p.x,TPOS.z-p.z));const end=TPOS.clone().addScaledVector(TPOS.clone().sub(p).setY(0).normalize(),2);
   at(.5+i*.25,()=>{if(!minis.has(a))return;play(a,'Dodge_Forward',{once:true});const from=a.o.position.clone();task(0,.25,lt=>{a.o.position.lerpVectors(from,end,lt/.25);if(Math.random()<.5)shards(a.o.position.clone().setY(1),1,col(),1)},()=>{shatter(a,col(),null,10)});at(.12,()=>{cut(chest(),i*1.1,col(),2.6);hit(i===2);dmg(14,5)})})}))},
 // Monge
 flurry(d){const n=10;for(let i=0;i<n;i++)at(d*.2+i*.07,()=>{const c=chest().add(V(rnd(-.4,.4),rnd(-.3,.4),rnd(-.4,.4)));const from=hero.o.position.clone().add(V(rnd(-.3,.3),1.1+rnd(-.2,.3),rnd(-.3,.3)));const m=new THREE.Mesh(new THREE.PlaneGeometry(.55,.55),new THREE.MeshBasicMaterial({map:palmTex,color:i%2?col():col2(),transparent:true,blending:sch.k==='so'?THREE.NormalBlending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide}));S.add(m);extra.add(m);
   task(0,.14,lt=>{m.position.lerpVectors(from,c,lt/.14);m.lookAt(c)},()=>{task(0,.15,lt=>{m.scale.setScalar(1+lt*4);m.material.opacity=1-lt/.15},()=>S.remove(m));burst(c,3,col(),tex(),2,.3,.3,.05,0);if(i%3===0){hit(i===9);dmg(6,3)}if(i===n-1){addChi(2);shake=Math.max(shake,.15)}})})},
 chiwave(d){at(d*.45,()=>{const hp=hero.o.position.clone(),dir=TPOS.clone().sub(hp).setY(0).normalize();for(let i=0;i<4;i++)at(i*.08,()=>{const AL=Math.PI*.6,g0=new THREE.TorusGeometry(1,.09,6,40,AL);g0.rotateZ(-AL/2);g0.rotateX(-Math.PI/2);const r=new THREE.Mesh(g0,new THREE.MeshBasicMaterial({color:i%2?col2():col(),transparent:true,blending:sch.k==='so'?THREE.NormalBlending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide}));r.position.copy(hp).setY(.5+i*.15);r.rotation.y=Math.atan2(-dir.z,dir.x);S.add(r);extra.add(r);
   task(0,.6,lt=>{const k=lt/.6;r.position.copy(hp).addScaledVector(dir,k*6).setY(.5+i*.15);r.scale.set(.5+k*1.5,1,.5+k*1.5);r.material.opacity=1-k*k;if(Math.random()<.4)P({tex:'smoke_04',norm:true,p:r.position.clone().setY(.15),v:V(0,.5,0),c:0x9a8e7a,s0:.4,s1:1,a0:.5,a1:0,life:.5})},()=>S.remove(r))});
   at(.4,()=>{fistHit(true,26);const back=TPOS.clone().addScaledVector(dir,1);task(0,.2,lt=>target.o.position.lerpVectors(TPOS,back,lt/.2));at(.8,()=>task(0,.3,lt=>target.o.position.lerpVectors(back,TPOS,lt/.3),()=>target.o.position.copy(TPOS)))})})},
 iron(d){const hp=hero.o.position.clone();const dome=new THREE.Mesh(new THREE.SphereGeometry(1.1,28,16,0,6.283,0,Math.PI/2),new THREE.MeshStandardMaterial({color:0xf2c14a,metalness:.9,roughness:.25,emissive:col(),emissiveIntensity:.35,transparent:true,opacity:.55,side:THREE.DoubleSide,depthWrite:false}));dome.position.copy(hp);S.add(dome);extra.add(dome);dome.scale.setScalar(.01);
  task(0,1.9,lt=>{const k=Math.min(1,lt/.2)*(lt>1.6?Math.max(.01,(1.9-lt)/.3):1);dome.scale.setScalar(Math.max(.01,k));dome.rotation.y+=.02},()=>S.remove(dome));D({tex:'circle_05',p:hp.clone().setY(.07),c:col(),s0:.5,s1:2.6,a0:.9,a1:0,life:.5});
  at(.4,()=>{target.ry=target.o.rotation.y;play(target,'Melee_1H_Attack_Chop',{once:true,done:()=>play(target,'Idle_A')})});
  at(.75,()=>{const p=hp.clone().addScaledVector(TPOS.clone().sub(hp).normalize(),1).setY(1);burst(p,16,0xffd27a,'spark_05',5);flash(0xffd27a,10,p,.3);floatTxt('Bloqueado!',p.clone().add(V(0,1.3,0)),'#ffffff','#1a1030');shock(hp,0xf2c14a,1.6,.35,.8)});
  at(1.1,()=>{play(hero,'Melee_Unarmed_Attack_Punch_A',{once:true,done:()=>play(hero,'Idle_A')});at(.25,()=>{fistHit(true,20);addChi(1)})})},
 // Licantropo
 wspin(d){wolfFirst();task(d*.2,d*.6,()=>{if(Math.random()<.5){const a=rnd(0,6.28);claw(hero.o.position.clone().add(V(Math.cos(a)*1.2,1,Math.sin(a)*1.2)),a,Math.random()<.5?col():col2(),1.2)}});at(d*.35,()=>{shock(hero.o.position,col(),2.4,.5,.3);hit(true);dmg(18,6)});at(d*.65,()=>{hit(false);dmg(14,5)});afterWolf(d)},
 wbite(d){wolfFirst();at(d*.45,()=>{const c=chest();const m=new THREE.Mesh(new THREE.PlaneGeometry(1.2,1.2),new THREE.MeshBasicMaterial({map:fangTex,color:col(),transparent:true,depthTest:false,depthWrite:false}));m.position.copy(c).add(V(0,.3,0));m.quaternion.copy(cam.quaternion);S.add(m);extra.add(m);task(0,.4,lt=>m.material.opacity=1-lt/.4,()=>S.remove(m));
   hit(true);dmg(24,6);bloodFlow(()=>chest(),()=>hero.o.position.clone().add(V(0,1.3,0)),.8,2);at(.6,()=>floatTxt('+10',hero.o.position.clone().add(V(0,2.5,0))))});afterWolf(d)},
 pack(d){wolfFirst();const hp=hero.o.position.clone(),dir=TPOS.clone().sub(hp).setY(0).normalize(),sd=V(-dir.z,0,dir.x);
  [-1,1].forEach((s,i)=>at(.25+i*.15,()=>{const p=hp.clone().addScaledVector(sd,s*1.3);shimmer(p);const a=mirrorClone(p,hero.o.rotation.y,col(),.5);a.o.scale.setScalar(.85);const end=TPOS.clone().addScaledVector(sd,s*.9).addScaledVector(dir,-.6);
   play(a,'Dodge_Forward',{once:true});const from=p.clone();task(.1,.4,lt=>{a.o.position.lerpVectors(from,end,lt/.4);if(Math.random()<.4)P({tex:'smoke_04',norm:true,p:a.o.position.clone().setY(.2),v:V(0,.4,0),c:0x3a3048,s0:.4,s1:1,a0:.5,a1:0,life:.5})},()=>{a.o.rotation.y=Math.atan2(TPOS.x-end.x,TPOS.z-end.z);play(a,'Melee_Dualwield_Attack_Slice',{once:true});
    at(.3,()=>{claw(chest(),s*.6,col(),1.5);hit(i===1);dmg(16,5)});at(1,()=>shatter(a,col(),null,8))})}));
  at(.2,()=>floatTxt('Auuu!',hp.clone().add(V(0,2.8,0)),'#ffffff','#1a1030'));afterWolf(d)}});


// ---- mais golpes (Monge, Licantropo, Ilusionista) + Engenheiro com torretas ----
const hpos=()=>hero.o.position.clone();
function leapTo(to,T,h=1.8,end){const from=hpos();task(0,T,lt=>{const k=Math.min(1,lt/T);hero.o.position.lerpVectors(from,to,k);hero.o.position.y=Math.sin(k*Math.PI)*h;if(Math.random()<.35)afterimage(col(),.3,.3)},()=>{hero.o.position.copy(to);hero.o.position.y=0;end&&end()})}
function dust(p,n=10,r=.6){for(let i=0;i<n;i++)P({tex:'smoke_04',norm:true,p:p.clone().add(V(rnd(-r,r),.2,rnd(-r,r))),v:V(rnd(-1.6,1.6),rnd(.3,1),rnd(-1.6,1.6)),c:0x9a8e7a,s0:.5,s1:1.4,a0:.6,a1:0,life:.7})}
function crack(p,c=col()){D({tex:'circle_03',p:p.clone().setY(.07),c,s0:.6,s1:3.4,a0:.9,a1:0,life:.6});D({tex:'circle_05',p:p.clone().setY(.075),c:0x3a2a1a,norm:true,s0:1.6,s1:2.2,a0:.7,a1:0,life:1.4})}
function flyMesh(gl,from,to,T,{spin=0,arc=.3,size=1,face=true,flat=false,done}={}){const m=GL[gl].scene.clone();if(flat)m.children.forEach(ch=>ch.rotation.x+=Math.PI/2);m.scale.setScalar(1.3*size);S.add(m);extra.add(m);
 task(0,T,lt=>{const k=Math.min(1,lt/T);const p=from.clone().lerp(to,k);p.y+=Math.sin(k*Math.PI)*arc;if(face){const q=from.clone().lerp(to,Math.min(1,k+.02));q.y+=Math.sin(Math.min(1,k+.02)*Math.PI)*arc;if(q.distanceToSquared(p)>1e-6)m.lookAt(q)}m.position.copy(p);if(spin)m.rotateX(spin*.016)},()=>{S.remove(m);done&&done(m)});return m}
Object.assign(RUN,{
 // ---- Monge ----
 spinkick(d){const foes=mob(),c=TPOS.clone().add(V(-.1,0,-.2));at(.05,()=>leapTo(c,.35,1.2));
  at(.42,()=>{play(hero,'Melee_Unarmed_Attack_Kick',{once:true,done:()=>play(hero,'Idle_A')});const r0=hero.o.rotation.y;task(0,.55,lt=>{hero.o.rotation.y=r0+lt/.55*Math.PI*4;if(Math.random()<.5)afterimage(col(),.25,.3)},()=>faceT())});
  at(.6,()=>{shock(c,col(),3.4,.5,.4);for(let i=0;i<3;i++)at(i*.06,()=>{const AL=Math.PI*1.6,g0=new THREE.TorusGeometry(1.4+i*.5,.07,6,48,AL);g0.rotateX(-Math.PI/2);const r=new THREE.Mesh(g0,new THREE.MeshBasicMaterial({color:i%2?col2():col(),transparent:true,blending:sch.k==='so'?THREE.NormalBlending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide}));r.position.copy(c).setY(.9);S.add(r);extra.add(r);task(0,.4,lt=>{r.rotation.y-=.35;r.material.opacity=1-lt/.4},()=>S.remove(r))});
   foes.forEach((f,i)=>at(i*.05,()=>{burst(f.p.clone().setY(1),8,col(),tex(),3);smack(f,16+rnd(0,6),i>0)}));at(.2,()=>{addChi(Math.min(foes.length,3));shake=Math.max(shake,.2)})});
  at(1.6,()=>{const back=TPOS.clone().add(V(-1.2,0,1.2));leapTo(back,.3,.6,()=>faceT())})},
 tiger(d){const from=hpos(),to=TPOS.clone().addScaledVector(from.clone().sub(TPOS).normalize(),.5);at(d*.12,()=>leapTo(to,d*.4,3.2));
  at(d*.55,()=>{crack(TPOS,col());dust(TPOS,16,1);shock(TPOS,col(),3,.6,.3);for(let i=0;i<8;i++){const an=i/8*6.283;P({tex:tex(),p:TPOS.clone().add(V(Math.cos(an)*.6,.3,Math.sin(an)*.6)),v:V(Math.cos(an)*5,rnd(2,4),Math.sin(an)*5),c:i%2?col():col2(),s0:.5,s1:0,g:9,life:.6})}
   fistHit(true,30);addChi(1);shake=Math.max(shake,.35);flash(col(),10,TPOS.clone().setY(1),.3)});at(d+.3,()=>leapTo(from,.35,1,()=>faceT()))},
 palmshot(d){const p=CLIPS.Melee_Unarmed_Attack_Punch_A?.duration||.6;[0,1,2].forEach(i=>at(p*i+p*.42,()=>{const from=hpos().add(V(0,1.2,0)),to=chest().add(V(rnd(-.2,.2),rnd(-.1,.2),0));const m=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({map:palmTex,color:i===2?col2():col(),transparent:true,blending:sch.k==='so'?THREE.NormalBlending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide}));S.add(m);extra.add(m);
   task(0,.3,lt=>{const k=lt/.3;m.position.lerpVectors(from,to,k);m.lookAt(to);m.scale.setScalar(.8+k*(i===2?1.2:.5));if(Math.random()<.6)P({tex:tex(),p:m.position.clone(),c:col(),s0:.35,s1:0,life:.3})},()=>{S.remove(m);fistHit(i===2,i===2?20:10);if(i===2)addChi(1)})}))},
 // ---- Licantropo ----
 boomer(d){manFirst();const foes=mob(),hp=()=>handP();const ax=()=>bone(hero.o,/handslot.?r/i);
  at(d*.45,()=>{if(ax())ax().visible=false;const pts=[hp(),...foes.map(f=>f.p.clone().setY(1.1)),hp()];const T=1.6,n=pts.length-1;const m=GL['ww_axe.gltf'].scene.clone();m.scale.setScalar(1.3);S.add(m);extra.add(m);let last=-1;
   task(0,T,lt=>{const u=Math.min(.999,lt/T)*n,i=Math.floor(u),k=u-i;const a=i===n?hp():pts[i],b=i+1===n?hp():pts[i+1];m.position.lerpVectors(a,b,k);m.position.y+=Math.sin(k*Math.PI)*.4;m.rotation.y+=.5;m.rotation.z=.3;if(Math.random()<.5)P({tex:tex(),p:m.position.clone(),c:col(),s0:.3,s1:0,life:.3});
    if(i!==last&&i>0&&i<n){last=i;const f=foes[i-1];claw(f.p.clone().setY(1.1),rnd(-.6,.6),col(),1.2);smack(f,14+rnd(0,6),i>1);useFury(12)}},()=>{S.remove(m);if(ax())ax().visible=true})})},
 frenzy(d){wolfFirst();for(let i=0;i<6;i++)at(.2+i*.16,()=>{if(i%2===0)play(hero,i===4?'Melee_Dualwield_Attack_Chop':'Melee_Dualwield_Attack_Slice',{once:true,fade:.05});claw(chest().add(V(rnd(-.2,.2),rnd(-.2,.3),0)),(i%2?.6:-.6)+rnd(-.2,.2),i%2?col2():col(),1.3+i*.08);afterimage(col(),.25,.25);hit(i===5);dmg(8+i*2,3);if(i===5)shake=Math.max(shake,.25)});
  at(.2,()=>floatTxt('Frenesi!',hpos().add(V(0,2.7,0)),'#ffffff','#1a1030'));afterWolf(1.3)},
 hop(d){wolfFirst();const foes=mob(),home=hpos();let t=.15;
  foes.forEach((f,i)=>{const q=f.p.clone().addScaledVector(f.p.clone().sub(i?foes[i-1].p:home).setY(0).normalize(),-.9);at(t,()=>{leapTo(q,.32,1.6);play(hero,'Melee_1H_Attack_Jump_Chop',{once:true,fade:.04})});at(t+.32,()=>{hero.o.rotation.y=Math.atan2(f.p.x-q.x,f.p.z-q.z);claw(f.p.clone().setY(1.1),i%2?.6:-.6,col(),1.6);dust(q,5,.4);smack(f,18+rnd(0,6),i>0);shake=Math.max(shake,.12)});t+=.45});
  at(t+.1,()=>leapTo(home,.35,1.2,()=>{faceT();play(hero,'Idle_A')}));afterWolf(t+.4)},
 // ---- Ilusionista ----
 shardrain(d){const foes=mob();const k0=sch.k;
  // rastro de cada placa com a partícula própria da escola (não só a cor do vidro)
  const shardTrail=pp=>{const p=pp.clone();
   if(k0==='so'){P({tex:'smoke_04',norm:true,p,v:V(0,.4,0),c:0x2a0a40,s0:.6,s1:1.4,a0:.8,a1:0,life:.6});if(Math.random()<.4)vEmbers(p,3,.25,.6)}
   else if(k0==='te'){P({tex:'star_06',p,v:V(rnd(-.3,.3),.3,rnd(-.3,.3)),c:col2(),s0:.4,s1:0,life:.5});if(Math.random()<.25)D({tex:'clock',p:p.clone().setY(.08),c:col(),s0:.3,s1:.9,a0:.6,a1:0,life:.5,vr:-3})}
   else if(k0==='ag'){P({tex:'drop',norm:true,p,v:V(rnd(-.5,.5),rnd(-1,.5),rnd(-.5,.5)),c:Math.random()<.5?0x5cc8ff:0xeaf8ff,s0:.14,s1:.04,g:8,life:.5},true)}
   else if(k0==='ar'){P({tex:'rune'+Math.floor(rnd(0,6)),p,v:V(0,.2,0),c:Math.random()<.5?col():col2(),s0:.45,s1:.15,a0:.9,a1:0,life:.5})}
   else P({tex:tex(),p,v:V(0,.3,0),c:col(),s0:.35,s1:0,life:.45})};const G=new THREE.OctahedronGeometry(.3,0);
  const big=(top,to,k)=>{const m=new THREE.Mesh(G,new THREE.MeshPhysicalMaterial({color:0xeaf4ff,emissive:col(),emissiveIntensity:.12,metalness:.1,roughness:.02,clearcoat:1,clearcoatRoughness:0,specularIntensity:1,sheen:1,sheenColor:new THREE.Color(col()),transparent:true,opacity:.45,depthWrite:false,side:THREE.DoubleSide}));m.add(new THREE.LineSegments(new THREE.EdgesGeometry(G),new THREE.LineBasicMaterial({color:0xffffff,transparent:true,opacity:.7})));const gl=new THREE.Sprite(new THREE.SpriteMaterial({map:TX.star_06,color:0xffffff,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,opacity:0}));gl.scale.setScalar(.5);m.add(gl);const sweep=(t)=>{task(t,.35,lt=>{const q=lt/.35;gl.position.set(0,.3-q*.6,.2);gl.material.opacity=Math.sin(q*Math.PI)*.9;gl.material.rotation=q*2})};sweep(.05);sweep(.6);m.scale.set(rnd(.5,.8),rnd(1.4,2.1),.12);m.position.copy(top);m.rotation.set(rnd(-.3,.3),rnd(0,6.28),Math.PI+rnd(-.3,.3));S.add(m);extra.add(m);const sp=rnd(1.5,3);
   task(0,.42,lt=>{const q=lt/.42;m.position.lerpVectors(top,to,q*q);m.rotation.y+=sp*.03;shardTrail(m.position)},()=>{m.position.copy(to).setY(.25);m.rotation.z=Math.PI+rnd(-.4,.4);D({tex:'circle_05',p:to.clone().setY(.07),c:col(),s0:.2,s1:1,a0:.35,a1:0,life:.4});if(k===0)dust(to,3,.3);
    at(.55,()=>{S.remove(m);shards(to.clone().setY(.35),6,col(),3,null,true);for(let g2=0;g2<3;g2++)P({tex:'star_06',p:to.clone().add(V(rnd(-.4,.4),rnd(.2,.7),rnd(-.4,.4))),c:0xffffff,s0:.3,s1:0,life:.35})})})};
  at(d*.4,()=>{foes.forEach((f,i)=>{D({tex:'circle_05',p:f.p.clone().setY(.07),c:col(),s0:1.6,s1:1.6,a0:0,a1:.35,life:.45});
   for(let k=0;k<3;k++)at(i*.12+k*.14,()=>big(f.p.clone().add(V(rnd(-.6,.6),5,rnd(-.6,.6))),f.p.clone().add(V(rnd(-.5,.5),.3,rnd(-.5,.5))),k));
   for(let k=0;k<4;k++)at(i*.12+k*.09+.05,()=>shards(f.p.clone().add(V(rnd(-.7,.7),4.5,rnd(-.7,.7))),1,col(),9,f.p.clone().add(V(rnd(-.4,.4),.2,rnd(-.4,.4))),true));
   at(i*.12+.75,()=>{schoolBlast(f.p,false);smack(f,20+rnd(0,8),i>0)})})})},
 confuse(d){at(d*.5,()=>{const face=target.o.rotation.y;const q=TPOS.clone().add(V(1.2,0,.4));shimmer(q);const a=actor(GL['Skeleton_Minion.glb'],q.x,q.z);ghostify(a.o,col(),.5);a.o.rotation.y=Math.atan2(TPOS.x-q.x,TPOS.z-q.z);minis.add(a);play(a,'Idle_A');
   const head=()=>TPOS.clone().add(V(0,2.3,0));const st=[0,1,2].map(i=>{const m=new THREE.Sprite(new THREE.SpriteMaterial({map:TX.star_06,color:i?col():col2(),transparent:true,depthWrite:false}));m.scale.setScalar(.35);S.add(m);extra.add(m);return m});
   task(0,2.6,lt=>st.forEach((m,i)=>{const an=lt*5+i*2.09;m.position.copy(head()).add(V(Math.cos(an)*.5,Math.sin(lt*8+i)*.08,Math.sin(an)*.5))}),()=>st.forEach(m=>S.remove(m)));
   floatTxt('Confuso!',head().add(V(0,.5,0)),'#ffffff','#1a1030');
   at(.35,()=>{target.o.rotation.y=Math.atan2(q.x-TPOS.x,q.z-TPOS.z);play(target,'Melee_1H_Attack_Chop',{once:true,done:()=>play(target,'Idle_A')})});
   at(.75,()=>{shatter(a,col(),null,18);hit(false);dmg(10,4);floatTxt('acertou o reflexo',TPOS.clone().add(V(0,3,0)),'#ffd27a','#3a1a00')});
   at(1.6,()=>{play(target,'Hit_B',{once:true,done:()=>play(target,'Idle_A')});dmg(14,6)});at(2.6,()=>{target.o.rotation.y=face})})},
 clonebomb(d){const foes=mob(),c=foes.reduce((s,f)=>s.add(f.p),V()).multiplyScalar(1/foes.length);
  at(d*.4,()=>{const p=hpos().addScaledVector(c.clone().sub(hpos()).setY(0).normalize(),1);shimmer(p);const a=mirrorClone(p,Math.atan2(c.x-p.x,c.z-p.z),col(),.55);play(a,'Dodge_Forward',{once:true});const from=p.clone();
   task(.1,.55,lt=>{a.o.position.lerpVectors(from,c,Math.min(1,lt/.55))},()=>{const ms=[];a.o.traverse(m=>{if(m.isMesh)ms.push(m.material)});task(0,.45,lt=>ms.forEach(m=>{m.emissiveIntensity=(m.emissiveIntensity||0)+.15;m.opacity=.55+Math.sin(lt*40)*.3}));
    at(.45,()=>{shatter(a,col(),null,36);shock(c,col(),4,.6,.4);flash(col(),12,c.clone().setY(1),.4);foes.forEach((f,i)=>{shards(c.clone().setY(1),6,col(),8,f.p.clone().setY(1));at(.12,()=>smack(f,26+rnd(0,8),i>0))});shake=Math.max(shake,.3)})})})},
 // ---- Engenheiro ----
 bolt(d){at(d*.4,()=>{const h=handP();burst(h,5,0xffd27a,'spark_05',2,.2);flyMesh('arrow_crossbow.gltf',h,chest(),.22,{arc:.05,done:()=>{burst(chest(),8,col(),tex(),3);hit(true);dmg(18,6)}})})},
 turret(d){turretRun(d,'gun')},
 mortar(d){turretRun(d,'mortar')},
 smokebomb(d){at(d*.45,()=>{const b=new THREE.Mesh(new THREE.SphereGeometry(.18,14,10),new THREE.MeshStandardMaterial({color:0x2a2a30,metalness:.6,roughness:.4}));S.add(b);extra.add(b);const from=handP(),to=TPOS.clone().setY(.2);
  task(0,.5,lt=>{const k=lt/.5;b.position.lerpVectors(from,to,k);b.position.y+=Math.sin(k*Math.PI)*1.4;if(Math.random()<.5)P({tex:'spark_05',p:b.position.clone(),c:0xffb040,s0:.25,s1:0,life:.2})},()=>{S.remove(b);smokePuff(TPOS,3.2);flash(0xffd27a,8,TPOS.clone().setY(1),.25);for(let i=0;i<44;i++)P({tex:'smoke_04',norm:true,p:TPOS.clone().add(V(rnd(-2.4,2.4),rnd(.2,2),rnd(-2.4,2.4))),v:V(rnd(-.5,.5),.3,rnd(-.5,.5)),c:i%3?0x8a8a94:col(),s0:1.4,s1:3.4,a0:.7,a1:0,life:rnd(1.4,2.2)});hit(true);dmg(12,4);floatTxt('Atordoado',TPOS.clone().add(V(0,2.6,0)),'#ffffff','#1a1030')})})}
});
function turretRun(d,kind){const hp=hpos(),dir=TPOS.clone().sub(hp).setY(0).normalize(),sd=V(-dir.z,0,dir.x);const base=hp.clone().addScaledVector(sd,1.3).addScaledVector(dir,.6);const foes=mob();
 const t=GL['turret_base.gltf'].scene.clone();sh(t);t.position.copy(base);t.rotation.y=Math.atan2(dir.x,dir.z);S.add(t);extra.add(t);t.scale.setScalar(.01);const gun=t.getObjectByName('turret_gun');
 if(kind==='mortar'&&gun)gun.scale.set(1.25,1.25,1.25);
 const ring=new THREE.Mesh(new THREE.TorusGeometry(.6,.03,6,40),new THREE.MeshBasicMaterial({color:col(),transparent:true,opacity:.8}));ring.rotation.x=Math.PI/2;ring.position.copy(base).setY(.08);S.add(ring);extra.add(ring);
 at(d*.4,()=>{dust(base,8,.4);burst(base.clone().setY(.4),10,0xffd27a,'spark_05',3);task(0,.35,lt=>{const k=lt/.35;t.scale.setScalar(Math.max(.01,1.4*(k<.8?k*1.25:1+.1*Math.sin((k-.8)*15))))},()=>t.scale.setScalar(1.4))});
 const muzzle=()=>{if(gun){t.updateMatrixWorld(true);return gun.localToWorld(V(0,.3,.62))}const p=V();t.getWorldPosition(p);p.y+=.5;return p};
 const MG=new THREE.Sprite(new THREE.SpriteMaterial({map:TX.light_02,color:col(),transparent:true,blending:sch.k==='so'?THREE.NormalBlending:THREE.AdditiveBlending,depthWrite:false,opacity:0}));MG.scale.setScalar(.5);S.add(MG);extra.add(MG);const MC=new THREE.Mesh(new THREE.SphereGeometry(.07,10,8),new THREE.MeshBasicMaterial({color:col2(),transparent:true,opacity:0}));S.add(MC);extra.add(MC);let mk=0;
 const aim=f=>{if(!gun)return;const w=V();t.getWorldPosition(w);const want=Math.atan2(f.p.x-w.x,f.p.z-w.z)-t.rotation.y;const g0=gun.rotation.y;task(0,.15,lt=>{gun.rotation.y=g0+(want-g0)*lt/.15})};
 const N=kind==='mortar'?8:18,gap=kind==='mortar'?.62:.32,t0=d*.4+.5;
 for(let i=0;i<N;i++){const f=foes[i%foes.length];at(t0+i*gap,()=>{if(!alive(f))return;aim(f)});
  at(t0+i*gap+.16,()=>{if(!alive(f))return;const m=muzzle();flash(col(),8,m,.14);burst(m,6,col(),'spark_05',2.5,.18);mk=1;if(gun){const z=gun.position.z;task(0,.12,lt=>gun.position.z=z-.06*Math.sin(lt/.12*Math.PI),()=>gun.position.z=z)}
   if(kind==='gun'){flyMesh('arrow_crossbow.gltf',m,f.p.clone().setY(1.1),.16,{arc:.03,done:()=>{burst(f.p.clone().setY(1.1),5,col(),tex(),3);if(f.a===target){hit(i%4===3);dmg(7,3)}else smack(f,7+rnd(0,3),i>=N-4)}});streak(m,f.p.clone().setY(1.1),col(),.35)}
   else{const b=new THREE.Mesh(new THREE.SphereGeometry(.2,14,10),new THREE.MeshStandardMaterial({color:0x2a2a30,emissive:col(),emissiveIntensity:.6,metalness:.5,roughness:.4}));S.add(b);extra.add(b);const to=f.p.clone().setY(.2);D({tex:'circle_05',p:to.clone().setY(.07),c:0xff3a2a,s0:1.2,s1:1.2,a0:.5,a1:.2,life:.75});
    task(0,.75,lt=>{const k=lt/.75;b.position.lerpVectors(m,to,k);b.position.y+=Math.sin(k*Math.PI)*3.2;if(Math.random()<.6)P({tex:'smoke_04',norm:true,p:b.position.clone(),c:0x777777,s0:.3,s1:.7,a0:.5,a1:0,life:.4})},()=>{S.remove(b);crack(to,col());dust(to,6,.6);shock(to,col(),2.2,.4,.3);ground(to,1.4,.9,1);schoolBlast(to,true);if(f.a===target){hit(true);dmg(26,8)}else smack(f,26+rnd(0,8),true);shake=Math.max(shake,.25)})}})}
 task(d*.4+.35,t0+N*gap-d*.4,(lt,dt)=>{const m=muzzle();MG.position.copy(m);MC.position.copy(m);mk=Math.max(0,mk-dt*4);const pulse=.55+.15*Math.sin(lt*10);MG.material.opacity=Math.min(1,pulse+mk*.5);MG.scale.setScalar(.8+mk*1.4);MC.material.opacity=.9;if(Math.random()<.15)P({tex:tex(),p:m.clone(),v:V(rnd(-.3,.3),rnd(.3,.8),rnd(-.3,.3)),c:col(),s0:.18,s1:0,life:.4})},()=>{S.remove(MG);S.remove(MC)});
 const te=t0+N*gap+.6;ring.material.opacity=.8;at(te,()=>{burst(base.clone().setY(.5),10,0xffd27a,'spark_05',3);task(0,.3,lt=>t.scale.setScalar(Math.max(.01,1.4*(1-lt/.3))),()=>{S.remove(t);S.remove(ring)});smokePuff(base,.6)})}

// ---- Guardião: onda que avança para a frente e arrasta todos ----
RUN.tidewave=function(d){const t0=d*.5,hp=hero.o.position.clone().setY(0),dir=TPOS.clone().sub(hp).setY(0).normalize(),sd=V(-dir.z,0,dir.x),L=6.5,T=1.15,W=5.6;const foes=mob(),k0=sch.k,AG=k0==='ag',WC=AG?0x6fd2ff:k0==='so'?0x3a1470:col(),WB=AG?0x1a78c8:k0==='so'?0x0a0214:colR(),WF=AG?0xeaf8ff:col2();
 at(t0,()=>{const g=new THREE.Group();g.position.copy(hp).addScaledVector(dir,.8);g.rotation.y=Math.atan2(dir.x,dir.z);S.add(g);extra.add(g);
  const ft=TX.flow.clone();ft.needsUpdate=true;ft.wrapS=ft.wrapT=THREE.RepeatWrapping;ft.repeat.set(3,1);
  // parede de água curva (frente côncava), com a textura correndo para cima
  const wg=new THREE.PlaneGeometry(W,2.6,40,10);const pa=wg.attributes.position;for(let i=0;i<pa.count;i++){const x=pa.getX(i),y=pa.getY(i)+1.3,u=y/2.6;pa.setY(i,y);pa.setZ(i,-Math.pow(x/(W/2),2)*.9+Math.sin(u*Math.PI*.9)*.55-u*.25)}wg.computeVertexNormals();
  const wall=new THREE.Mesh(wg,new THREE.MeshBasicMaterial({map:ft,color:WC,transparent:true,opacity:k0==='so'?.92:.85,blending:AG||k0==='so'?THREE.NormalBlending:THREE.AdditiveBlending,side:THREE.DoubleSide,depthWrite:false}));g.add(wall);
  const back=new THREE.Mesh(wg,k0==='ge'?iceMat:new THREE.MeshStandardMaterial({color:WB,emissive:WB,emissiveIntensity:.5,transparent:true,opacity:k0==='so'?.8:.55,roughness:.05,side:THREE.DoubleSide,depthWrite:false}));back.position.z=-.12;g.add(back);
  // crista de espuma
  const cg=new THREE.TorusGeometry(W*.5,.13,8,48,Math.PI*.62);cg.rotateZ(Math.PI*.19);cg.rotateX(Math.PI/2);const crest=new THREE.Mesh(cg,new THREE.MeshStandardMaterial({color:WF,emissive:WF,emissiveIntensity:.4,transparent:true,opacity:.9,roughness:.2}));crest.scale.set(1,1,.35);crest.position.set(0,2.5,-.5+W*.5*.35);g.add(crest);
  // lençol de água no chão atrás da onda
  const sheet=new THREE.Mesh(new THREE.PlaneGeometry(W*.9,1),new THREE.MeshBasicMaterial({map:ft,color:WC,transparent:true,opacity:.5,depthWrite:false}));sheet.rotation.x=-Math.PI/2;sheet.position.y=.06;g.add(sheet);
  const pushed=new Set();shake=Math.max(shake,.15);
  task(0,T,(lt,dt)=>{const k=lt/T,e=1-Math.pow(1-k,1.6),dist=.8+e*L;g.position.copy(hp).addScaledVector(dir,dist);const h=k<.15?k/.15:k>.8?Math.max(.05,(1-k)/.2):1;g.scale.set(.7+k*.5,h*(1+.15*Math.sin(lt*12)),1);
   ft.offset.y-=dt*1.6;ft.offset.x+=dt*.2;sheet.scale.set(1,1+e*L*.9,1);sheet.position.z=-(.5+e*L*.45);sheet.material.opacity=.5*(1-k);
   // gotas e espuma saindo da crista
   for(let j=0;j<3;j++)if(Math.random()<.8){const x=rnd(-W*.45,W*.45);const p=g.position.clone().addScaledVector(sd,x*(.7+k*.5)).add(V(0,2.4*h,0));{const v=dir.clone().multiplyScalar(rnd(2,4)).add(V(rnd(-.5,.5),rnd(1,3),rnd(-.5,.5)));if(AG)P({tex:'drop',norm:true,p,v,c:j?0x8fdcff:0xeaf8ff,s0:rnd(.1,.2),s1:.04,g:9,life:.6},true);else P({tex:k0==='fi'?'smoke_04':tex(),norm:k0==='fi'||k0==='so',p,v,c:j?col():col2(),s0:rnd(.25,.45),s1:0,g:5,life:.6})}}
   if(k0==='ra'&&Math.random()<.25){const x=rnd(-W*.4,W*.4),a=g.position.clone().addScaledVector(sd,x).add(V(0,2.6*h,0));bolt(a,a.clone().add(V(rnd(-.4,.4),-2.2*h,rnd(-.4,.4))),col(),.05,.18)}
   if(k0==='fo'&&Math.random()<.35)flames(g.position.clone().addScaledVector(sd,rnd(-W*.4,W*.4)).setY(.2),{n:4,r:.3});
   if(k0==='ge'&&Math.random()<.3)spike(g.position.clone().addScaledVector(dir,-.6).addScaledVector(sd,rnd(-W*.4,W*.4)),rnd(.5,1));
   if(k0==='so'&&Math.random()<.5){const q=g.position.clone().addScaledVector(sd,rnd(-W*.4,W*.4)).setY(.4);smokeBig(q,1,.8,1.2);if(Math.random()<.4)vEmbers(q.clone().setY(1.2),4,.4,.8)}
   if(k0==='te'&&Math.random()<.12)D({tex:'clock',p:g.position.clone().addScaledVector(dir,-.8).addScaledVector(sd,rnd(-W*.3,W*.3)).setY(.09),c:col(),s0:.6,s1:1.8,a0:.9,a1:0,life:.9,vr:-2});
   if(k0==='al'&&Math.random()<.35)gflames(g.position.clone().addScaledVector(sd,rnd(-W*.4,W*.4)).setY(.15),{n:4,r:.3,size:[.5,1]});
   if(k0==='na'&&Math.random()<.3)leaves(g.position.clone().addScaledVector(sd,rnd(-W*.4,W*.4)).setY(1.5),{n:6,r:.3,sp:[1,3]});
   if(Math.random()<.5)P({tex:'smoke_04',norm:true,p:g.position.clone().addScaledVector(sd,rnd(-W*.4,W*.4)).setY(.3),v:V(0,.5,0),c:AG?0xdff4ff:k0==='so'?0x2a0a40:0xbfb3a0,s0:.6,s1:1.6,a0:.5,a1:0,life:.6});
   // empurra quem a frente alcança
   foes.forEach(f=>{if(!alive(f))return;const rel=f.a.o.position.clone().sub(hp),fwd=rel.dot(dir),lat=Math.abs(rel.dot(sd));if(lat<W*.5*(.7+k*.5)&&fwd<dist+.3){if(!pushed.has(f)){pushed.add(f);smack(f,18+rnd(0,8),false);if(f.a===target)hit(true);D({tex:'circle_05',p:f.a.o.position.clone().setY(.07),c:WC,s0:.5,s1:2.2,a0:.8,a1:0,life:.5})}const o=f.a.o;const want=hp.clone().addScaledVector(dir,dist-.35).addScaledVector(sd,rel.dot(sd));o.position.x=want.x;o.position.z=want.z;o.position.y=Math.min(1.1,.25+h*.8);o.rotation.x=-.4}})},
  ()=>{S.remove(g);ft.dispose();const end=hp.clone().addScaledVector(dir,L+.8);splashAt(end);
   foes.forEach((f,i)=>{if(!pushed.has(f))return;const o=f.a.o,y0=o.position.y;task(0,.25,lt=>{o.position.y=y0*(1-lt/.25)},()=>{o.position.y=0;o.rotation.x=0;D({tex:'circle_05',p:o.position.clone().setY(.07),c:WC,s0:.4,s1:1.8,a0:.8,a1:0,life:.6});
    if(f.a===target){at(.9,()=>{const from=o.position.clone();task(0,.4,lt=>o.position.lerpVectors(from,TPOS,lt/.4),()=>o.position.copy(TPOS))})}else smack(f,6,true)})});shake=Math.max(shake,.25)})});
 function splashAt(p){if(!AG){schoolBlast(p,true);return}if(typeof splash==='function')splash(p.clone(),1.2);for(let i=0;i<30;i++)P({tex:'drop',norm:true,p:p.clone().add(V(rnd(-2,2),.4,rnd(-2,2))),v:V(rnd(-2,2),rnd(3,6),rnd(-2,2)),c:i%2?0x5cc8ff:0xeaf8ff,s0:.2,s1:.05,g:10,life:.8},true)}}

// ---- Guardião: golpes de guerreiro sagrado (martelo, escudo, coroa), na escola escolhida ----
Object.assign(RUN,{
 shieldbash(d){const from=hero.o.position.clone(),dir=TPOS.clone().sub(from).setY(0).normalize(),to=TPOS.clone().addScaledVector(dir,-.95);
  task(d*.1,.28,lt=>{hero.o.position.lerpVectors(from,to,Math.min(1,lt/.28));if(Math.random()<.6)dust(hero.o.position,1,.3);if(Math.random()<.5)afterimage(col(),.25,.25)},()=>hero.o.position.copy(to));
  at(d*.1+.28,()=>{const p=hero.o.position.clone().addScaledVector(dir,.55).setY(1);burst(p,14,0xffd27a,'spark_05',5);flash(col(),10,p,.3);shock(TPOS,col(),2,.4,.5);hit(true);dmg(20,6);floatTxt('Atordoado',TPOS.clone().add(V(0,2.6,0)),'#ffffff','#1a1030');shake=Math.max(shake,.25);
   const back=TPOS.clone().addScaledVector(dir,1.4);task(0,.22,lt=>target.o.position.lerpVectors(TPOS,back,lt/.22));at(1.1,()=>task(0,.35,lt=>target.o.position.lerpVectors(back,TPOS,lt/.35),()=>target.o.position.copy(TPOS)))});
  at(d+.2,()=>{const f2=hero.o.position.clone();task(0,.3,lt=>hero.o.position.lerpVectors(f2,from,lt/.3),()=>hero.o.position.copy(from))})},
 judgment(d){const tm=(wOf(cls).tm||(wOf(cls).r||[])[0]||'paladin_hammer')+'.gltf';const g=GL[tm]||GL['paladin_hammer.gltf'];
  at(d*.3,()=>{D({tex:'circle_03',p:TPOS.clone().setY(.08),c:col(),s0:2.2,s1:2.2,a0:.25,a1:.8,life:.7});const h=ghostify(g.scene.clone(),col(),.75);h.scale.setScalar(2.6);h.rotation.set(0,0,Math.PI);S.add(h);extra.add(h);h.position.copy(TPOS).setY(10);
   task(0,.5,lt=>{h.position.y=10-lt/.5*3;h.rotation.y+=.05;if(Math.random()<.5)P({tex:tex(),p:h.position.clone().add(V(0,-1.5,0)),c:col2(),s0:.5,s1:0,life:.4})},()=>{
    task(0,.14,lt=>{h.position.y=7-lt/.14*5.3},()=>{h.position.y=1.7;crack(TPOS,col());dust(TPOS,14,1);shock(TPOS,col(),3.2,.6,.3);ground(TPOS,1.8,1,1.2);hit(true);dmg(44,10);shake=Math.max(shake,.45);flash(col(),14,TPOS.clone().setY(1),.4);
     const ms=[];h.traverse(m=>{if(m.isMesh)ms.push(m.material)});task(.35,.4,lt=>ms.forEach(m=>m.opacity=.75*(1-lt/.4)),()=>S.remove(h))})})})},
 consecrate(d){const hp=TPOS.clone().add(V(-.1,0,-.1)),foes=mob(),R=3.4,T=3.2;
  at(d*.4,()=>{D({tex:'circle_03',p:hp.clone().setY(.08),c:col(),s0:.5,s1:R*2,a0:.9,a1:.6,life:.35});const RC=sch.k==='so'?0x9a3ff0:col();const ring=new THREE.Mesh(new THREE.RingGeometry(R-.12,R,72),new THREE.MeshBasicMaterial({color:RC,transparent:true,opacity:.9,side:THREE.DoubleSide,depthWrite:false}));ring.rotation.x=-Math.PI/2;ring.position.copy(hp).setY(.09);S.add(ring);extra.add(ring);
   const glyph=D({tex:sch.k==='te'?'clock':sch.k==='ar'?'symbol_02':'circle_05',p:hp.clone().setY(.085),c:RC,s0:R*2,s1:R*2,a0:.45,a1:.45,life:T,vr:.6});
   task(0,T,lt=>{ring.material.opacity=.9*Math.min(1,(T-lt)*3);if(Math.random()<.5){const a=rnd(0,6.28),r=rnd(0,R);P({tex:tex(),p:hp.clone().add(V(Math.cos(a)*r,.1,Math.sin(a)*r)),v:V(0,rnd(1,2.5),0),c:Math.random()<.5?col():col2(),s0:.35,s1:0,life:.7})}},()=>S.remove(ring));
   for(let k=0;k<3;k++)at(.3+k*1,()=>{shock(hp,col(),R,.5,.2);foes.forEach((f,i)=>{if(f.p.distanceTo(hp)<R+.6){if(f.a===target){hit(k===2);dmg(12,4)}else smack(f,12+rnd(0,4),k===2);schoolBlast(f.p,false)}})})})}
});

// ---- Engenheiro: minas, drone, ricochete ----
function mineMesh(){const g=new THREE.Group();const b=new THREE.Mesh(new THREE.CylinderGeometry(.22,.26,.1,14),new THREE.MeshStandardMaterial({color:0x3a3a42,metalness:.7,roughness:.35}));b.position.y=.05;g.add(b);const l=new THREE.Mesh(new THREE.SphereGeometry(.06,10,8),new THREE.MeshBasicMaterial({color:col()}));l.position.y=.13;g.add(l);g.userData.l=l;return g}
Object.assign(RUN,{
 mines(d){const foes=mob(),hp=hero.o.position.clone();
  foes.forEach((f,i)=>{const to=hp.clone().lerp(f.p,.55).add(V(rnd(-.4,.4),0,rnd(-.4,.4)));at(d*.4+i*.12,()=>{const m=mineMesh();S.add(m);extra.add(m);const from=handP();task(0,.35,lt=>{const k=lt/.35;m.position.lerpVectors(from,to,k);m.position.y=Math.max(0,(from.y*(1-k))+Math.sin(k*Math.PI)*.8)},()=>{m.position.copy(to);dust(to,3,.2);
     task(0,1.2,lt=>{m.userData.l.material.color.set(Math.sin(lt*18)>0?col():0x330000)});
     // o inimigo anda até a mina e ela explode
     const o=f.a.o,from2=o.position.clone();at(.5,()=>{if(!alive(f))return;play(f.a,'Walking_A',{});task(0,.6,lt=>o.position.lerpVectors(from2,to,lt/.6*.8),()=>{S.remove(m);crack(to,col());shock(to,col(),2,.4,.3);schoolBlast(to,true);burst(to.clone().setY(.4),10,0xffd27a,'spark_05',5);if(f.a===target){hit(true);dmg(30,8)}else smack(f,30,true);shake=Math.max(shake,.25);if(f.a===target)at(.8,()=>task(0,.3,lt=>o.position.lerpVectors(o.position.clone(),TPOS,lt/.3),()=>o.position.copy(TPOS)))})})})})})},
 drone(d){const g=new THREE.Group();const body=new THREE.Mesh(new THREE.BoxGeometry(.36,.14,.36),new THREE.MeshStandardMaterial({color:0x8a7a5a,metalness:.7,roughness:.3}));g.add(body);const eye=new THREE.Mesh(new THREE.SphereGeometry(.07,10,8),new THREE.MeshBasicMaterial({color:col()}));eye.position.set(0,0,.2);g.add(eye);
  const rot=[];[[-1,-1],[-1,1],[1,-1],[1,1]].forEach(([x,z])=>{const r=new THREE.Mesh(new THREE.BoxGeometry(.3,.015,.04),new THREE.MeshStandardMaterial({color:0x222222}));r.position.set(x*.22,.1,z*.22);g.add(r);rot.push(r)});
  const glow=new THREE.Sprite(new THREE.SpriteMaterial({map:TX.light_02,color:col(),transparent:true,blending:sch.k==='so'?THREE.NormalBlending:THREE.AdditiveBlending,depthWrite:false}));glow.scale.setScalar(.5);glow.position.copy(eye.position);g.add(glow);
  S.add(g);extra.add(g);const foes=mob(),T=5;g.position.copy(handP());
  task(d*.3,T,(lt,dt)=>{const a=lt*2.2,c=hero.o.position.clone().lerp(TPOS,.35);const want=c.add(V(Math.cos(a)*1.6,2+Math.sin(lt*5)*.15,Math.sin(a)*1.6));g.position.lerp(want,Math.min(1,dt*6));g.lookAt(TPOS.clone().setY(1));rot.forEach(r=>r.rotation.y+=dt*40)},()=>{smokePuff(g.position,.5);S.remove(g)});
  for(let i=0;i<14;i++){const f=foes[i%foes.length];at(d*.3+.6+i*.3,()=>{if(!alive(f))return;const a=eye.getWorldPosition(V()),b=f.p.clone().setY(1.1);streak(a,b,col(),.6);flash(col(),5,a,.1);burst(b,5,col(),tex(),3);if(f.a===target){hit(i%5===4);dmg(6,3)}else smack(f,6+rnd(0,3),i>=10)})}},
 ricochet(d){const foes=mob();at(d*.45,()=>{let prev=handP();const order=[foes[0],...foes.slice(1)];order.forEach((f,i)=>at(i*.14,()=>{const b=f.p.clone().setY(1.1);flyMesh('arrow_crossbow.gltf',prev,b,.12,{arc:0});streak(prev,b,col(),.7);at(.12,()=>{burst(b,10,col(),tex(),4);schoolBlast(f.p,false);if(f.a===target){hit(true);dmg(16+i*4,5)}else smack(f,16+i*4,i===order.length-1)});prev=b}))})}
});

// chuva da escola (Mago e Bruxa): cai do céu o projétil próprio da escola sobre cada inimigo, com aviso no chão
RUN.schoolrain=function(d){const foes=mob(),k0=sch.k;at(d*.4,()=>foes.forEach((f,i)=>{for(let j=1;j<3;j++){const t=(i*2+j-1)*.2,to=f.p.clone().add(V(rnd(-.5,.5),.15,rnd(-.5,.5)));
  at(t,()=>D({tex:'circle_03',p:to.clone().setY(.07),c:col(),s0:.9,s1:.9,a0:.2,a1:.7,life:.5}));
  at(t+.05,()=>{if(k0==='ra'){const a=to.clone().add(V(rnd(-.3,.3),7,rnd(-.3,.3)));at(.4,()=>{bolt(a,to.clone(),col(),.08,.3);if(j===2)schoolBlast(to,false);else D({tex:'circle_05',p:to.clone().setY(.07),c:col(),s0:.3,s1:1.2,a0:.6,a1:0,life:.35});if(j===2){if(f.a===target){hit(true);dmg(30,8)}else smack(f,30,i>0)}})}
   else fly({from:to.clone().add(V(rnd(-1.2,1.2),7,rnd(-1.2,1.2))),to:to.clone(),dur:.45,arc:0,size:j===2?.8:.5,done:()=>{if(j===2)schoolBlast(to,false);else{D({tex:'circle_05',p:to.clone().setY(.07),c:col(),s0:.3,s1:1.2,a0:.6,a1:0,life:.35});burst(to.clone().setY(.3),5,col(),tex(),2.5)}if(j===2)crack(to,col());if(j===2){shake=Math.max(shake,.2);if(f.a===target){hit(true);dmg(30,8)}else smack(f,30,i>0)}}})})}}))};

RUN.vground=d=>sch.k==='ge'?RUN.stakes(d):RUN.summon(d);
function elemTap(p,dir,strong){const k=sch.k,n=strong?2:1;
 if(k==='fi'){burst(p,strong?16:9,0xfff4dc,'spark_05',5,.35,.35,.05,6);return}
 if(k==='fo'){sparks(p,14*n,7,p.clone().add(dir));embers(p,{n:8*n,r:.25})}
 else if(k==='ge'){snow({p:p.clone(),n:12*n,speed:[2,4.5],life:[.4,.8],grav:3},()=>new SphereEmitter({radius:.15,thickness:1}));burst(p,6*n,0xdff4ff,'flake',4,.5,.3,.12,6);if(strong)for(let i=0;i<3;i++)spike(TPOS.clone().add(V(rnd(-.6,.6),0,rnd(-.6,.6))),rnd(.5,.9))}
 else if(k==='ra'){for(let i=0;i<2*n;i++){const q=p.clone().add(V(rnd(-.8,.8),rnd(-.4,.6),rnd(-.8,.8)));bolt(p,q,col(),.04,.16,.35)}burst(p,8*n,col2(),'spark_05',5,.3,.3,.05)}
 else if(k==='so'){vEmbers(p,8*n,.35,.9);for(let i=0;i<3*n;i++)P({tex:'smoke_04',norm:true,p:p.clone().add(V(rnd(-.2,.2),rnd(-.2,.2),rnd(-.2,.2))),v:dir.clone().multiplyScalar(rnd(.5,1.6)).add(V(0,rnd(.2,.8),0)),c:Math.random()<.5?0x2a0a50:0x14061e,s0:.4,s1:1.1,a0:.75,a1:0,life:.8})}
 else if(k==='te'){D({tex:'clock',p:TPOS.clone().setY(.09),c:col(),s0:.5,s1:strong?2.4:1.5,a0:.9,a1:0,life:.7,vr:-3});target.m.timeScale=.25;at(.5,()=>target.m.timeScale=1);burst(p,6*n,col(),'ember',3,.5,.2,.05,0)}
 else if(k==='ag'){drops({p:p.clone(),n:16*n,life:[.35,.6],speed:[2,4.5]},()=>new SphereEmitter({radius:.15,thickness:1}));if(strong)splash(TPOS.clone().setY(.15),.6)}
 else if(k==='na'){leaves(p,{n:10*n,r:.2,sp:[2,4]});if(strong)ringPts(TPOS,.5,3,(q,i)=>tendril(q,rnd(.9,1.3),.9,{...(i%2?ROOT:VINE),lean:TPOS,r:.09}))}
 else if(k==='al'){gflames(TPOS.clone().setY(.15),{n:6*n,r:.3,size:[.4,.8]});const a=rnd(0,6.28);wisp(p.clone(),V(Math.cos(a)*1.1,rnd(1.4,2.2),Math.sin(a)*1.1),.8,.28)}
 else if(k==='ar'){runeBurst(p,strong?6:3,3);burst(p,6*n,col(),'spark_05',4,.35,.3,.05)}
 flash(col(),strong?10:5,p,.18,5)}
function elemPoint(q){const k=sch.k;q=q.clone().setY(.1);
 if(k==='fi'){dust(q,3,.2);return}if(k==='fo'){flames(q,{n:6,r:.2,size:[.4,.8]});embers(q,{n:5,r:.2})}else if(k==='ge')spike(q,rnd(.45,.8),.16,.9);else if(k==='ra')bolt(q.clone().add(V(rnd(-.3,.3),2.6,rnd(-.3,.3))),q,col(),.05,.2);
 else if(k==='so'){vEmbers(q,5,.25,.8);P({tex:'smoke_04',norm:true,p:q.clone().setY(.3),v:V(0,.6,0),c:0x1a0830,s0:.5,s1:1.2,a0:.6,a1:0,life:.8})}else if(k==='na')tendril(q,rnd(.6,1),.7,{...VINE,r:.07});
 else if(k==='ag')drops({p:q.clone(),rot:UP,n:10,life:[.35,.6],speed:[2,4]},()=>new ConeEmitter({radius:.1,angle:.4,thickness:1}));else if(k==='te')D({tex:'clock',p:q.clone().setY(.09),c:col(),s0:.3,s1:.9,a0:.9,a1:0,life:.6,vr:-3});
 else if(k==='al')gflames(q,{n:5,r:.15,size:[.35,.7]});else if(k==='ar')P({tex:'rune'+Math.floor(rnd(0,6)),norm:true,p:q.clone().setY(.4),v:V(0,1.2,0),c:col(),s0:.4,s1:.2,a0:1,a1:0,life:.6,rot:0})}
const stone=(p,n=8)=>{for(let i=0;i<n;i++)P({tex:'smoke_04',norm:true,p:p.clone().add(V(rnd(-.3,.3),.1,rnd(-.3,.3))),v:V(rnd(-2,2),rnd(2,4.5),rnd(-2,2)),c:0x5a4a3a,s0:.16,s1:.1,a0:1,a1:.6,life:.7,g:12})};
// ---------- laço (o mesmo da demo, sem render) ----------
function update(dt) {
  now += dt;
  for (let i = tasks.length - 1; i >= 0; i--) { const t = tasks[i]; const lt = now - t.t0; if (lt < 0) continue; try { if (t.fn && lt <= t.dur) t.fn(lt, dt); if (lt >= t.dur) { tasks.splice(i, 1); t.end && t.end(); } } catch (e) { tasks.splice(i, 1); console.warn('demofx', e); } }
  for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.age += dt; const k = p.age / p.life; if (k >= 1) { S.remove(p.s); p.s.material.dispose(); parts.splice(i, 1); continue; }
    const s = p.s0 + (p.s1 - p.s0) * k; p.s.scale.set(s, s, s); p.s.material.opacity = p.hold ? (k < .7 ? 1 : (1 - k) / .3) : p.a0 + (p.a1 - p.a0) * k; if (p.spin) { p.s.rotation.x += p.spin.x * dt; p.s.rotation.y += p.spin.y * dt; p.s.rotation.z += p.spin.z * dt; }
    if (p.decal) { p.s.rotation.z += p.vr * dt; } else { p.v.y -= p.g * dt; p.v.multiplyScalar(Math.max(0, 1 - p.drag * dt)); p.s.position.addScaledVector(p.v, dt); p.s.material.rotation += p.vr * dt; } }
  MOTOR.update(dt); qsys.forEach(ps => { if (!ps.emitter.parent) qsys.delete(ps); });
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
