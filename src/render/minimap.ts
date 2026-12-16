import { Floor, key } from '../level';
import { GameState } from '../state';

/**
 * Minimapa do andar atual, girado como a câmera isométrica (o "para cima" da tela
 * é o mesmo do mapa). Mostra chão, obstáculos, escada, puzzle, monstros e o jogador.
 */
export class Minimap {
  private canvas = document.createElement('canvas');
  private ctx = this.canvas.getContext('2d')!;
  private base = document.createElement('canvas');
  private baseKey = '';
  private last = 0;
  private readonly size = 220;
  private big = false;

  constructor() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = this.canvas.height = this.size * dpr;
    this.canvas.id = 'minimap';
    this.canvas.style.cssText = `width:${this.size}px;height:${this.size}px;margin-top:8px;border-radius:14px;
      background:rgba(10,8,24,.55);border:1px solid rgba(255,255,255,.12);display:block;margin-left:auto;pointer-events:auto;cursor:pointer`;
    this.canvas.title = 'Mapa do andar (Tab)';
    this.canvas.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); this.toggle(); });
    addEventListener('keydown', e => {
      if (e.repeat || (e.target as HTMLElement)?.closest?.('input, textarea')) return;
      if (e.code === 'Tab' && this.canvas.style.display !== 'none' && this.canvas.offsetParent) { e.preventDefault(); this.toggle(); }
      else if (e.code === 'Escape' && this.big) this.toggle(false);
    });
    const host = document.querySelector('#hud .hud-tr') ?? document.getElementById('hud');
    host?.appendChild(this.canvas);
  }

  show(on: boolean) { this.canvas.style.display = on ? 'block' : 'none'; if (!on && this.big) this.toggle(false); }

  /** Abre o mapa do andar inteiro no meio da tela (toque no minimapa ou tecla Tab) e fecha do mesmo jeito. */
  toggle(on = !this.big) {
    this.big = on;
    this.canvas.classList.toggle('mm-big', on);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = this.canvas.height = (on ? 420 : this.size) * dpr;
    this.baseKey = ''; this.last = 0;
  }

  private transform(g: CanvasRenderingContext2D, f: Floor, w: number) {
    const cells = f.size * Math.SQRT2;
    const k = (w * 0.92) / cells;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.translate(w / 2, w / 2);
    g.rotate(Math.PI / 4);
    g.scale(k, k);
    g.translate(-(f.ox + f.size / 2), -(f.oy + f.size / 2));
  }

  private drawBase(f: Floor, open: boolean) {
    const w = this.canvas.width;
    this.base.width = this.base.height = w;
    const g = this.base.getContext('2d')!;
    this.transform(g, f, w);
    for (let x = f.rect.x0; x < f.rect.x1; x++) for (let y = f.rect.y0; y < f.rect.y1; y++) {
      const k = key(x, y);
      if (f.holes.has(k)) continue;
      const b = f.blocked.get(k);
      g.fillStyle = b ? (b.modelo === 'torch' ? '#ffb347' : 'rgba(150,140,190,.55)') : f.lane(x + 0.5, y + 0.5) ? 'rgba(235,225,255,.62)' : 'rgba(210,200,240,.42)';
      g.fillRect(x, y, 1.02, 1.02);
    }
    if (f.stair) {
      g.fillStyle = open ? '#6dffa0' : 'rgba(109,255,160,.35)';
      g.fillRect(f.stair.x0, f.stair.y0, f.stair.x1 - f.stair.x0, f.stair.y1 - f.stair.y0);
    }
  }

  draw(s: GameState, f: Floor, now: number) {
    if (now - this.last < 0.1) return;
    this.last = now;
    const open = s.openStairs > f.index;
    const bk = `${s.stage}:${f.index}:${open}`;
    if (bk !== this.baseKey) { this.drawBase(f, open); this.baseKey = bk; }
    const g = this.ctx, w = this.canvas.width;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, w, w);
    g.drawImage(this.base, 0, 0);
    this.transform(g, f, w);
    // puzzle
    const pz = s.puzzles[f.index];
    if (f.puzzle && pz && !pz.solved) f.puzzle.cells.forEach((c, i) => {
      g.fillStyle = pz.active[i] ? '#5fe8e0' : '#ffd36b';
      g.beginPath(); g.arc(c.x + 0.5, c.y + 0.5, 0.75, 0, Math.PI * 2); g.fill();
    });
    for (const m of s.monsters) {
      if (m.floor !== f.index || m.deadT > 0) continue;
      g.fillStyle = m.boss ? '#ff4060' : '#ff6a6a';
      g.beginPath(); g.arc(m.x, m.y, m.boss ? 1.3 : 0.7, 0, Math.PI * 2); g.fill();
    }
    const p = s.player;
    const a = s.ally; // parceiro (co-op), em verde
    if (a && a.floor === f.index) { g.fillStyle = a.dead ? '#ff9aa8' : '#6dffa0'; g.beginPath(); g.arc(a.x, a.y, 0.9, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = '#ffffff'; g.strokeStyle = '#8f6bff'; g.lineWidth = 0.5;
    g.beginPath(); g.arc(p.x, p.y, 1, 0, Math.PI * 2); g.fill(); g.stroke();
  }
}
