# PLD 07 — UI de Luxo, Mobile Landscape e Landing Page Scroll-Driven

## 1. Interface In-Game (`game-web/`) — Obsidian Matte & Glacial Ice

- **Alinhamento Visual com a Landing:** Sistema visual baseado em **Obsidian Matte** (`#101010`), acento **Glacial Ice** (`#9cd6f5`), botões primários **Warm-Ice Pearlescent** (`.alpen-btn-primary`), grids arquiteturais (`.arch-frame`, `.arch-grid-*`) e tipografia **`Faculty Glyphic` + `Inter`** com `tabular-nums`.
- **HUD Minimalista:** Posicionado nas bordas periféricas para deixar o centro da pista 100% livre, com faixa única de alertas priorizados abaixo da barra superior.
  - **Desktop:** Telemetria inferior dedicada com dial G-Force em SVG; canto superior direito com badge de FPS, Pausa, Áudio, `SpotifyDock` e câmera (`POV`).
  - **Mobile / Touch:** Cluster compacto de telemetria no canto superior esquerdo (removendo a barra inferior em touch) e `SpotifyDock` oculto quando `showTouchControls` está ativo. `backdrop-filter` desligado sobre o canvas WebGL para evitar gargalos de *GPU readback*.
- **Hub, Setores Visuais & Configurações (`ModeSelectHub`, `TopCommandBar`, `SettingsModal`, `ArmoryDrawer`):**
  - Abertura padrão no **Free Mode**, com cartões visuais dos **5 setores iniciais jogáveis** (`resort`, `zigzag`, `park`, `glacier`, `ridge` via `MountainSectorId` / `startSector`), **4 atmosferas** e cartões de **Academy** / **Competition** exibindo **11 capturas 3D reais** (`./images/previews/*.jpg`).
  - Cabeçalho responsivo sem ação destrutiva no topo (`<= 460px` oculta `.brand-lockup__word`, `< 720px` oculta `.nav-label`, `< 920px` oculta pill de loadout) e `SettingsModal` com 6 presets gráficos + especificações técnicas recolhidas em `<details>`. Persistência Win-Win mantida exclusivamente em `sessionStorage`.

---

## 2. Experiência Mobile Landscape & Ergonomia Bilateral

Para garantir jogabilidade confortável em smartphones sem obstruir o centro nem quebrar a memória muscular:
1. **Orientação Retrato Não Bloqueante:** O Hub e todas as configurações funcionam livremente em retrato (`390×844` sem bloqueio). Durante a descida ativa (`activeRun`) em retrato, `PortraitRotateGuard` convida a girar para paisagem com botões **"Tela Cheia & Girar"** (`requestFullscreen()` + `screen.orientation.lock('landscape')` com *fallback*) e **"Continuar em retrato"**.
2. **Layout Responsivo Seguro & Lei de Fitts:** Uso rigoroso de `100dvw` / `100dvh`, `env(safe-area-inset-*)`, alvos mínimos `>= 44×44px` e espaçamento mínimo `>= 10px` entre botões do arco direito.
3. **Controles Bilaterais de Polegar (`MobileTouchControls`):**
   - **Polegar Esquerdo (`.carve-pad`):** Pad analógico horizontal contínuo e totalmente livre de botões empilhados acima dele.
   - **Polegar Direito (Arco Contextual de 4 Slots Fixos):** Mantém exatamente os mesmos 4 slots entre Chão / Grind / Ar (sem explosão de botões no ar), com superfícies opacas de alto contraste (`rgba(16, 22, 27, 0.9)`): **Slot 1** (`OLLIE` / `POP` / `GRAB` ciclando Indy, Mute, Method), **Slot 2** (`FREIO` / `SPIN`), **Slot 3** (`IMPULSO` / `SPIN`) e **Slot 4** (`TUCK` / `PRESS` / `FLIP`).
   - Botões `TouchHoldButton` utilizam `setPointerCapture` / `onLostPointerCapture` (sem soltura por `onPointerLeave`) com reset global em `window.blur`, `visibilitychange` e transição aérea. Botão duplicado `CAM` removido dos controles táteis.

