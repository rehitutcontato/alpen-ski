# PLD 06 — Áudio Real Modulado (Web Audio) e Spotify House Deck

## 1. Motor Sonoro em Tempo Real (`AudioEngine.ts`)

Em vez de efeitos sintéticos artificiais, **ALPEN** utiliza 5 gravações MP3 reais posicionadas em `game-web/public/audio/`:

| Arquivo (`./audio/...`) | Papel Sonoro | Modulação Física em Tempo Real |
| :--- | :--- | :--- |
| `snow-glide-slow.mp3` | Deslize base das lâminas na neve | Ganho sobe progressivamente entre `5 km/h` e `70 km/h`; `playbackRate` acompanha velocidade |
| `carve-fast.mp3` | Mordida da lâmina de aço em *carve* rápido | Ganho e frequência de corte (`BiquadFilterNode` lowpass) escalam com velocidade e ângulo de borda $\phi$ |
| `spray-brake.mp3` | Cisalhamento e *spray* em *hockey stop* / derrapagem | Ganho proporcional ao fator de derrapagem (`S/↓` ou ângulo de deriva $\beta$) |
| `slope-crowd.mp3` | Torcida e atmosfera esportiva de pista | Crossfade ativo próximo a zonas de resort, chegada de missões e portões de slalom |
| `lift-ambience.mp3` | Vento de altitude e zumbido mecânico de teleférico | Camada contínua de ambiência controlada pelo slider **Ambience** e proximidade de torres |

### 1.1 Controles e Segurança de Autoplay
- O `AudioContext` é inicializado/retomado de forma segura no primeiro gesto do usuário (clique em botão ou tecla), evitando bloqueio por políticas de *autoplay* dos navegadores modernos.
- Todas as transições de ganho e filtro usam `AudioParam.setTargetAtTime(target, now, timeConstant)` para evitar estalos (*clicks/pops*).
- O painel de áudio expõe **3 controles independentes**: **Master**, **SFX** e **Ambience**, além do atalho `M` para *mute* instantâneo.

---

## 2. Integração Spotify Sound Deck (`SpotifyDock.tsx` + `useSpotifyPlayer.ts`)

Para entregar trilha musical contínua desde a abertura do jogo (padrão *Deep House* inspirado em *"You Are In My System"* — Kerri Chandler), o simulador incorpora um **Spotify Sound Deck persistente** em estilo Obsidian Matte com 4 estilos musicais.

### 2.1 Spotify Embed iFrame API Persistente (Padrão Zero-Config)
- O hook [useSpotifyPlayer.ts](file:///home/antigravity/rehitutcontato/alpen-ski/game-web/src/hooks/useSpotifyPlayer.ts) carrega `https://open.spotify.com/embed/iframe-api/v1` imediatamente ao abrir `/play/` e isola o container alvo contra `replaceChild()` do script oficial no React 19.
- Dispara `ctrl.play()` ao receber `ready` e desbloqueia automaticamente via `ctrl.resume()` no primeiro gesto em qualquer parte da página (sem exigir login nem abertura prévia do drawer).
- O `<iframe>` permanece montado em segundo plano quando o usuário fecha/minimiza o deck ou inicia uma descida mobile touch, mantendo a música ininterrupta e permitindo troca de estilo pelo Hub, barra superior (`TopCommandBar`), HUD desktop ou modal de pausa (`GameHUD`).

### 2.2 Catálogo Multi-Estilo (`spotifyCatalog.ts`)
- **Deep House (padrão):** *Kerri Chandler Radio* (`37i9dQZF1E4nY78Cm6jkkf`)
- **House:** *Startup Founder* (`28imzvy6NnvSXpQo3MLCo2`) & *Housewerk* (`37i9dQZF1DXa8NOEUWPn9W`)
- **Funk:** *Party Funk Radio* (`37i9dQZF1E8L11cxdoptDe`)
- **Hoodtrap:** *LARP MIX* (`5AXBZqcu0HJeWRi6lFNm8Y`) & *addiction - Slowed Radio* (`37i9dQZF1E8N5QCQcI1HGW`)
- Aceita também qualquer URL (`open.spotify.com/...`, incluindo `/intl-*/` e links curtos `spotify.link`) ou URI `spotify:...`, com deep-link direto via `?style=` a partir da Landing Page e coordenação bidirecional com o botão global de Mute (`M`).

### 2.3 OAuth PKCE Opcional (`VITE_SPOTIFY_CLIENT_ID`)
- Caso `import.meta.env.VITE_SPOTIFY_CLIENT_ID` esteja definido no ambiente de build, o deck sinaliza o suporte complementar sem bloquear o funcionamento imediato do Embed iFrame.

