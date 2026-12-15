# AGENTS.md — Contrato Operacional e Mapa Vivo do Repositório ALPEN

Este arquivo orienta qualquer agente ou desenvolvedor que atue no monorepo **ALPEN (*Parvus Originals*)** em `c:\Users\55199\Downloads\ski`.

---

## 1. Mapa de Propriedade e Fronteiras do Monorepo

| Diretório / Arquivo | Responsabilidade | Regras de Fronteira |
| :--- | :--- | :--- |
| `context/**`, `AGENTS.md`, `README.md` | Visão, pesquisa científica, 8 PLDs, registro de ambiente e guias | Documentação viva em PT-BR; manter sincronizada com scripts e rotas reais |
| `assets-3d/**` | Fontes `.forma` e exports `.glb` validados (`WT=ok NM=0`) | Origem canônica dos 17 modelos 3D copiados para `game-web/public/models/` |
| `game-web/**` | Simulador 3D WebGL (Vite + React 19 + TS + Three.js + PeerJS) | `vite.config.ts` DEVE manter `base: './'` (compatível com `/play/` e Electron `file://`) |
| `landing/**` | Landing Page scroll-driven ($300k aesthetic, CSS Scroll-Driven + `<dialog>`) | Não acoplar Three.js na landing; ler `/downloads/manifest.json` no modal Windows |
| `desktop/**` | Wrapper Windows (`electron` + `electron-builder`) | `signAndEditExecutable: false`; `game-web/dist` copiado para `desktop/renderer` |
| `scripts/**`, `package.json`, `vercel.json` | Orquestração de dev, build unificado `dist/`, build desktop e servidor QA | `scripts/build-all.mjs` monta `/` + `/play/` + `/downloads/` em `dist/` |

---

## 2. Contrato Arquitetural Obrigatório

1. **Persistência Win-Win Local no Dispositivo (`IndexedDB` + cache local):**
   - Dados do jogador, equipamentos, trajes, honra e histórico de descidas são salvos localmente no dispositivo via banco `alpen_player_db` (IndexedDB) com espelho síncrono `alpen_player_v1` (`localStorage`), mantendo migração automática de sessões legadas (`alpen_session_v1`).
   - Pontos de Honra **nunca são descontados** ao desbloquear equipamentos ou trajes, nem ao sofrer *wipeouts*. Sem login nem banco remoto obrigatório no modo Online.
2. **Assets Binários Reais:**
   - **Áudios (`game-web/public/audio/`):** `carve-fast.mp3`, `spray-brake.mp3`, `snow-glide-slow.mp3`, `slope-crowd.mp3`, `lift-ambience.mp3`.
   - **Modelos 3D (`game-web/public/models/`):** `ski-carve.glb`, `snowboard.glb`, `splitboard.glb`, `hoverboard.glb`, `twin-jet.glb`, `snowskate.glb`, `monoski.glb`, `jump-skis.glb`, `saw-board.glb`, `ice-skates.glb`, `roller-jet.glb`, `ski-pole.glb`, `alpine-pine.glb`, `slalom-gate.glb`, `training-cone.glb`, `alpine-bear.glb`, `chairlift-tower.glb`.
   - **Imagens (`landing/public/images/`):** `hero-pov-descent.png`, `scroll-resort-golden.png`, `scroll-night-headlamp.png`, `alpen-logo-mark.png` (com `alpen-logo-mark.png` e `hero-pov-descent.png` em `game-web/public/images/`, mais 11 capturas 3D em `game-web/public/images/previews/*.jpg` para mapas, atmosferas e modos).
3. **Acessibilidade de `<dialog>` na Landing:**
   - Usar `<dialog id="download-dialog" closedby="any">` via `showModal()`.
   - Proibido adicionar `role="dialog"`, `aria-modal="true"` ou travar `body` com `overflow: hidden`.
   - Usar `overscroll-behavior: contain` e isolar `display` em `dialog[open]`.
4. **Roteamento Dual Web + Desktop:**
   - Na web, `/` serve `landing/dist`, `/play/` serve `game-web/dist`, e `/downloads/` serve o pacote Windows + `manifest.json`.
   - No desktop, `desktop/main.cjs` carrega `renderer/index.html` com `base: './'` preservado.

---

## 3. Status Tracker das Frentes

