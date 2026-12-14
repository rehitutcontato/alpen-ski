# Auditoria Técnica e Estudo Ergonômico — Revisão Mobile e UX (ALPEN)

Documento de referência da atualização **Revisão Mobile e UX** aplicada ao simulador 3D (`game-web/`) e à landing page (`landing/`), consolidando os problemas diagnosticados, a engenharia de interface adotada e a validação automatizada multi-viewport.

---

## 1. Diagnóstico da Auditoria (Antes vs. Depois)

| Área Auditada | Problema Encontrado | Solução Implementada |
| :--- | :--- | :--- |
| **Controles Mobile (Sobreposição)** | Botões `IMPULSO` e `FREIO` empilhados diretamente acima do pad `CARVE`, gerando toques acidentais e obstruindo o quadrante inferior esquerdo. | Pad analógico `CARVE` isolado e desobstruído à esquerda; ações `OLLIE`, `FREIO`, `IMPULSO` e `TUCK` realocadas para arco ergonômico à direita. |
| **Explosão de Botões no Ar** | A transição para o ar expandia a HUD para 7 botões extras simultâneos, quebrando a memória muscular e invadindo o centro da pista. | Arco direito fixo com **4 slots contextuais** que se adaptam sem alterar posições entre **Chão**, **Grind** e **Ar**. |
| **Falsos Travamentos de Toque** | Uso de `onPointerLeave` soltava botões em micro-deslizes ou travava comandos presos ao perder foco da aba. | Adoção de `setPointerCapture` e `onLostPointerCapture` em `TouchHoldButton`, com reset global em `window.blur`, `visibilitychange` e transição para o ar. |
| **Bloqueio Agressivo em Retrato** | `PortraitRotateGuard` bloqueava todo o `game-web/` em retrato, impedindo escolher mapa, áudio ou gráficos com o aparelho em pé. | Guarda restrita à descida ativa (`activeRun`), oferecendo botão explícito **"Continuar em retrato"** como alternativa ao giro para paisagem. |
| **Divergência Visual ("Slop" / Baixo Contraste)** | O simulador destoava da estética da landing, exibia botão destrutivo vermelho no cabeçalho, textos claros translúcidos ilegíveis sobre neve e jargão técnico aberto no modal de configurações. | Unificação com o sistema **Obsidian Matte** (`#101010`), **Glacial Ice** (`#9cd6f5`), botões perolados **Warm-Ice** (`.alpen-btn-primary`), tipografia `Faculty Glyphic` + `Inter`, superfícies táteis `rgba(16, 22, 27, 0.9)` com bordas nítidas e texto `0.61rem` em viewports compactas. |
| **Seleção de Mapas Sem Referência Visual** | O Hub de mapas e atmosferas não mostrava como era a pista dentro do motor 3D e não permitia iniciar direto em setores avançados. | Inclusão de **11 capturas 3D reais** em `game-web/public/images/previews/*.jpg` e suporte nativo de motor para **5 setores iniciais** (`startSector` / `MountainSectorId`). |
| **Responsividade de Topo e Landing** | Em `390px`, o cabeçalho do jogo sofria overflow horizontal e a navbar da landing não tinha menu drawer dedicado. | `TopCommandBar` oculta `.brand-lockup__word` abaixo de `460px`, `.nav-label` abaixo de `720px` e pill de loadout abaixo de `920px`; `landing/` ganhou menu drawer responsivo (`<= 780px`) com botão `40×40px` e fechamento por `Escape`. |

---

## 2. Estudo Ergonômico e de Jogabilidade Mobile

### Princípios Aplicados (Lei de Fitts & Zonas Naturais de Polegar)
1. **Separação Bilateral Estrita:**
   - **Polegar Esquerdo (`.carve-pad`):** dedicado exclusivamente ao eixo analógico contínuo de direção horizontal, mantendo altura livre acima do pad para não bloquear a leitura da próxima curva ou obstáculo.
   - **Polegar Direito (Arco de 4 Slots):** posicionado no arco natural de extensão do polegar direito com alvos mínimos `>= 44×44px` e espaçamento entre botões `>= 10px`.
2. **Mapeamento Contextual dos 4 Slots (Memória Muscular Invariável):**
   - **Slot 1 (Âncora inferior direita):** `OLLIE` (Chão) → `POP` (Grind) → `GRAB` com rotação de ciclo `Indy` / `Mute` / `Method` (Ar).
   - **Slot 2 (Inferior interno):** `FREIO` (Chão) → `SPIN` esquerda (Ar).
   - **Slot 3 (Superior interno):** `IMPULSO` (Chão) → `SPIN` direita (Ar).
   - **Slot 4 (Superior externo):** `TUCK` (Chão) → `PRESS` (Grind) → `FLIP` (Ar).
