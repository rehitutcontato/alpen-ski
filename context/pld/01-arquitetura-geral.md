# PLD 01 — Arquitetura Geral do Monorepo e Pipeline Unificado

## 1. Topologia do Repositório

**ALPEN** é organizado como um monorepo enxuto com separação estrita de responsabilidades por pasta raiz:

```text
ski/
├── package.json                  # Orquestrador raiz (dev, build, desktop:build, preview)
├── vercel.json                   # Roteamento estático + SPA fallbacks (/play/*, /downloads/*, /)
├── AGENTS.md                     # Contrato operacional e mapa vivo para agentes
├── README.md                     # Guia principal de produto, dev, build e deploy
├── context/                      # Visão, pesquisa, 8 PLDs e registro de ambiente
├── assets-3d/                    # Fontes .forma + exports .glb watertight (Forma-Pipe)
├── landing/                      # Landing Page scroll-driven (Vite + React 19 + TS + CSS)
├── game-web/                     # Simulador 3D WebGL (Vite + React 19 + TS + Three.js, base: './')
├── desktop/                      # Wrapper Windows Electron + electron-builder
├── scripts/
│   ├── build-all.mjs             # Compila landing/ + game-web/, monta dist/ e /downloads/
│   └── serve-dist.mjs            # Servidor HTTP zero-dependency na porta 4173 para QA/preview
└── dist/                         # Saída unificada de produção (gerada por build-all.mjs)
    ├── index.html                # Landing Page (/)
    ├── images/                   # Imagens Nano Banana 3 da Landing
    ├── play/                     # Build completo de game-web/ (/play/)
    │   ├── index.html
    │   ├── audio/*.mp3
    │   ├── models/*.glb
    │   └── images/*.png
    └── downloads/                # Binário Windows portátil + manifest.json
```

---

## 2. Contrato de Fronteiras entre Módulos

| Módulo | Stack Principal | Entrada / Saída | Regra de Isolamento |
| :--- | :--- | :--- | :--- |
| `assets-3d/` | Forma (`forma-3d` / MCP) | Scripts `.forma` → `exports/*.glb` | Todos os 10 `.glb` validados (`WT=ok NM=0`) e copiados para `game-web/public/models/` |
| `game-web/` | React 19, Vite, TS, Three.js, PeerJS, Lucide | `vite.config.ts` com `base: './'` → `game-web/dist/` | `base: './'` garante que o mesmo build funcione em `/play/` na web e via `file://` no Electron |
| `landing/` | React 19, Vite, TS, CSS Scroll-Driven | `landing/dist/` → raiz de `dist/` | Não depende de `three`; carrega `/downloads/manifest.json` dinamicamente |
| `desktop/` | Electron + `electron-builder` | Consome `game-web/dist` em `desktop/renderer` → `ALPEN-Windows-Portable.exe` (ou `.zip`) | `signAndEditExecutable: false` e `CSC_IDENTITY_AUTO_DISCOVERY=false` |
| `scripts/` | Node.js ESM (`fs`, `path`, `child_process`, `http`) | Gera `dist/` e serve `http://localhost:4173` | MIME types explícitos para `.glb`, `.mp3`, `.png`, `.exe`, `.zip`, `.json` |

---

## 3. Pipeline de Build Unificado (`scripts/build-all.mjs`)

1. Executa `npm run build` dentro de `landing/`.
2. Executa `npm run build` dentro de `game-web/`.
3. Limpa e recria `dist/` na raiz:
   - Copia `landing/dist/**` para `dist/`;
   - Copia `game-web/dist/**` para `dist/play/`;
   - Verifica artefatos produzidos em `desktop/app-dist/` ou `desktop/dist/` (`.exe` / `.zip`), copia para `dist/downloads/` e gera `dist/downloads/manifest.json` com nome de arquivo, tamanho em bytes e formato legível para o `<dialog>` da Landing Page.
4. O servidor local `scripts/serve-dist.mjs` expõe `dist/` em `http://127.0.0.1:4173` com encerramento limpo e *fallback* seguro sem mascarar 404 de assets binários (`.mp3`, `.glb`, `.png`, `.json`).

---

## 4. Orçamento de Performance e Estabilidade WebGL

Para manter `60 FPS` estáveis tanto no navegador desktop quanto em celulares em paisagem e no Electron:
- **Anti-Garbage Collection no Loop de Render:** Vetores `THREE.Vector3`, matrizes `THREE.Matrix4` e quaternions temporários são pré-alocados fora do *frame step* (`dt`).
- **Sem Render Targets `FloatType`:** O rastro de carving na neve é desenhado como uma fita 3D contínua aderida ao terreno (`SnowTrailAndParticles.ts`), evitando incompatibilidades de extensões WebGL em GPUs móveis ou integradas.
- **Presets Gráficos Dinâmicos (5 Níveis):**
  - *Ultra*, *Alto*, *Médio*, *Baixo*, *Anti-Lag / Potato* ajustam `devicePixelRatio`, distância de chunks ativos, densidade de partículas, sombras e contagem de instâncias de pinheiros.
- **Fallback Seguro de Modelos `.glb`:** `ModelLoader.ts` normaliza escala/pivô de cada `.glb` e provê malha procedural de contingência caso um asset falhe em ambiente restrito, evitando tela preta.
