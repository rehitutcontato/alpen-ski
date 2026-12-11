# AGENTS.md — Contrato Operacional e Mapa Vivo do Repositório ALPEN

Este arquivo orienta qualquer agente ou desenvolvedor que atue no monorepo **ALPEN (*Parvus Originals*)** em `c:\Users\55199\Downloads\ski`.

---

## 1. Mapa de Propriedade e Fronteiras do Monorepo

| Diretório / Arquivo | Responsabilidade | Regras de Fronteira |
| :--- | :--- | :--- |
| `context/**`, `AGENTS.md`, `README.md` | Visão, pesquisa científica, 8 PLDs, registro de ambiente e guias | Documentação viva em PT-BR; manter sincronizada com scripts e rotas reais |
| `assets-3d/**` | Fontes `.forma` e exports `.glb` validados (`WT=ok NM=0`) | Origem canônica dos 10 modelos 3D copiados para `game-web/public/models/` |
| `game-web/**` | Simulador 3D WebGL (Vite + React 19 + TS + Three.js + PeerJS) | `vite.config.ts` DEVE manter `base: './'` (compatível com `/play/` e Electron `file://`) |
| `landing/**` | Landing Page scroll-driven ($300k aesthetic, CSS Scroll-Driven + `<dialog>`) | Não acoplar Three.js na landing; ler `/downloads/manifest.json` no modal Windows |
| `desktop/**` | Wrapper Windows (`electron` + `electron-builder`) | `signAndEditExecutable: false`; `game-web/dist` copiado para `desktop/renderer` |
| `scripts/**`, `package.json`, `vercel.json` | Orquestração de dev, build unificado `dist/`, build desktop e servidor QA | `scripts/build-all.mjs` monta `/` + `/play/` + `/downloads/` em `dist/` |

---

## 2. Contrato Arquitetural Obrigatório

1. **Persistência Win-Win Exclusivamente em `sessionStorage`:**
   - Pontos de Honra **nunca são descontados** ao desbloquear equipamentos ou trajes, nem ao sofrer *wipeouts*.
   - Não introduzir `localStorage` ou banco remoto obrigatório que quebre a filosofia *"Saiu, Perdeu"* nem login obrigatório no modo Online.
2. **Assets Binários Reais:**
   - **Áudios (`game-web/public/audio/`):** `carve-fast.mp3`, `spray-brake.mp3`, `snow-glide-slow.mp3`, `slope-crowd.mp3`, `lift-ambience.mp3`.
   - **Modelos 3D (`game-web/public/models/`):** `ski-carve.glb`, `snowboard.glb`, `splitboard.glb`, `hoverboard.glb`, `ski-pole.glb`, `alpine-pine.glb`, `slalom-gate.glb`, `training-cone.glb`, `alpine-bear.glb`, `chairlift-tower.glb`.
   - **Imagens (`landing/public/images/`):** `hero-pov-descent.png`, `scroll-resort-golden.png`, `scroll-night-headlamp.png`, `alpen-logo-mark.png` (com `alpen-logo-mark.png` e `hero-pov-descent.png` também em `game-web/public/images/`).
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
| **Documentação & PLD** | `context/` (12 arquivos), `AGENTS.md`, `README.md` — 14 docs em PT-BR sem placeholders | **Concluído** |
| **Infraestrutura & Scripts** | `package.json`, `vercel.json`, `.gitignore`, `scripts/*`, `desktop/*` + Git local (`main`) | **Concluído** |
| **Áudio Real** | 5 MP3 reais em `game-web/public/audio/` (`carve-fast`, `spray-brake`, `snow-glide-slow`, `slope-crowd`, `lift-ambience`) | **Concluído** |
| **Modelos 3D (Forma)** | 10 `.glb` watertight (`WT=ok NM=0 B=0`) em `assets-3d/exports/` e `game-web/public/models/` + 4 PNGs Nano Banana 3 | **Concluído** |
| **Landing Page** | `landing/` scroll-driven + `<dialog closedby="any">` + 4 imagens Nano Banana 3 compilada com 0 erros | **Concluído** |
| **Simulador 3D** | `game-web/` física ICE, biomas, 3 modos, P2P, Spotify, mobile landscape e `base: './'` (correções de HUD touch e `Esc` aplicadas) | **Concluído** |
| **Empacotamento & QA** | `ALPEN-Windows-Portable.exe` (86.5 MB via Electron), `dist/` unificado, 72/72 checks QA e QA live Desktop + Mobile Landscape aprovados | **Concluído** |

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
