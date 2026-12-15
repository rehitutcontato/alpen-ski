# Auditoria Técnica e Arquitetura — ALPEN Sound Deck (YouTube Full-Track Mirror das Playlists Spotify)

Relatório da auditoria completa aplicada ao sistema de música do **ALPEN (*Parvus Originals*)** (`game-web/`, `landing/`, `desktop/`, `scripts/`, `vercel.json`), documentando o motivo do corte em 30 segundos na Spotify Embed iFrame API e a arquitetura adotada com **YouTube IFrame Player API (`YT.Player`)** espelhando as exatas faixas das 5 playlists Spotify do usuário (+ *Housewerk*).

---

## 1. Diagnóstico: Por que a Spotify iFrame API tocava apenas prévias de 30s

1. **Limite de licenciamento no Spotify Embed:** Embora o player do Spotify fosse montado com `allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"`, faixas comerciais (`track` / `playlist`) só tocam completas quando o iframe consegue validar sessão logada do usuário no `open.spotify.com` + DRM Widevine como cookie de terceiros.
2. **Bloqueio em Mobile, iOS, Safari e navegadores com bloqueio de 3rd-party cookies:** iPhone/iPad (WebKit ITP), Android e Safari forçam o Embed para o modo **Preview (~15–30s via `p.scdn.co/mp3-preview/...`)**, mesmo que o usuário tenha Spotify Premium no aparelho. Os exemplos da documentação oficial do Spotify que tocam inteiros são apenas de **podcasts (`spotify:episode`)**.
3. **Inviabilidade de Web Playback SDK público:** O Web Playback SDK exige conta Spotify Premium + login OAuth obrigatório de cada jogador e, desde março de 2026, apps em *Development Mode* são limitados a 5 usuários.

---

## 2. Solução Implementada: YouTube Full-Track Mirror Engine

Para reproduzir **músicas completas (2 a 8 minutos por faixa)** automaticamente ao abrir `/play/`, sem login e sem cortes no Desktop, Mobile, iOS Safari e Electron:

