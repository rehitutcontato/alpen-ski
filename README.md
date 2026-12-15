# ALPEN — *Parvus Originals*

> **Simulador alpino de esqui e freeride em primeira pessoa com física real de carving, mundo procedural infinito, progressão Win-Win por Honra, multiplayer P2P e trilha House via Spotify.**

---

## Visão Geral

**ALPEN** combina uma **Landing Page cinematográfica scroll-driven** (`/`) com um **simulador 3D em Three.js** (`/play/`) e um **aplicativo portátil para Windows** (`desktop/`), todos unificados por uma estética minimalista de luxo em alumínio escovado e preto obsidiana fosco (`#07090D`).

### Destaques do Produto
- **3 Modos Jogáveis:**
  - **Aprendizado (*Ski Academy*):** 6 missões progressivas (*Cunha/Pizza*, *Slalom de 10 Cones*, *Carving Paralelo > 28°*, *Hockey Stop na Zona*, *Slalom Competitivo de 14 Portões* e *Park Air & Manobras*).
  - **Competição & Online:** Entrada apenas por nome (*sem cadastro*), 3 sub-eventos (*Slalom Cronometrado*, *Freestyle Trick Jam*, *Endless Score Attack*), salas WebRTC via **PeerJS**, sincronização local via `BroadcastChannel` e **AI Alpine Rival Ghosts**.
  - **Free Mode (*Endless*):** Escolha livre entre 4 atmosferas (*Dia*, *Entardecer*, *Noite Iluminada*, *Noite Tenebrosa*) e 3 climas (*Sol*, *Neve Firme*, *Nevasca*).
- **Física & Imersão POV:** Equação ideal de carving ($R = R_{sc}\cos\phi$), atrito dinâmico de neve, arrasto aerodinâmico com *tuck* (`Shift`), flutuação em *powder*, FOV dinâmico (`72° → 104°`), estabilização VOR do horizonte e câmera POV com pernas, equipamento `.glb` e bastões animados (`C` alterna para 3ª pessoa).
- **Mundo Procedural Infinito & Ameaças:** Geração determinística com *Chunk Pooling*, *InstancedMesh* para florestas e *Floating Origin* (`1024 m`). Inclui **Vala Enorme** (fenda glacial letal se abordada devagar; `+400 Honra` ao cruzar em velocidade/Ollie) e **Ursos Alpinos** patrulhando cristas (`+500 Honra` por *near-miss*).
- **Armory Win-Win:** 12 equipamentos reais e experimentais (*Atomic*, *Stöckli*, *Zai*, *Burton*, *Jones* e *Hover-Skis ALPEN/Parvus*) + 5 trajes de luxo (*Montec*, *Arc'teryx*, *Bogner*, *Moncler*). **Pontos de Honra nunca são descontados.**
- **Áudio Real & Spotify House:** 5 gravações MP3 moduladas via Web Audio API pela velocidade e borda + player acoplável *Spotify Embed iFrame API* (com OAuth PKCE opcional).
- **Mobile Landscape:** Convite de rotação para paisagem, `screen.orientation.lock('landscape')` e controles ergonômicos bilaterais de polegar.
- **Persistência Local no Dispositivo (`IndexedDB`):** Dados, pranchas, trajes, honra e histórico das últimas 50 descidas salvos localmente via `alpen_player_db` (IndexedDB + cache síncrono local, sem login), com botão **"Apagar progresso"** protegido por confirmação em 2 cliques.

---

## Estrutura do Repositório

```text
ski/
├── context/          # Visão, pesquisa científica, 8 PLDs e falhas-e-correcoes.md
├── assets-3d/        # Fontes Forma (.forma) e modelos 3D .glb watertight
├── game-web/         # Simulador 3D (Vite + React 19 + TS + Three.js + PeerJS)
├── landing/          # Landing Page scroll-driven (Vite + React 19 + TS + CSS)
├── desktop/          # Empacotamento Windows (Electron + electron-builder)
├── scripts/          # dev.mjs, build-all.mjs, build-desktop.mjs, serve-dist.mjs
├── dist/             # Build unificado (/ + /play/ + /downloads/)
├── package.json      # Scripts globais do monorepo
├── vercel.json       # Configuração de deploy estático + SPA fallbacks
└── AGENTS.md         # Contrato técnico e mapa vivo para agentes
```

---

## Desenvolvimento, Build e Deploy Local

> **Pré-requisito:** Node.js 18+ e `npm` instalados.

### 1. Instalar dependências dos módulos
```powershell
npm --prefix landing install
npm --prefix game-web install
npm run desktop:install
```

### 2. Rodar em modo desenvolvimento
```powershell
npm run dev
```

### 3. Gerar build unificado (`dist/`) e testar localmente
```powershell
npm run build
npm run preview
```
Acesse no navegador:
- **Landing Page:** `http://127.0.0.1:4173/`
- **Jogo Web (/play/):** `http://127.0.0.1:4173/play/`
- **Manifesto de Download Windows:** `http://127.0.0.1:4173/downloads/manifest.json`

### 4. Gerar pacote Windows portátil (`desktop/`)
```powershell
npm run desktop:build
npm run build
```

### 5. Deploy em produção (Vercel)
```powershell
npx vercel login
npx vercel --prod
```

---

## Documentação Completa

Consulte o índice completo em [`context/README.md`](./context/README.md), a visão de produto em [`context/ideia.md`](./context/ideia.md), os fundamentos físicos/técnicos em [`context/pesquisa.md`](./context/pesquisa.md) e as notas de permissões/CLIs externas em [`context/falhas-e-correcoes.md`](./context/falhas-e-correcoes.md).
