# PLD 07 — UI de Luxo, Mobile Landscape e Landing Page Scroll-Driven

## 1. Interface In-Game (`game-web/`) — Alumínio Escovado & Obsidiana

- **HUD Minimalista:** Posicionado nas bordas periféricas para deixar o centro da pista 100% livre.
  - Superior esquerdo: Modo atual, missão/cronômetro de slalom e pontuação/Honra acumulada.
  - Superior direito: Badge de FPS, botão de Pausa (`P`), Áudio (`M`), Spotify Dock e Alternar Câmera (`C`).
  - Inferior esquerdo/direito (ou barra de telemetria): Velocímetro `KM/H`, ângulo de borda `°`, força `G` e barra de *Near-Miss / Combo*.
- **Armory & Menus:** Painéis *glass frost* com cantos chanfrados/precisos, bordas `1px solid rgba(212,219,230,0.16)`, indicadores *tabular-nums* em `JetBrains Mono` e feedback visual imediato de desbloqueio Win-Win.

---

## 2. Experiência Mobile Landscape ("Deitado certin q nem FF")

Para garantir jogabilidade confortável em smartphones:
1. **Bloqueio e Convite de Orientação:** Quando `window.innerHeight > window.innerWidth` em dispositivos móveis/toque, um overlay elegante solicita girar o aparelho para **paisagem (landscape)** e oferece um botão **"Tela Cheia & Girar"** que invoca `requestFullscreen()` seguido de `screen.orientation.lock('landscape')` (com *fallback* seguro caso o navegador iOS/Safari não suporte lock programático).
2. **Layout Responsivo Seguro:** Uso rigoroso de `100dvw` / `100dvh` e `env(safe-area-inset-left/right/bottom)` para respeitar *notches* e barras gestuais.
3. **Controles Bilaterais de Polegar:**
   - **Polegar Esquerdo:** Pad direcional horizontal suave (`Carve Esq / Dir`) + botões táteis dedicados de *Tuck* e *Freio (Hockey Stop)*.
   - **Polegar Direito:** Botão principal **Ollie / Salto**, gatilhos rápidos **Spin L/R** e **Grabs (1/2/3)** visíveis de forma ergonômica em arco sem obstruir a visão central.
   - Um toggle no desktop permite pré-visualizar e testar o HUD tátil diretamente no PC.

---

## 3. Landing Page $300k Scroll-Driven (`landing/`)

Construída em Vite + React 19 + TypeScript + CSS moderno (`Space Grotesk` + `JetBrains Mono`) com foco em scrollytelling cinematográfico de descida de montanha:

### 3.1 Experiência Scroll-Driven Nativa + Fallback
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
