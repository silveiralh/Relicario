# Créditos

- Jogo em dupla: [PeerJS](https://peerjs.com) (MIT), conexão direta entre navegadores via WebRTC.
- Motor 3D: [three.js](https://threejs.org) (MIT). O protótipo 2D usava [Phaser](https://phaser.io) (MIT).
- Modelos 3D: [KayKit](https://kaylousberg.com) de Kay Lousberg, licença CC0 (domínio público): Adventurers 1.0, Skeletons 1.0, Dungeon Remastered 1.0 e Halloween Bits 1.0.
- Efeitos sonoros: sintetizados no próprio jogo (WebAudio).
- Fontes: [Inter](https://rsms.me/inter/) e [Cinzel](https://fonts.google.com/specimen/Cinzel), licença SIL Open Font License, servidas pelo próprio jogo via Fontsource.
- Ícones: [game-icons.net](https://game-icons.net), licença CC BY 3.0, de Lorc, Delapouite e demais autores listados no site.
- Texturas dos efeitos de magia (`public/assets/fx`): Particle Pack da [Kenney](https://kenney.nl), CC0.

## Peças escolhidas (catálogo, dezembro de 2026)

Todas CC0 (domínio público):
- KayKit (Kay Lousberg): Dungeon Remastered, Halloween Bits, Adventurers 2.0, Skeletons, Mystery Monthly (Caveman, Orc Brute, Marksman, Monstrosity), Character Animations, Resource Bits, Forest Nature, Medieval Hexagon, City Builder Bits, Space Base Bits.
- Kenney (kenney.nl): Graveyard Kit, Fantasy Town Kit, Platformer Kit, Mini Dungeon, Modular Cave, Hexagon Kit, Nature Kit.
- Quaternius: Ultimate Stylized Nature (árvores secas e flores) e Ultimate Monsters (Orc e Demônio, via 511action/descent-3d-assets, CC0).
- KayKit Forest Nature Pack (árvores, arbustos e pedras do Bosque do Luar).

Os arquivos em `public/assets` com prefixo de código (por exemplo `kd246_wall`) seguem o código do catálogo.

- three.quarks (MIT, Alchemist0823): o motor de partículas próprio (src/render/particulas.ts) refaz as contas dele, e o ruído simplex 4D (src/render/ruido4d.ts) foi copiado do quarks.core. Fica só como dependência de desenvolvimento, para os testes de igualdade.
- Tridente: KayKit Fantasy Weapons Bits (CC0).
