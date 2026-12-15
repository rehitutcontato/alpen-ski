# Auditoria Técnica e Arquitetura — Spotify Sound Deck & Autoplay Contínuo (ALPEN)

Relatório da auditoria completa aplicada à integração Spotify do **ALPEN (*Parvus Originals*)** (`game-web/`, `landing/`, `desktop/`), documentando as causas-raiz que impediam a reprodução automática desde a abertura, a arquitetura de player persistente adotada e o catálogo multi-estilo integrado.

---

## 1. Diagnóstico da Auditoria (9 Defeitos Encontrados)

| # | Área Auditada | Defeito Encontrado | Solução Implementada |
| :---: | :--- | :--- | :--- |
| 1 | **Montagem tardia (`App.tsx` + `SpotifyDock.tsx`)** | `spotifyOpen` iniciava `false` e `SpotifyDock` retornava `null` quando fechado. Nenhuma playlist carregava ou tocava ao abrir o jogo. | `useSpotifyPlayer` e `SpotifyDock` montam imediatamente ao abrir `/play/`, iniciando o carregamento do Embed oficial em segundo plano desde o primeiro frame. |
| 2 | **Destruição do player ao fechar / minimizar / correr** | Fechar (`X`), minimizar (`!minimized`) ou iniciar descida em dispositivo touch (`open={spotifyOpen && !showTouchControls}`) desmontava o `<iframe>` e cortava a música. | O nó `<div className="spotify-embed-shell">` permanece montado continuamente. Fechar, minimizar ou iniciar descida alterna apenas a visibilidade visual (`.is-bg-audio` em `opacity: 0.001; pointer-events: none; z-index: -1`), mantendo áudio contínuo no Chromium e WebKit. |
| 3 | **Conflito React 19 `replaceChild()`** | O script oficial `iframe_api.js` do Spotify substitui o nó alvo via `targetElement.parentElement.replaceChild(iframeElement, targetElement)`. Em nós gerenciados diretamente por renderização condicional do React, isso corrompia o VDOM e deixava `controllerRef` preso a um iframe morto. | `useSpotifyPlayer` cria e limpa um `<div />` imperativo dentro de `embedHostRef` (`wrapper.innerHTML = ''` no teardown + `ctrl.destroy()`), isolando completamente o DOM do Spotify da reconciliação do React 19. |
| 4 | **Ausência de `play()` / `resume()` e listeners** | `SpotifyDock.tsx` não assinava eventos `ready`, `playback_started`, `playback_update` nem `error`, nunca disparava `play()` e não fazia desbloqueio no primeiro gesto. | `useSpotifyPlayer` chama `ctrl.play()` no evento `ready` e acopla listeners globais de primeiro gesto (`pointerdown`, `touchstart`, `keydown` em captura) executando `ctrl.resume()` imediatamente no primeiro toque ou clique em qualquer lugar do jogo. |
| 5 | **Troca de playlist exigia clique extra** | `selectPlaylist()` chamava apenas `loadUri()` sem rearmar `play()` para o novo `ready`. | Trocas de estilo ou playlist marcam intenção ativa de reprodução e disparam `ctrl.play()` automaticamente assim que o novo iframe emite `ready`. |
| 6 | **Tema claro e regex incompleta** | `createController` omitia `theme: 'dark'`; o parser falhava em links regionais (`/intl-pt/`) e short links (`spotify.link` / `spotify.app.link`). | Adicionado `theme: 'dark'` em `createController` e criado `parseSpotifyInput()` em [spotifyCatalog.ts](file:///home/antigravity/rehitutcontato/alpen-ski/game-web/src/data/spotifyCatalog.ts) com suporte a URIs, `/intl-*/`, `/embed/` e links curtos via `loadEntity()`. |
| 7 | **Catálogo legado desalinhado** | O deck antigo exibia apenas 3 playlists genéricas com nomes fictícios sem seletor de estilos musicais. | Catálogo expandido para **4 estilos** (`Deep House`, `House`, `Funk`, `Hoodtrap`) e **6 playlists reais verificadas**, iniciando por padrão em **Deep House — Kerri Chandler Radio**. |
| 8 | **Sessão, Mute, Atalhos e Landing desconectados** | Sem preferência salva em `sessionStorage`, `M` não pausava o Spotify, teclas de jogo disparavam ao digitar no input do deck e a landing listava faixas fictícias. | Persistência em `sessionStorage` (`preferredMusicStyle`, `preferredPlaylistId`), coordenação bidirecional com Mute (`M`), guarda de inputs em `AlpenEngine.onKeyDown`, deep-link `?style=` na landing, botão/strip no `ModeSelectHub`, `TopCommandBar` e `GameHUD` (desktop + modal de pausa). |
| 9 | **Electron sem política de autoplay** | `desktop/main.cjs` não declarava `autoplay-policy`. | Adicionado `app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required')` no wrapper Electron. |

---

## 2. Catálogo Integrado (4 Estilos · 6 Playlists Verificadas)

Todas as 5 playlists fornecidas foram auditadas ao vivo via Spotify oEmbed e Embed `__NEXT_DATA__` (confirmando 100% de carregabilidade e faixas `PLAYABLE`), somadas a `Housewerk` no estilo `House`:

| Estilo (`SpotifyStyleId`) | Playlist | Curadoria / Origem | ID Spotify | Faixas / Papel no Jogo |
| :--- | :--- | :--- | :--- | :--- |
| **`deep-house` (Padrão)** | **Kerri Chandler Radio** | Spotify | `37i9dQZF1E4nY78Cm6jkkf` | 50 faixas (`124 BPM`) — *"You Are In My System"* & Deep House clássico para carving desde a abertura |
| **`house`** | **Startup Founder** | Felipe Xavier | `28imzvy6NnvSXpQo3MLCo2` | 100 faixas (`126 BPM`) — Melodic house, eletrônica atmosférica e synth-drive |
| **`house`** | **Housewerk** | Spotify | `37i9dQZF1DXa8NOEUWPn9W` | 96 faixas (`128 BPM`) — Club & peak-time house para sessões rápidas |
| **`funk`** | **Party Funk Radio** | Spotify | `37i9dQZF1E8L11cxdoptDe` | 50 faixas (`130 BPM`) — Funk BR & automotivo de grave pesado |
| **`hoodtrap`** | **LARP MIX** | Jabussy | `5AXBZqcu0HJeWRi6lFNm8Y` | 39 faixas (`142 BPM`) — Hoodtrap & 808 underground para freestyle |
| **`hoodtrap`** | **addiction - Slowed Radio** | Spotify | `37i9dQZF1E8N5QCQcI1HGW` | 50 faixas (`116 BPM`) — Slowed + reverb dark trap para descidas noturnas |

---

## 3. Fluxo de Autoplay & Persistência

1. **Abertura de `/play/`:** [useSpotifyPlayer.ts](file:///home/antigravity/rehitutcontato/alpen-ski/game-web/src/hooks/useSpotifyPlayer.ts) injeta `https://open.spotify.com/embed/iframe-api/v1` imediatamente e instancia o player em **Deep House (`Kerri Chandler Radio`)** — ou no estilo indicado por `?style=` vindo da Landing Page.
2. **Desbloqueio de Autoplay:** No evento `ready`, chama `ctrl.play()`. Caso a política do navegador ainda exija gesto do usuário (`isPaused: true`), o status exibe `Toque p/ tocar` e **qualquer primeiro clique, toque ou tecla** na interface chama `ctrl.resume()`, iniciando a música instantaneamente sem obrigar o jogador a abrir o deck.
3. **Execução Contínua Durante a Descida:** No mobile/touch, ao clicar em **"Iniciar descida"**, o painel visual fecha automaticamente para manter o polegar direito livre sobre o arco de 4 slots, enquanto o `<iframe>` segue ativo em segundo plano e acessível no modal de pausa (`P`).
4. **Contrato Win-Win / Sessão:** Toda seleção de estilo e playlist fica exclusivamente em `sessionStorage` (`alpen_session_v1`), preservando a regra *"Saiu, Perdeu"*.

---

## 4. Matriz de Verificação QA (Build Unificado `dist/` — Chromium + WebKit)

Validação automatizada executada via `npm run build` (`tsc -b && vite build` em `landing/` e `game-web/`, zero erros) e `node scripts/serve-dist.mjs`:

| Cenário & Motor | Verificação | Resultado |
| :--- | :--- | :--- |
| **Abertura Imediata (`Chromium 1440×900`)** | `/play/` monta `Kerri Chandler Radio` (`deep-house`) na abertura, `data-music-state="playing"` após o 1º gesto, `0px` overflow | **PASS** |
| **4 Estilos & 6 Playlists (`Chromium`)** | Troca em 1 clique para `House` (`Startup Founder` e `Housewerk`), `Funk` (`Party Funk Radio`), `Hoodtrap` (`LARP MIX` e `addiction - Slowed Radio`) e retorno a `Deep House` — todos transicionando para `playing` | **PASS** |
| **Persistência DOM & Corrida 3D (`Chromium`)** | Abrir, minimizar, expandir, carregar URL `/intl-pt/`, fechar (`X`) e iniciar descida 3D preservam exatamente o mesmo nó `<iframe>` e estado `playing` | **PASS** |
| **Modal de Pausa & Mute (`Chromium`)** | Troca de estilo dentro do modal de pausa (`P`), pausa ao mutar (`M`) e retomada automática ao desmutar (`M`) | **PASS** |
| **Deep-Link da Landing (`Chromium`)** | Seleção de `Hoodtrap` na Landing gera `/play/?style=hoodtrap` e abre o jogo diretamente em `LARP MIX` (`hoodtrap`) | **PASS** |
| **Mobile iOS Portrait & Landscape (`WebKit 390×844` → `844×320`)** | Estado pré-gesto sem falso positivo (`ready`/`blocked`), desbloqueio no 1º toque (`playing`), input `>= 16px`, `0px` overflow, 5 alvos táteis `>= 44px` com `0` sobreposições, Deck oculto durante descida mantendo som e reabrindo limpo na pausa | **PASS** |

