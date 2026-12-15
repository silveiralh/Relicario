//! Simulação de partículas em Rust para WebAssembly.
//!
//! Layout "SoA" (um vetor por campo). O JS cria Float32Array em cima da memória do WASM
//! (ponteiros de `ptr_*`) e usa esses vetores direto como atributos de instância do three.js:
//! nada é copiado entre o WASM e o JS. As partículas vivas ficam sempre no começo dos vetores
//! (morta = troca com a última), então `instanceCount = live()`.
//!
//! Por quadro: gravidade, arrasto, tremor (turbulência barata) e envelhecimento.
//! Cor e tamanho ao longo da vida são calculados no shader a partir de `t` (0..1).
use wasm_bindgen::prelude::*;

#[cfg(target_feature = "simd128")]
use core::arch::wasm32::*;

#[wasm_bindgen]
pub struct World {
    cap: usize,
    live: usize,
    // saída lida pelo shader
    x: Vec<f32>, y: Vec<f32>, z: Vec<f32>, t: Vec<f32>, seed: Vec<f32>,
    // estado interno
    vx: Vec<f32>, vy: Vec<f32>, vz: Vec<f32>, age: Vec<f32>, inv_life: Vec<f32>,
    rng: u32,
}

#[inline]
fn xorshift(s: &mut u32) -> f32 {
    *s ^= *s << 13; *s ^= *s >> 17; *s ^= *s << 5;
    (*s >> 8) as f32 * (1.0 / 16_777_216.0)
}

#[wasm_bindgen]
impl World {
    #[wasm_bindgen(constructor)]
    pub fn new(cap: usize) -> World {
        // capacidade arredondada para múltiplo de 4 (laço SIMD sem resto)
        let cap = (cap + 3) & !3;
        let v = || vec![0.0f32; cap];
        World { cap, live: 0, x: v(), y: v(), z: v(), t: v(), seed: v(), vx: v(), vy: v(), vz: v(), age: v(), inv_life: v(), rng: 0x9E37_79B9 }
    }

    pub fn live(&self) -> usize { self.live }
    pub fn cap(&self) -> usize { self.cap }
    pub fn ptr_x(&self) -> *const f32 { self.x.as_ptr() }
    pub fn ptr_y(&self) -> *const f32 { self.y.as_ptr() }
    pub fn ptr_z(&self) -> *const f32 { self.z.as_ptr() }
    pub fn ptr_t(&self) -> *const f32 { self.t.as_ptr() }
    pub fn ptr_seed(&self) -> *const f32 { self.seed.as_ptr() }

    /// Rajada esférica/cônica: n partículas em (px,py,pz), velocidade entre smin e smax,
    /// `up` puxa a direção para cima (0 = esfera, 1 = cone estreito), vida entre lmin e lmax.
    #[allow(clippy::too_many_arguments)]
    pub fn burst(&mut self, n: usize, px: f32, py: f32, pz: f32, smin: f32, smax: f32, up: f32, lmin: f32, lmax: f32) -> usize {
        let mut s = self.rng;
        let mut made = 0;
        while made < n && self.live < self.cap {
            let i = self.live;
            // direção aleatória na esfera, inclinada para cima
            let u = xorshift(&mut s) * 2.0 - 1.0;
            let a = xorshift(&mut s) * core::f32::consts::TAU;
            let r = (1.0 - u * u).max(0.0).sqrt();
            let (dx, mut dy, dz) = (r * a.cos(), u, r * a.sin());
            dy = dy * (1.0 - up) + up;
            let sp = smin + (smax - smin) * xorshift(&mut s);
            self.x[i] = px; self.y[i] = py; self.z[i] = pz;
            self.vx[i] = dx * sp; self.vy[i] = dy * sp; self.vz[i] = dz * sp;
            self.age[i] = 0.0; self.t[i] = 0.0;
            self.inv_life[i] = 1.0 / (lmin + (lmax - lmin) * xorshift(&mut s));
            self.seed[i] = xorshift(&mut s);
            self.live += 1; made += 1;
        }
        self.rng = s;
        made
    }

    /// Avança dt segundos. Devolve quantas continuam vivas.
    pub fn step(&mut self, dt: f32, gravity: f32, drag: f32, wobble: f32, time: f32) -> usize {
        let n = (self.live + 3) & !3;
        integrate(&mut self.x[..n], &mut self.y[..n], &mut self.z[..n], &mut self.vx[..n], &mut self.vy[..n], &mut self.vz[..n],
                  &mut self.age[..n], &self.inv_life[..n], &mut self.t[..n], &self.seed[..n], dt, gravity, drag, wobble, time);
        // compacta: mortas trocam de lugar com a última viva
        let mut i = 0;
        while i < self.live {
            if self.t[i] >= 1.0 {
                let j = self.live - 1;
                self.x[i] = self.x[j]; self.y[i] = self.y[j]; self.z[i] = self.z[j]; self.t[i] = self.t[j]; self.seed[i] = self.seed[j];
                self.vx[i] = self.vx[j]; self.vy[i] = self.vy[j]; self.vz[i] = self.vz[j]; self.age[i] = self.age[j]; self.inv_life[i] = self.inv_life[j];
                self.live -= 1;
            } else { i += 1; }
        }
        self.live
    }