- **Motor de Áudio ([useYouTubePlayer.ts](file:///home/antigravity/rehitutcontato/alpen-ski/game-web/src/hooks/useYouTubePlayer.ts)):**
  - Carrega `https://www.youtube.com/iframe_api` imediatamente na abertura e instancia um único `<iframe>` persistente com `enablejsapi=1`, `playsinline=1` (evita abrir fullscreen nativo no iOS) e `referrerpolicy="strict-origin-when-cross-origin"`.
  - Mantém o `<iframe>` permanentemente montado em segundo plano (`.spotify-embed-shell.is-bg-audio`, `280×200px`, `opacity: 0.001`) ao fechar/minimizar o Deck ou correr no modo touch.
  - Desbloqueia automaticamente no 1º gesto do jogador em qualquer lugar da interface, gerencia fila completa (`Prev`, `Play/Pause`, `Next`, `Shuffle`, progresso `mm:ss / mm:ss`, tracklist clicável, loop contínuo) e aplica auto-skip caso alguma faixa sofra restrição regional (`onError`).
- **Mixer de Volume Dedicado:**
  - `AudioSettings.music` adicionado em [types/game.ts](file:///home/antigravity/rehitutcontato/alpen-ski/game-web/src/types/game.ts), [sessionStore.ts](file:///home/antigravity/rehitutcontato/alpen-ski/game-web/src/state/sessionStore.ts), [SettingsModal.tsx](file:///home/antigravity/rehitutcontato/alpen-ski/game-web/src/components/SettingsModal.tsx) e diretamente no [SpotifyDock.tsx](file:///home/antigravity/rehitutcontato/alpen-ski/game-web/src/components/SpotifyDock.tsx), sincronizado com `master` e Mute (`M`).
- **Prevenção contra YouTube Error 153:**
  - `<meta name="referrer" content="strict-origin-when-cross-origin" />` em [game-web/index.html](file:///home/antigravity/rehitutcontato/alpen-ski/game-web/index.html);
  - `Referrer-Policy: strict-origin-when-cross-origin` em [vercel.json](file:///home/antigravity/rehitutcontato/alpen-ski/vercel.json) e [scripts/serve-dist.mjs](file:///home/antigravity/rehitutcontato/alpen-ski/scripts/serve-dist.mjs);
  - Hook `session.defaultSession.webRequest.onBeforeSendHeaders` em [desktop/main.cjs](file:///home/antigravity/rehitutcontato/alpen-ski/desktop/main.cjs) para o wrapper Electron (`file://`).

---

## 3. Catálogo Espelho Verificado (4 Estilos · 6 Playlists · 86 Entradas / 83 IDs Únicos)

Todos os `videoId` em [spotifyCatalog.ts](file:///home/antigravity/rehitutcontato/alpen-ski/game-web/src/data/spotifyCatalog.ts) foram espelhados a partir das faixas reais das 5 playlists enviadas (+ *Housewerk*) e validados via YouTube `/oembed` (HTTP 200 OK):

| Estilo (`SpotifyStyleId`) | Playlist Espelhada | Curadoria | ID Spotify Original | Faixas Completas |
| :--- | :--- | :--- | :--- | :---: |
| **`deep-house` (Padrão)** | **Kerri Chandler Radio** | Spotify | `37i9dQZF1E4nY78Cm6jkkf` | 15 faixas (`3:31`–`8:09`) |
| **`house`** | **Startup Founder** | Felipe Xavier | `28imzvy6NnvSXpQo3MLCo2` | 15 faixas (`1:21`–`5:03`) |
| **`house`** | **Housewerk** | Spotify | `37i9dQZF1DXa8NOEUWPn9W` | 10 faixas (`2:55`–`6:20`) |
| **`funk`** | **Party Funk Radio** | Spotify | `37i9dQZF1E8L11cxdoptDe` | 16 faixas (`1:47`–`5:21`, incl. *Super Funk*) |
| **`hoodtrap`** | **LARP MIX** | Jabussy | `5AXBZqcu0HJeWRi6lFNm8Y` | 15 faixas (`1:45`–`4:54`) |
| **`hoodtrap`** | **addiction - Slowed Radio** | Spotify | `37i9dQZF1E8N5QCQcI1HGW` | 15 faixas (`2:13`–`5:22`) |

Além do player integrado, o Deck oferece links diretos para **"Abrir playlist no YouTube"** (`watch_videos?video_ids=...`) e **"Abrir no Spotify"**, além de campo para colar qualquer vídeo ou playlist do YouTube / YouTube Music (`parseYouTubeInput`).

---

## 4. Matriz de Verificação QA (Build Unificado `dist/` — Chromium + WebKit)

| Verificação | Escopo | Resultado |
| :--- | :--- | :---: |
| **Build de Produção (`npm run build`)** | `tsc -b && vite build` em `landing/` e `game-web/`, 0 erros | **PASS** |
| **Integridade do Catálogo (`/oembed`)** | Todos os `83` IDs únicos (`86` faixas nas 6 playlists) validados via HTTP 200 OK | **PASS (83/83)** |
| **Anti-Error 153 & Mount Persistente (`Chromium`)** | Header `Referrer-Policy: strict-origin-when-cross-origin`, `iframe#alpen-yt-player` (`playsinline=1`, `enablejsapi=1`), 0 Error 153 e mesmo nó DOM mantido em corrida 3D/minimizar/fechar | **PASS** |
| **Estilos, Fila & Mixer (`Chromium 1440×900`)** | Troca entre `Deep House`, `House` (`Startup Founder` / `Housewerk`), `Funk`, `Hoodtrap` (`LARP MIX` / `Slowed`), clique na tracklist (15 itens), `Next`/`Prev`/`Shuffle`, link customizado YouTube e slider `audio.music` no `SettingsModal` | **PASS** |
| **Landing Deep-Link & WebKit iOS (`390×844` → `844×320`)** | Deep-link `/play/?style=hoodtrap`, input `>= 16px`, `0px` overflow, 5 alvos táteis `>= 44px` (`0` sobreposições) e abertura limpa do Deck na pausa | **PASS** |

