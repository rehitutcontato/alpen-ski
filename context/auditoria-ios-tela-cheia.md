# Auditoria Técnica e Atualização iOS — Tela Cheia e Jogabilidade (ALPEN)

Relatório da auditoria completa e atualização aplicada ao monorepo **ALPEN (*Parvus Originals*)** (`game-web/`, `landing/`, `scripts/serve-dist.mjs`, `vercel.json`) para habilitar execução em tela cheia e jogabilidade estável no **iOS** (iPhone Safari, Google Chrome para iOS `CriOS`, App Google `GSA`, navegadores internos e iPadOS).

---

## 1. Diagnóstico Raiz: Por que o jogo não rodava em tela cheia no iOS

1. **Bloqueio de plataforma no iPhone (Safari, Chrome `CriOS` e Google App `GSA`):**
   - Todos os navegadores no iOS utilizam WebKit/WKWebView. No **iPhone**, a API `Element.requestFullscreen()` e `ScreenOrientation.lock('landscape')` **não são suportadas para elementos HTML/canvas** (apenas `<video>` no Safari, e mesmo no iPadOS o Safari usa `webkitRequestFullscreen` sem suportar `screen.orientation.lock`).
   - O código anterior em `MobileTouchControls.tsx` (`PortraitRotateGuard`) chamava apenas `el.requestFullscreen()` e `screen.orientation.lock('landscape')` dentro de um `try/catch` silencioso — o botão parecia clicável, mas não produzia nenhum efeito ou feedback no iPhone.
2. **Ausência de infraestrutura PWA / Home Screen do iOS:**
   - Nem `game-web/index.html` nem `landing/index.html` possuíam `manifest.webmanifest`, `apple-mobile-web-app-capable="yes"`, `apple-mobile-web-app-status-bar-style="black-translucent"`, `apple-mobile-web-app-title` ou `apple-touch-icon` (`180×180`).
   - Sem esses metadados, mesmo adicionando o jogo à Tela de Início via Safari ou Chrome iOS, o sistema abria o site com as barras do navegador em vez do modo **standalone/tela cheia edge-to-edge**.
   - A `landing/index.html` também não incluía `viewport-fit=cover`.
3. **Ausência de fluxo específico para App Google (`GSA`) e Safari/Chrome:**
   - Quem abria o link pelo **App Google (`GSA`)** ou navegadores in-app ficava preso em uma WKWebView com barra superior fixa que impede instalação na Tela de Início e não instruía a abrir no Safari ou Chrome.
   - Não existia botão de Tela Cheia no cabeçalho (`TopCommandBar.tsx`) nem na HUD da descida (`GameHUD.tsx`), nem opção de HUD compacta para maximizar a pista visível em navegador normal.

---

## 2. Problemas Adicionais de Jogabilidade no iOS Identificados

1. **Viewport dinâmica e rotação desincronizadas:** `AlpenEngine.ts` escutava apenas `window.resize` (sem `visualViewport.resize`, `ResizeObserver` ou re-sincronização pós-transição de `orientationchange`), enquanto `alpen.css` dependia somente de `100dvh`, causando altura travada ou canvas cortado ao girar o aparelho ou quando a barra do Safari/Chrome retrai/expande.
2. **Safe Area no topo em Standalone (`black-translucent`):** `.top-command-bar` não aplicava `padding-top: env(safe-area-inset-top)`, fazendo o notch / Dynamic Island cobrir o cabeçalho em PWAs instalados; além disso, o link `<a href="../">` permanecia visível dentro de `/play/` em modo standalone, abrindo um navegador in-app ao ser tocado.
3. **Auto-zoom e gestos acidentais do Safari/Chrome iOS:**
   - `.alpen-input` (`0.9rem` ~13.5px) e o campo de URL do `SpotifyDock.tsx` (`0.78rem`) ficavam abaixo de `16px`, provocando **zoom permanente de página** no iOS ao focar inputs.
   - Faltavam `-webkit-touch-callout: none`, `-webkit-user-select: none`, `overscroll-behavior: none`, `touch-action: none` no `.canvas-stage` e bloqueio de `gesturestart/gesturechange/gestureend` + `touchmove` fora de contêineres roláveis durante a descida (pull-to-refresh do Chrome iOS e seleção de texto ao segurar botões táteis).
4. **Paisagem compacta e FOV em retrato:**
   - Em iPhone na horizontal com barra de navegador aberta (`~300–320px` de altura útil), o arco direito tátil precisava de um breakpoint dedicado (`@media (max-height: 360px)`).
   - Em retrato, o FOV vertical fixo estreitava excessivamente o campo lateral da pista.
5. **Áudio WebKit e suspensão da GPU (`Jetsam` / `webglcontextlost`):**
   - `AudioEngine.ts` não tratava `ctx.state === 'interrupted'` (estado próprio do iOS ao receber notificações ou alternar apps), não configurava `navigator.audioSession.type = 'playback'` nem executava desbloqueio silencioso em 1 sample.
   - `HardwareProfile.ts` classificava iPhones com `"Apple GPU"` + `dpr >= 2.5` + `6 cores` diretamente em `ultra4k` (MSAA 4x `HalfFloatType` + `DepthTexture(FloatType)` + sombras 2K), elevando o risco de encerramento de processo por memória (**Jetsam**) no WebKit.
   - `AlpenEngine.ts` não tratava `webglcontextlost`/`webglcontextrestored`, não pausava automaticamente em `visibilitychange`/`pagehide`, e não ativava Screen Wake Lock durante a descida.

---

## 3. Soluções Implementadas (Antes vs. Depois)