    pub fn clear(&mut self) { self.live = 0; }
}

/// Seno barato (parábola), bom o bastante para tremor visual e fácil de vetorizar.
#[inline(always)]
fn fast_sin(x: f32) -> f32 {
    let x = x * (1.0 / core::f32::consts::TAU);
    let x = x - (x + 0.5).floor();
    let y = 8.0 * x - 16.0 * x * x.abs();
    y
}

#[allow(clippy::too_many_arguments)]
#[cfg(not(target_feature = "simd128"))]
fn integrate(x: &mut [f32], y: &mut [f32], z: &mut [f32], vx: &mut [f32], vy: &mut [f32], vz: &mut [f32], age: &mut [f32], inv: &[f32], t: &mut [f32], seed: &[f32],
             dt: f32, g: f32, drag: f32, wob: f32, time: f32) {
    let d = (1.0 - drag * dt).max(0.0);
    for i in 0..x.len() {
        let ph = seed[i] * 40.0 + time * 7.0;
        vx[i] = (vx[i] + fast_sin(ph) * wob * dt) * d;
        vy[i] = (vy[i] - g * dt) * d;
        vz[i] = (vz[i] + fast_sin(ph + 1.7) * wob * dt) * d;
        x[i] += vx[i] * dt; y[i] += vy[i] * dt; z[i] += vz[i] * dt;
        age[i] += dt; t[i] = age[i] * inv[i];
    }
}

#[allow(clippy::too_many_arguments)]
#[cfg(target_feature = "simd128")]
fn integrate(x: &mut [f32], y: &mut [f32], z: &mut [f32], vx: &mut [f32], vy: &mut [f32], vz: &mut [f32], age: &mut [f32], inv: &[f32], t: &mut [f32], seed: &[f32],
             dt: f32, g: f32, drag: f32, wob: f32, time: f32) {
    let d = f32x4_splat((1.0 - drag * dt).max(0.0));
    let vdt = f32x4_splat(dt);
    let gdt = f32x4_splat(g * dt);
    let wdt = f32x4_splat(wob * dt);
    let k40 = f32x4_splat(40.0);
    let tph = f32x4_splat(time * 7.0);
    let off = f32x4_splat(1.7);
    let inv_tau = f32x4_splat(1.0 / core::f32::consts::TAU);
    let half = f32x4_splat(0.5);
    let k8 = f32x4_splat(8.0);
    let k16 = f32x4_splat(16.0);
    let sin4 = |p: v128| {
        let q = f32x4_mul(p, inv_tau);
        let q = f32x4_sub(q, f32x4_floor(f32x4_add(q, half)));
        f32x4_sub(f32x4_mul(k8, q), f32x4_mul(f32x4_mul(k16, q), f32x4_abs(q)))
    };
    let n = x.len();
    let mut i = 0;
    unsafe {
        while i < n {
            let ld = |s: &[f32]| v128_load(s.as_ptr().add(i) as *const v128);
            let ph = f32x4_add(f32x4_mul(ld(seed), k40), tph);
            let nvx = f32x4_mul(f32x4_add(ld(vx), f32x4_mul(sin4(ph), wdt)), d);
            let nvy = f32x4_mul(f32x4_sub(ld(vy), gdt), d);
            let nvz = f32x4_mul(f32x4_add(ld(vz), f32x4_mul(sin4(f32x4_add(ph, off)), wdt)), d);
            v128_store(vx.as_mut_ptr().add(i) as *mut v128, nvx);
            v128_store(vy.as_mut_ptr().add(i) as *mut v128, nvy);
            v128_store(vz.as_mut_ptr().add(i) as *mut v128, nvz);
            v128_store(x.as_mut_ptr().add(i) as *mut v128, f32x4_add(ld(x), f32x4_mul(nvx, vdt)));
            v128_store(y.as_mut_ptr().add(i) as *mut v128, f32x4_add(ld(y), f32x4_mul(nvy, vdt)));
            v128_store(z.as_mut_ptr().add(i) as *mut v128, f32x4_add(ld(z), f32x4_mul(nvz, vdt)));
            let na = f32x4_add(ld(age), vdt);
            v128_store(age.as_mut_ptr().add(i) as *mut v128, na);
            v128_store(t.as_mut_ptr().add(i) as *mut v128, f32x4_mul(na, ld(inv)));
            i += 4;
        }
    }
}
