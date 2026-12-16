# Relicário

Jogo de mago em 3D low-poly, com câmera isométrica (45°), que roda no navegador. Suba torres de andares flutuantes, derrote esqueletos, resolva puzzles, vença o chefão de cada etapa e tome a relíquia dele. Se cair, recomeça do zero, mas a **Relíquia do Tempo** deixa você voltar 5 segundos e refazer a jogada.

**Jogar:** https://silveiralh.github.io/Relicario/

## Como funciona

- **Etapas temáticas**: Cripta Esquecida → Cemitério Assombrado → Forja Vulcânica → Abismo Glacial → Cidadela Astral. Depois da quinta, o ciclo recomeça mais difícil.
- **Andares que só sobem**, cada vez maiores, com mais monstros, espinhos e puzzles. Cada etapa começa um pouco mais fácil que o andar mais difícil da anterior.
- **Puzzles**: placas de pressão, placas contra o relógio, runas em sequência e cristais-alvo. A escada só abre com o andar limpo e o puzzle resolvido.
- **Chefões** usam a própria relíquia contra você. Ao vencer, a relíquia é sua:

| Chefão | Relíquia | Tecla | Efeito |
| --- | --- | --- | --- |
| (início) | Relíquia do Tempo | Q | Volta 5 segundos |
| Rei Esqueleto | Coroa de Ossos | E | Escudo por 3 s |
| Necromante | Lanterna Fantasma | Z | Teleporte curto |
| Senhor da Brasa | Coração de Brasa | R | Meteoros nos inimigos |
| Rainha do Gelo | Cristal Glacial | F | Congela os inimigos |
| Arquimago do Tempo | Ampulheta Partida | (passiva) | Relíquia do Tempo recarrega 2x mais rápido |

- **Checkpoints** a cada dois andares e ao fim de cada etapa: escolha 1 de 3 aprimoramentos.
- **Recorde** salvo no próprio navegador (sem login).
- **Conta e save** (opcional): entrar com o Google guarda o progresso na nuvem (Firebase, plano gratuito) e junta os saves de aparelhos diferentes. Sem conta, dá para copiar um código do save e colar em outro aparelho. As regras do banco estão em `firestore.rules`.
- **Jornada salva** no navegador (localStorage): o menu mostra "Continuar" e volta ao ponto onde você parou. Morreu, a jornada salva é apagada.
- **Escolas de magia** com 3 ataques básicos cada. O primeiro vem liberado; os outros saem com a maestria da escola (abates com ela). Cada ataque sobe de nível com o uso. A escola e o ataque escolhidos ficam lembrados. Troque no menu "Escola e ataques" ou na pausa.
- **Menu principal** com o mago 3D no centro, vestido com a roupa da escola escolhida.
- **Modo de teste** (provisório): todas as fases ficam abertas no mapa, e a tela da escola tem uma opção para liberar todos os ataques.

## Jogo em dupla (até 2 magos)

- No menu, **Criar sala** gera um código aleatório de 5 letras (ex.: `R6W3W`). O outro mago toca em **Entrar numa sala** e digita o código, ou abre o convite (`?sala=CODIGO`).
- Os dois entram na mesma dungeon (mesma semente), cada um com a própria escola, vida, cristais e cartas. Relíquias e pontuação são do time.
- Quem cai fica no chão: o parceiro reergue ficando ao lado por 2 segundos. Se os dois caírem, qualquer um pode usar a **Relíquia do Tempo** (Q) e o mundo todo volta 5 segundos.
- Em dupla o mundo não para: enquanto um escolhe carta ou abre o Grimório, fica protegido.
- Conexão direta entre os navegadores (WebRTC) com [PeerJS](https://peerjs.com) (MIT). O servidor público e gratuito do PeerJS só apresenta um navegador ao outro pelo código; não tem login nem custo. Quem cria a sala comanda a partida: se ele sair, a sala acaba.
- Teste local sem internet: rode um servidor `peer` (npm) e abra o jogo com `?peer=127.0.0.1:9000`.

## Controles

| Ação | Tecla |
| --- | --- |
| Mover | WASD ou setas |
| Raio Arcano | Botão esquerdo do mouse (segurar) |
| Nova Arcana | Espaço ou botão direito |
| Relíquias | Q, E, R, F, Z (X reservada) |
| Celular | joystick à esquerda, ataque e poderes à direita |
| Pausa | Esc |
| Voltar no tempo | Q (em dupla, vale para os dois) |

### Controle (PS5, PS4 ou Xbox)

Funciona direto no Chrome ou no Edge, por cabo USB ou Bluetooth. Conecte o controle, abra o jogo e aperte qualquer botão: aparece o aviso "Controle conectado" e as dicas da tela passam a mostrar os botões do seu controle.

| Ação | PlayStation | Xbox |
| --- | --- | --- |
| Andar | Analógico esquerdo ou direcional | igual |
| Mirar | Analógico direito (solto, mira sozinho) | igual |
| Ataque básico | R2 (segurar) | RT |
| Nova | L2 | LT |
| Golpes 1, 2, 3 e cura | ✕ □ △ ○ | A X Y B |
| Relíquias 1, 2, 3 | L1, R1, R3 | LB, RB, RS |
| Pausa | Options | Menu |
| Grimório | Create | View |
| Menus | direcional move, ✕ confirma, ○ volta | direcional, A, B |

Se o navegador não enxergar o controle (raro, mais comum no Firefox ou com Bluetooth antigo): use o Chrome/Edge, ou instale o DS4Windows (Windows) ou abra o Steam com o "Steam Input" ligado; o PS5 passa a aparecer como controle de Xbox e o jogo mostra os botões de Xbox. Em dupla, cada um usa o próprio controle no próprio navegador; com duas janelas no mesmo PC, clique numa janela e aperte um botão no controle dela, depois faça o mesmo na outra.

## Rodar no seu computador

Precisa do [Node.js](https://nodejs.org) 20 ou mais novo.

```bash
npm install
npm run dev
```

## Tecnologia (100% gratuita)

- [three.js](https://threejs.org) (MIT), TypeScript e [Vite](https://vite.dev)
- Modelos 3D [KayKit](https://kaylousberg.com) (CC0): Adventurers, Skeletons, Dungeon Remastered e Halloween Bits
- Sons sintetizados no navegador (WebAudio)
- Publicação automática no GitHub Pages a cada push na `main`

## Estrutura

```
src/
  config.ts        balanceamento (vida, dano, velocidade, monstros)
  progression.ts   etapas, temas, chefões, relíquias, dificuldade e aprimoramentos
  level.ts         geração dos andares (tamanho, obstáculos, espinhos, puzzles, escadas)
  state.ts         estado da partida (o que a Relíquia do Tempo salva)
  sim.ts           regras: movimento, magias, monstros, chefões, puzzles
  game.ts          laço principal, câmera, entrada e desenho 3D
  ui.ts            menus, mapa do mundo, HUD e telas
  render/          modelos, andares, personagens, partículas e relíquias
public/assets/     modelos .glb (KayKit, CC0)
```