| Área | Antes | Depois |
| :--- | :--- | :--- |
| **PWA & Meta Tags iOS** | Sem `manifest.webmanifest`, sem `apple-touch-icon` e sem tags `apple-mobile-web-app-*`. | Ícones `apple-touch-icon.png` (`180×180`), `icon-192.png`, `icon-512.png`, manifestos em `game-web/public/manifest.webmanifest` (`./`) e `landing/public/manifest.webmanifest` (`/play/`), `viewport-fit=cover`, MIME `.webmanifest` em `serve-dist.mjs` e headers em `vercel.json`. |
| **Detecção & Tela Cheia** | Chamada cega de `requestFullscreen()` + `orientation.lock()` no `PortraitRotateGuard`. | Novo utilitário [iosPlatform.ts](file:///home/antigravity/rehitutcontato/alpen-ski/game-web/src/utils/iosPlatform.ts) detectando Safari, Chrome iOS (`CriOS`), Google App (`GSA`), in-app, iPhone, iPad e modo standalone; suporte `webkitRequestFullscreen` para iPadOS/desktop e fluxo dedicado para iPhone. |
| **Guia iOS & HUD** | Sem botão de Tela Cheia nem instruções para Safari/Chrome/Google App. | Novo modal Obsidian Matte [IosFullscreenGuideModal.tsx](file:///home/antigravity/rehitutcontato/alpen-ski/game-web/src/components/IosFullscreenGuideModal.tsx) (`z-index: 100` acima do guard de retrato, botão de copiar link no Google App, toggle de HUD compacta e retomada automática ao fechar), banner dispensável em `sessionStorage` no Hub e botão Tela Cheia em `TopCommandBar` e `GameHUD`. |
| **Viewport, Rotação & Toque** | Apenas `window.resize` e `100dvh`; inputs `< 16px` davam zoom; `touchmove` livre durante a corrida. | Sincronização de `--app-height` via `visualViewport` + `orientationchange` (`100/280/500ms`), `ResizeObserver` no container, inputs `16px` em `(pointer: coarse)`, `installInRunTouchGuard()`, `createWakeLockController()`, breakpoint `@media (max-height: 360px)` e `padding-top: env(safe-area-inset-top)` no cabeçalho. |
| **Áudio WebKit** | Tratava apenas `suspended` sem `audioSession`. | `AudioEngine.ts` configura `navigator.audioSession.type = 'playback'`, aplica pulso silencioso de 1 sample e expõe `resumeIfNeeded()` cobrindo `suspended` e `interrupted` a cada toque. |
| **Motor 3D & Memória iOS** | iPhone caía em `ultra4k`; `DepthTexture(FloatType)` + MSAA 4x sem recuperação de contexto. | `HardwareProfile.ts` recomenda `alto` no iPhone (`ultra`/`alto` no iPad); `AlpenEngine.ts` aplica teto de resolução seguro (`1920×1080` iPhone / `2560×1440` iPad), MSAA `<= 2`, `DepthTexture(UnsignedIntType)`, `webglcontextlost`/`webglcontextrestored` + modal de recuperação, e `CameraAndPOVRig.ts` compensa FOV em retrato. |

---

## 4. Matriz de Verificação QA (Build Unificado `dist/` — WebKit + Chromium)

Build executado via `npm run build` (`tsc -b && vite build` em `landing/` e `game-web/`, zero erros) e servido por `scripts/serve-dist.mjs`:

| Cenário & Motor | Verificação | Resultado |
| :--- | :--- | :--- |
| **Assets & Manifestos HTTP** | `/manifest.webmanifest`, `/play/manifest.webmanifest` (`application/manifest+json`), ícones `180/192/512` e meta tags iOS em `/` e `/play/` | **PASS** (HTTP 200) |
| **WebKit iPhone Safari (`390×844` Hub)** | `data-ios="true"`, `--app-height: 844px`, banner Safari, modal guia, inputs `16px`, `0px` overflow | **PASS** (0 erros) |
| **WebKit iPhone Guard → Guia iOS (`390×844`)** | Guard sem botão falso de Fullscreen API; guia iOS empilha acima do guard (`z-index 100 > 90`) | **PASS** |
| **WebKit iPhone Play Retrato (`390×844`)** | Render 3D WebGL ativo, `0` overlaps de HUD/controles, alvos `>= 44px`, `0px` overflow | **PASS** |
| **WebKit iPhone Paisagem (`844×390`, `844×320`, `667×300`)** | Resize automático de `--app-height` e `<canvas>`, `0` overlaps e `0` alvos `< 44px` inclusive com barra aberta | **PASS** |
| **WebKit iPhone Multi-Touch & Retomada (`844×320`)** | `CARVE` (`aria-valuenow: -83 -> 0`) + `IMPULSO` (`is-pressed: true -> false`), HUD compacta e auto-resume ao fechar guia | **PASS** |
| **WebKit iPhone Chrome (`CriOS`) & Google App (`GSA`)** | Mensagens específicas para Chrome iOS e Google App + botão `Copiar link do jogo` funcional | **PASS** |
| **WebKit iPhone Standalone (`navigator.standalone = true`)** | `data-standalone="true"`, ocultação do banner iOS, do link `../` e do botão Tela Cheia | **PASS** |
| **WebKit iPadOS (`1024×768`) & Landing (`390×844`)** | Descida ativa no iPadOS (`preset=alto`, `isIOS=true`) e Landing sem overflow ou erros | **PASS** (0 erros) |
| **Chromium Desktop (`1440×900`) & Mobile (`844×320`)** | Render WebGL completo (`uniqueSampled: 4655 / 6586`, `speed=33 km/h`), `0` overlaps e `0` erros | **PASS** |
