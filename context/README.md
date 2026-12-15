# ALPEN — Base de Conhecimento e Documentação Técnica (`context/`)

> **Produto:** ALPEN (*Parvus Originals*)  
> **Escopo:** Simulador alpino de alta precisão em 3D (Browser `/play/` + Desktop Windows portátil + Landing Page scroll-driven)  
> **Estética:** Alumínio escovado anodizado, preto obsidiana fosco (`#07090D`), linhas metálicas ultrafinas (`1px`) e painéis *glass frost*.

---

## Mapa da Documentação

| Documento | Finalidade | Caminho |
| :--- | :--- | :--- |
| **Visão do Produto** | Proposta standalone, pilares, modos, estética, economia Win-Win e entrega dual | [`ideia.md`](./ideia.md) |
| **Pesquisa & Fundamentos** | Equações físicas de carving/arrasto, neuro-óptica, drills reais, marcas, chunking, Web Audio e Electron vs Tauri | [`pesquisa.md`](./pesquisa.md) |
| **PLD 01 — Arquitetura Geral** | Topologia do monorepo, fronteiras de pacotes, pipeline `build-all.mjs` e orçamento de performance | [`pld/01-arquitetura-geral.md`](./pld/01-arquitetura-geral.md) |
| **PLD 02 — Física, Carving & Câmera** | Motor `PhysicsEngine.ts`, equação ICE, rig POV/Chase `CameraAndPOVRig.ts` e VOR/FOV dinâmico | [`pld/02-fisica-carving-e-camera.md`](./pld/02-fisica-carving-e-camera.md) |
| **PLD 03 — Mundo Procedural & Desafios** | Ruído determinístico, Floating Origin, Chunk Pooling, 5 biomas, Vala Enorme e Ursos Alpinos | [`pld/03-mundo-procedural-biomas-e-desafios.md`](./pld/03-mundo-procedural-biomas-e-desafios.md) |
| **PLD 04 — Equipamentos, Marcas & Honra** | Catálogo de 12 equipamentos + 5 trajes de luxo, sistema Win-Win e persistência em `sessionStorage` | [`pld/04-equipamentos-marcas-e-progressao-winwin.md`](./pld/04-equipamentos-marcas-e-progressao-winwin.md) |
| **PLD 05 — Modos de Jogo & Multiplayer** | Tutorial, Ski Academy (6 missões), Competição P2P (PeerJS + `BroadcastChannel` + AI Ghosts) e Free Mode | [`pld/05-modos-de-jogo-e-multiplayer.md`](./pld/05-modos-de-jogo-e-multiplayer.md) |
| **PLD 06 — Áudio SFX & Spotify Sound Deck** | `AudioEngine.ts` com 5 MP3 reais modulados + `useSpotifyPlayer.ts` & `SpotifyDock.tsx` multi-estilo | [`pld/06-audio-sfx-e-spotify-house.md`](./pld/06-audio-sfx-e-spotify-house.md) |
| **PLD 07 — UI Luxo, Mobile & Landing** | HUD alumínio escovado, controles mobile landscape, CSS Scroll-Driven Animations e `<dialog>` nativo | [`pld/07-ui-luxo-mobile-e-landing.md`](./pld/07-ui-luxo-mobile-e-landing.md) |
| **PLD 08 — Desktop Windows & Deploy** | Empacotamento Electron portátil, fallback `.zip`, `vercel.json`, `serve-dist.mjs` e checklist de release | [`pld/08-desktop-windows-e-deploy.md`](./pld/08-desktop-windows-e-deploy.md) |
| **Auditoria Mobile & UX** | Estudo ergonômico touch, Obsidian Matte, previews 3D reais e QA multi-viewport | [`auditoria-revisao-mobile-ux.md`](./auditoria-revisao-mobile-ux.md) |
| **Auditoria iOS Tela Cheia** | PWA WebKit, guia iOS, Safe Areas, Wake Lock e mitigação Jetsam | [`auditoria-ios-tela-cheia.md`](./auditoria-ios-tela-cheia.md) |
| **Auditoria Spotify Sound Deck** | Diagnóstico de autoplay, isolamento DOM React 19 e catálogo 4 estilos / 6 playlists | [`auditoria-spotify.md`](./auditoria-spotify.md) |
| **Falhas, Permissões & Setup** | Diagnóstico claro entre código do jogo e CLIs/tokens externos ausentes no ambiente (`gh`, `vercel`, `cargo`, etc.) | [`falhas-e-correcoes.md`](./falhas-e-correcoes.md) |

---

## Princípios Inegociáveis do Projeto

1. **Zero Pay-to-Win (Honra Win-Win):** Pontos de Honra (*Honor Points*) **nunca são descontados**. O jogador acumula mérito por técnica, linhas limpas, saltos e manobras; cada marco desbloqueia equipamentos e trajes por dignidade esportiva.
2. **Sessão Efêmera Intencional ("Saiu, Perdeu"):** Toda persistência local roda estritamente em `sessionStorage` — cada sessão é uma jornada completa da base ao cume, com botão explícito **"Resetar Sessão"**.
3. **Entrega Dual Sem Atrito:** O mesmo núcleo 3D (`game-web/`) é servido em `/play/` na web (por trás da Landing Page scroll-driven em `/`) e empacotado nativamente em aplicativo portátil Windows (`desktop/`).
4. **Fidelidade Física e Sensorial:** Carving baseado em raio de *sidecut* e ângulo de borda, FOV dinâmico por velocidade, estabilização vestibular de horizonte (VOR), áudio real modulado em tempo real e trilha *House* integrada via Spotify.
