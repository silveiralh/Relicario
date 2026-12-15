/* tslint:disable */
/* eslint-disable */
export class World {
  free(): void;
  cap(): number;
  constructor(cap: number);
  live(): number;
  /**
   * Avança dt segundos. Devolve quantas continuam vivas.
   */
  step(dt: number, gravity: number, drag: number, wobble: number, time: number): number;
  /**
   * Rajada esférica/cônica: n partículas em (px,py,pz), velocidade entre smin e smax,
   * `up` puxa a direção para cima (0 = esfera, 1 = cone estreito), vida entre lmin e lmax.
   */
  burst(n: number, px: number, py: number, pz: number, smin: number, smax: number, up: number, lmin: number, lmax: number): number;
  clear(): void;
  ptr_t(): number;
  ptr_x(): number;
  ptr_y(): number;
  ptr_z(): number;
  ptr_seed(): number;
}

export type InitInput = RequestInfo | URL | Response | BufferSource | WebAssembly.Module;

export interface InitOutput {
  readonly memory: WebAssembly.Memory;
  readonly __wbg_world_free: (a: number, b: number) => void;
  readonly world_burst: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number, j: number) => number;
  readonly world_cap: (a: number) => number;
  readonly world_clear: (a: number) => void;
  readonly world_live: (a: number) => number;
  readonly world_new: (a: number) => number;
  readonly world_ptr_seed: (a: number) => number;
  readonly world_ptr_t: (a: number) => number;
  readonly world_ptr_x: (a: number) => number;
  readonly world_ptr_y: (a: number) => number;
  readonly world_ptr_z: (a: number) => number;
  readonly world_step: (a: number, b: number, c: number, d: number, e: number, f: number) => number;
  readonly __wbindgen_export_0: WebAssembly.Table;
  readonly __wbindgen_start: () => void;
}

export type SyncInitInput = BufferSource | WebAssembly.Module;
/**
* Instantiates the given `module`, which can either be bytes or
* a precompiled `WebAssembly.Module`.
*
* @param {{ module: SyncInitInput }} module - Passing `SyncInitInput` directly is deprecated.
*
* @returns {InitOutput}
*/
export function initSync(module: { module: SyncInitInput } | SyncInitInput): InitOutput;

/**
* If `module_or_path` is {RequestInfo} or {URL}, makes a request and
* for everything else, calls `WebAssembly.instantiate` directly.
*
* @param {{ module_or_path: InitInput | Promise<InitInput> }} module_or_path - Passing `InitInput` directly is deprecated.
*
* @returns {Promise<InitOutput>}
*/
export default function __wbg_init (module_or_path?: { module_or_path: InitInput | Promise<InitInput> } | InitInput | Promise<InitInput>): Promise<InitOutput>;
