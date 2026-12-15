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

## 2. Integração ALPEN Sound Deck (`SpotifyDock.tsx` + `useYouTubePlayer.ts`)

Para garantir **músicas completas (sem corte de 30s)** desde a abertura do jogo em qualquer navegador ou dispositivo (sem login obrigatório), o simulador utiliza o **YouTube IFrame Player API (`YT.Player`)** espelhando as faixas reais das playlists Spotify curadas.

### 2.1 Player Persistente Sem Corte de 30s (`useYouTubePlayer.ts`)
- Injeta `https://www.youtube.com/iframe_api` imediatamente ao abrir `/play/`, criando um único `<iframe>` persistente com `playsinline=1`, `enablejsapi=1` e `referrerpolicy="strict-origin-when-cross-origin"` (com suporte em `game-web/index.html`, `vercel.json`, `serve-dist.mjs` e `desktop/main.cjs` para evitar o YouTube Error 153).
- O `<iframe>` permanece montado em segundo plano quando o usuário fecha/minimiza o Deck ou inicia uma descida touch no mobile, com controles de fila (`Prev`, `Play/Pause`, `Next`, `Shuffle`, progresso `mm:ss / mm:ss`, tracklist clicável e auto-skip em caso de indisponibilidade).
- Exposição de volume dedicado **`audio.music`** (`0–100%`) no mixer de áudio ([SettingsModal.tsx](file:///home/antigravity/rehitutcontato/alpen-ski/game-web/src/components/SettingsModal.tsx)) e no Deck, coordenado com `audio.master` e Mute (`M`).

### 2.2 Catálogo Espelho Multi-Estilo (`spotifyCatalog.ts`)
- **Deep House (padrão):** *Kerri Chandler Radio* (`15` faixas completas)
- **House:** *Startup Founder* (`15` faixas) & *Housewerk* (`10` faixas)
- **Funk:** *Party Funk Radio* (`16` faixas, incluindo *Super Funk* — Young Madz, CPski)
- **Hoodtrap:** *LARP MIX* (`15` faixas) & *addiction - Slowed Radio* (`15` faixas)
- Aceita qualquer link de vídeo ou playlist do YouTube / YouTube Music (`parseYouTubeInput`), mantém deep-link `?style=` vindo da Landing Page e fornece atalhos de exportação 1-clique para **"Abrir playlist no YouTube"** e **"Abrir no Spotify"**.


