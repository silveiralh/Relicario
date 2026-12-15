# Protótipo: partículas em Rust/WASM, TypeScript e GPU

Estudo isolado. **Não muda nada no jogo** (o `npm run build` do jogo não enxerga esta pasta).

O mesmo efeito (rajadas de fagulhas de fogo, 12 por segundo, com gravidade, arrasto, tremor,
cor e tamanho ao longo da vida) feito de cinco jeitos:

| Motor | O que faz por quadro |
|---|---|
| `quarks` | igual ao jogo hoje: um `ParticleSystem` novo do three.quarks por rajada (como `QS()` em `src/render/waterfx.ts`) |
| `js` | simulação em TypeScript com vetores planos (SoA) e um único `InstancedBufferGeometry` |
| `wasm` | a mesma simulação em Rust (`rust/src/lib.rs`), escrevendo direto na memória que o three.js envia à GPU (sem cópia) |
| `wasm-simd` | idem, com SIMD de 128 bits (4 partículas por instrução) |
| `gpu` | nenhuma simulação: o vertex shader calcula a posição pela fórmula; a CPU só escreve a rajada nova |

## Rodar

```sh
npx vite -c prototipos/particulas/vite.config.ts          # abre a bancada no navegador
npx vite build -c prototipos/particulas/vite.config.ts    # gera prototipos/particulas/dist
```

Recompilar o Rust (só se mexer em `rust/src/lib.rs`; os `.wasm` já vêm prontos em `pkg/`, `pkg-simd/` e `src/wasm64.ts`):

```sh
rustup target add wasm32-unknown-unknown
cargo install wasm-bindgen-cli --version 0.2.100
./prototipos/particulas/rust/build.sh
```

## Medir

- `medicao/prototipo.cjs`: cada motor com 2 mil, 10 mil, 40 mil e 100 mil partículas vivas, passos fixos de 1/60 s (Playwright). `'{"cpu":4}'` imita a CPU de um celular.
- `medicao/jogo.cjs`: o jogo de verdade na sala de treino, Mago soltando Nova + chuva da escola + muralha + projétil sem parar, separando o tempo de cada parte.
- `medicao/alocacoes.cjs`: quem gera lixo de memória (GC) durante a luta.
- Resultados brutos em `medicao/*.jsonl`.

## Resultado (simulação, ms por quadro, CPU 4× mais lenta como num celular)

| Vivas | quarks | TypeScript | Rust/WASM | Rust + SIMD | GPU |
|---:|---:|---:|---:|---:|---:|
| 2 mil | 2,16 | 0,23 | 0,05 | 0,10 | 0,09 |
| 10 mil | 11,20 | 1,54 | 0,51 | 0,14 | 0,24 |
| 40 mil | 71,23 | 5,30 | 1,76 | 0,61 | 0,95 |
| 100 mil | — | 15,80 | 4,51 | 3,02 | 2,71 |

Com 40 mil partículas, os motores de CPU ainda enviam ~800 KB por quadro para a GPU (e isso travou a GPU
de software em ~20 ms por quadro); o motor `gpu` envia só as rajadas novas (0,24 ms).

O jogo hoje tem no pico ~560 partículas do quarks e ~600 do `SpellFx`: nessa escala a simulação custa
0,2 a 1,1 ms por quadro no celular simulado. O relatório completo explica onde está o resto do tempo.