| Frente | Escopo | Status Atual |
| :--- | :--- | :--- |
| **Documentação & PLD** | `context/` (13 arquivos incl. `plano-upgrade-4k.md`), `AGENTS.md`, `README.md` + `.agents/skills/` (3 skills ALPEN) | **Concluído** |
| **Infraestrutura & Scripts** | `package.json`, `vercel.json`, `.gitignore`, `scripts/*`, `desktop/*` + Git local (`main`) | **Concluído** |
| **Áudio Real** | 5 MP3 reais em `game-web/public/audio/` + foley/vento/grind procedural Web Audio | **Concluído** |
| **Modelos 3D (Forma)** | 17 `.glb` watertight (`WT=ok NM=0 B=0`) em `assets-3d/exports/` e `game-web/public/models/` + topsheets PBR `clearcoat` | **Concluído** |
| **Landing Page** | `landing/` scroll-driven + `<dialog closedby="any">` + 4 imagens Nano Banana 3 compilada com 0 erros | **Concluído** |
| **Simulador 3D** | `game-web/` 6 tiers (`ultra4k`..`potato`, GPU baking 1024px, Sky IBL, MSAA 4x, SSS, Soft Particles, `baixo` i5 3ª gen), pistas variadas (curvas, subidas, zigzags) + park jibs (rails/funboxes/troncos, grind, flips, combo 1x–8x, gamepad e Carve Touch Pad) | **Concluído** |
| **Empacotamento & QA** | `dist/` unificado (`/` + `/play/` + `/downloads/`), build `tsc -b && vite build` 0 erros e QA Chromium Desktop (`Ultra 4K` + `Baixo`) + Mobile Landscape (`844×390`) aprovados com 0 erros HTTP/GLSL | **Concluído** |
| **Revisão Mobile e UX** | Alinhamento Obsidian Matte (`#101010` + `#9cd6f5`, `Faculty Glyphic` + `Inter`) entre `landing/` e `game-web/`, Carve Pad livre + arco ergonômico de 4 slots sem sobreposições, 5 setores iniciais com 11 previews 3D reais (`startSector`), retrato não bloqueante e drawer mobile na landing validados via Playwright (`1440×900`, `390×844`, `844×390`, `667×375`, `1024×768`) em [auditoria-revisao-mobile-ux.md](context/auditoria-revisao-mobile-ux.md) | **Concluído** |
| **Atualização iOS (Tela Cheia & Jogabilidade)** | Manifestos PWA + `apple-touch-icon` (`180×180`), `apple-mobile-web-app-*`, utilitário `iosPlatform.ts` (Safari, Chrome `CriOS`, Google App `GSA`, iPadOS `webkitRequestFullscreen`, standalone), modal guia iOS (`z-index` acima do guard + HUD compacta + auto-resume), `--app-height` + `ResizeObserver` + `orientationchange`, inputs `16px`, guard de toque/pinça/Wake Lock, `AudioEngine` `interrupted` + `audioSession`, proteções WebKit/Jetsam (`alto` no iPhone, MSAA `<= 2`, `UnsignedIntType` depth, `webglcontextlost`) e FOV em retrato validados 27/27 em WebKit + Chromium em [auditoria-ios-tela-cheia.md](context/auditoria-ios-tela-cheia.md) | **Concluído** |
| **Sound Deck Multi-Estilo (Full-Track)** | Diagnóstico do limite de prévia de 30s no Spotify Embed e reconstrução com `useYouTubePlayer.ts` + espelho de 86 faixas completas em `spotifyCatalog.ts` (`Deep House` Kerri Chandler Radio, `House`, `Funk`, `Hoodtrap`), fila `Prev`/`Next`/`Shuffle`/Tracklist, controle de volume `audio.music`, proteção Referer anti-Error 153 (`index.html`, `vercel.json`, `serve-dist.mjs`, `desktop/main.cjs`), links YouTube + Spotify e QA Chromium + WebKit em [auditoria-spotify.md](context/auditoria-spotify.md) | **Concluído** |
| **Arsenal 3D & ALPEN Originals** | 10 equipamentos originais (curva Win-Win até `100.000` HP no Twin-Jet), 7 novos `.glb` Forma + topsheets PBR dedicados, 10 habilidades na física/HUD/touch (tecla `G` e botão touch acima do Carve Pad), visualizadores 3D interativos 360° (`GearViewer3D.tsx` + `ApparelViewer3D.tsx` para roupas de Alta Costura) e QA Playwright Desktop (`1440×900`) + Mobile Landscape (`844×390`) aprovados com 0 erros e 0 sobreposições | **Concluído** |
| **Banco Local no Dispositivo (`IndexedDB`)** | Persistência durável de perfil, honra, equipamentos/trajes desbloqueados e últimas 50 descidas em `playerDb.ts` (`alpen_player_db`) com espelho síncrono `alpen_player_v1`, hidratação em background, reset com confirmação em 2 cliques e QA Playwright (reinício completo + restauração via IndexedDB) | **Concluído** |

---

## 4. Comandos Oficiais (Windows PowerShell)

```powershell
# Desenvolvimento simultâneo (conforme scripts/dev.mjs)
npm run dev

# Build unificado de produção (landing -> dist/, game-web -> dist/play/, downloads -> dist/downloads/)
npm run build

# Preview local do dist/ unificado na porta 4173
npm run preview

# Instalação e build do wrapper desktop Windows (Electron)
npm run desktop:install
npm run desktop:build
```
