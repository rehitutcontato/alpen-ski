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

## 2. Integração Spotify House (`SpotifyDock.tsx`)

Para entregar a atmosfera musical *House / Melodic Electronic* (inspirada na cadência hipnótica de *"You're In My System"*), o jogo traz um deck acoplável e discreto em estilo alumínio escovado.

### 2.1 Spotify Embed iFrame API (Padrão Zero-Config)
- Carrega o script oficial `https://open.spotify.com/embed/iframe-api/v1` sob demanda.
- Funciona **out-of-the-box** sem necessidade de `Client ID`, exibindo seletor rápido de playlists *House / Alpine Groove* pré-curadas e campo para colar qualquer URL/URI pública do Spotify (`open.spotify.com/playlist/...` ou `track/...`).
- O jogador pode minimizar ou expandir o deck com um clique sem interromper a descida.

### 2.2 OAuth PKCE Opcional (`VITE_SPOTIFY_CLIENT_ID`)
- Caso `import.meta.env.VITE_SPOTIFY_CLIENT_ID` esteja definido no ambiente de build, o `SpotifyDock.tsx` habilita fluxo **OAuth 2.0 PKCE** direto no cliente (sem expor *client secret*) para leitura de playlists do usuário conectado.
- Quando a variável não está configurada, o componente exibe nota informativa limpa mantendo o Embed iFrame 100% operacional sem erros nem avisos bloqueantes.