---

## 3. Landing Page Obsidian Scroll-Driven (`landing/`)

Construída em Vite + React 19 + TypeScript + CSS moderno (**`Faculty Glyphic` + `Inter`**, Obsidian Matte `#101010` + Glacial Ice `#9cd6f5`) com foco em scrollytelling cinematográfico de descida de montanha e responsividade mobile:

### 3.1 Experiência Scroll-Driven Nativa, Navbar Mobile & Fallback
- **Navbar Responsiva com Drawer Mobile:** Em viewports `<= 780px`, exibe botão toggle `40×40px` com drawer dedicado, fechamento via tecla `Escape`, acesso às âncoras e botão de download Windows; grupos segmentados utilizam `flex-wrap`.
- **CSS Scroll-Driven Animations:** Regra principal protegida por `@supports ((animation-timeline: scroll()) and (animation-range: 0% 100%))`, usando `view-timeline` e `timeline-scope` para conduzir escala, opacidade e transições entre as três fotografias full-bleed:
  1. `./images/hero-pov-descent.png` (Cume / POV inicial);
  2. `./images/scroll-resort-golden.png` (Entardecer no resort alpino);
  3. `./images/scroll-night-headlamp.png` (Descida noturna com lanterna de capacete).
- **Fallback JavaScript + Acessibilidade:** `IntersectionObserver` e cálculo leve de progresso/velocidade de scroll garantem funcionamento idêntico em navegadores sem suporte nativo a `animation-timeline`, enquanto `@media (prefers-reduced-motion: reduce)` desativa movimentos intensos com segurança.
- **Canvas de Fluxo Periférico & Rail Telemétrico:** Um `<canvas>` sobreposto acelera *streaks* de neve conforme a velocidade de rolagem do usuário, acompanhado de um trilho flutuante mostrando **Altitude (`3.842m → 1.420m`)**, **Velocidade (`0 → 148 KM/H`)** e **Inclinação (`18° → 34°`)**.

### 3.2 Seções & `<dialog>` Nativo Acessível para Download
1. **Summit Hero:** Marca `./images/alpen-logo-mark.png`, título `ALPEN`, selo `PARVUS ORIGINALS`, CTA primário **`JOGAR NO NAVEGADOR`** (`/play/`) e secundário **`BAIXAR PARA WINDOWS`**.
2. **Física & Imersão POV:** Carving ICE ($R = R_{sc}\cos\phi$), flutuação em *powder*, fluxo óptico e preview interativo do áudio real.
3. **Mundo Procedural Infinito:** Seletor interativo das 4 atmosferas (*Dia*, *Entardecer*, *Noite Iluminada*, *Noite Tenebrosa*) + alertas de **Vala Enorme** e **Ursos Alpinos**.
4. **Armory & Sistema Win-Win:** Vitrine de esquis, snowboards, splitboards, hover-skis e alta costura alpina.
5. **3 Modos + Spotify House Deck + Preview Mobile Landscape + Rodapé Parvus Originals.**

**Padrão Moderno de `<dialog>`:**
- Elemento nativo `<dialog id="download-dialog" closedby="any">` aberto via `showModal()`;
- **Sem** `role="dialog"`, **sem** `aria-modal` redundante e **sem** `overflow: hidden` no `body`;
- Uso de `overscroll-behavior: contain` em `dialog:modal` e `dialog::backdrop`, `display` isolado dentro de `dialog[open]` e fallback JS de clique no *backdrop* para Safari;
- Consulta dinâmica a `/downloads/manifest.json` para exibir nome exato e tamanho real do pacote Windows (`/downloads/ALPEN-Windows-Portable.exe` ou pacote portátil correspondente), nota clara de execução no Windows SmartScreen e CTA alternativa para jogar imediatamente em `/play/`.
