# Motor de partículas próprio: como provar que ficou igual ao three.quarks

O jogo usava o three.quarks 0.18 para as partículas de Fogo, Gelo, Natureza, Almas e Água
(e da demo de classes). Agora usa `src/render/particulas.ts`, que refaz as mesmas contas no
recorte usado (esfera/cone/círculo, rajada e emissão contínua, gravidade, tamanho e cor na vida,
turbulência com o mesmo ruído, billboard e billboard esticado com os mesmos shaders), inclusive
as manias do quarks (o primeiro passo de um sistema anda duas vezes; a mesma ordem de `Math.random`).

O three.quarks ficou só como dependência de desenvolvimento, para estes testes.

## 1. Gravar sistemas reais do jogo

Com o jogo servido (`npm run build && npx vite preview`), defina `window.__qsLog = []` antes de carregar
e jogue (ou use um script Playwright). Cada sistema criado entra no vetor com as opções e o quadro
(`window.__qsT`). Salve como `{ log, cam }` em `tools/particulas/logs/<nome>.json` (pasta ignorada pelo git).

## 2. Igualdade numérica (Node)

```sh
npx esbuild tools/particulas/igualdade.ts --bundle --platform=node --format=esm --outfile=/tmp/igualdade.mjs
node /tmp/igualdade.mjs tools/particulas/logs/*.json   # aceita também arquivos só com o vetor
```

Roda cada sistema 4 s nos dois motores com o mesmo sorteio e compara posição, velocidade, tamanho
e cor de cada partícula em cada quadro. Resultado em 15/12/2026: 14 classes × 5 escolas, 5.360
sistemas, 18,8 milhões de partículas, nenhuma diferença acima de 0,00000012 (arredondamento
de float32 da cor, o mesmo que o quarks faz ao mandar para a GPU).

## 3. Lado a lado na tela

```sh
npx vite --port 5180
# abrir http://localhost:5180/tools/particulas/lado-a-lado.html?log=fogo-mago.json
```

Esquerda three.quarks, direita motor próprio, mesma câmera do jogo e mesmo sorteio. `window.__frame()`
avança um quadro. As 5 escolas saíram iguais pixel a pixel (vídeo em prints/motor-particulas no projeto).