3. **Limpeza de HUD e Performance GPU:**
   - Removido o botão duplicado `CAM` dos controles táteis (mantido apenas `POV` no topo).
   - Substituída a barra inferior de telemetria em dispositivos touch por um cluster compacto no topo esquerdo, concentrando alertas em uma única faixa abaixo do cabeçalho.
   - `backdrop-filter` desligado sobre o canvas WebGL ativo para evitar stalls de *GPU readback* em GPUs móveis e integradas, respeitando `@media (prefers-reduced-motion: reduce)`.
   - `SpotifyDock` ocultado quando `showTouchControls` está ativo para evitar sobreposição com os gatilhos direitos.

---

## 3. Setores Jogáveis e Previews 3D Reais

Os 5 setores de montanha agora permitem iniciar imediatamente em trechos distintos via `MountainSectorId` em `ProceduralWorld.ts` e `PhysicsEngine.ts` (ancorando portas, arcos, olhos noturnos e distância acumulada em relação a `originZ = -startDist`):

| Setor (`MountainSectorId`) | Início (`startDist`) | Preview Real |
| :--- | :--- | :--- |
| `resort` (`Resort Piste`) | `0 m` | `./images/previews/map-resort.jpg` |
| `zigzag` (`Zigzag Forest`) | `470 m` | `./images/previews/map-zigzag.jpg` |
| `park` (`Freestyle Park`) | `960 m` | `./images/previews/map-park.jpg` |
| `glacier` (`Glacier Crevasse`) | `1450 m` | `./images/previews/map-glacier.jpg` |
| `ridge` (`Bear Ridge`) | `1830 m` | `./images/previews/map-ridge.jpg` |

Além dos setores, o diretório `game-web/public/images/previews/` entrega previews reais para as 4 atmosferas (`atmo-dia.jpg`, `atmo-entardecer.jpg`, `atmo-noite-iluminada.jpg`, `atmo-noite-tenebrosa.jpg`) e modos dedicados (`mode-academy.jpg`, `mode-competition.jpg`).

---

## 4. Matriz de Verificação QA Multi-Viewport

Validação executada sobre o build unificado (`npm run build` com `tsc -b && vite build` em `landing/` e `game-web/`, zero erros) servido por `node scripts/serve-dist.mjs` via Playwright/Chromium:

| Cenário & Viewport | Critério Verificado | Resultado Observado |
| :--- | :--- | :--- |
| **Landing Desktop** (`1440×900`) | Renderização, contraste, CTAs e seções | **PASS** (0 erros) |
| **Landing Mobile Retrato** (`390×844`) | Drawer mobile `40×40px`, `Escape`, quebra limpa de chips | **PASS** (0 erros) |
| **Hub Free Mode** (`Desktop`) | Carregamento das 11 imagens de preview (`naturalWidth > 0`) | **PASS** (11/11 imagens carregadas) |
| **Hub Academy & Competition** (`Desktop`) | Previews dedicados e inputs/leaderboard sem quebras | **PASS** (2/2 Academy; 5/5 Competition) |
| **Hub + Descida Ativa** (`1440×900`) | Início de descida, HUD Obsidian, modal de configurações | **PASS** (0 erros) |
| **Game Hub Retrato** (`390×844`) | Navegação sem bloqueio e `0px` de overflow horizontal | **PASS** (não bloqueado, 0 overflow) |
| **Mobile Landscape Chão** (`844×390`) | 5 alvos `>= 44px`, gap arco `>= 10px`, 0 sobreposições | **PASS** (corredor central `487.5px`, 0 overlaps) |
| **Multi-Touch Simultâneo** (`844×390`) | `CARVE` esquerda + `IMPULSO` simultâneos e soltura limpa | **PASS** (`steer=-71`, `speedMid=25 km/h`, release limpo) |
| **Mobile Landscape no Ar** (`844×390`) | Mesmo layout de 4 slots no ar sem explosão de botões | **PASS** (corredor central `487.5px`, 0 overlaps) |
| **Compact Mobile Landscape** (`667×375`) | Alvos `>= 44px`, textos íntegros (`IMPULSO`, `OLLIE`, `TUCK`), 0 sobreposições | **PASS** (corredor central `349.0px`, 0 overlaps) |
| **Tablet** (`1024×768`) | Responsividade intermediária do Hub e cabeçalho | **PASS** (0 erros) |

Inspeção visual pós-build nas capturas `qa-play-mobile-844-grounded.png`, `qa-play-mobile-844-airborne.png` e `qa-play-mobile-667-grounded.png` confirmou contraste elevado dos botões sobre a neve clara, ausência total de recortes de texto e centro de visão 100% livre.
