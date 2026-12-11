# ALPEN — Visão Completa do Produto (*Parvus Originals*)

> **Tagline:** *Precisão alpina em alumínio escovado. Desça do cume ao abismo no navegador ou no Windows.*

---

## 1. Identidade, Posicionamento e Estética

**ALPEN** é um simulador de esqui e freeride alpino em 3D desenvolvido sob o selo **Parvus Originals**. O projeto nasceu para resolver um vazio claro nos jogos web e indie de esportes de inverno: ou são arcades cartunescos sem peso nem física de borda, ou são simuladores pesados que exigem dezenas de gigabytes e placas dedicadas antes mesmo da primeira descida.

ALPEN entrega **luxo técnico minimalista** inspirado em relojoaria suíça, engenharia aeronáutica e equipamentos alpinos de alta gama:
- **Paleta Principal:** Preto obsidiana fosco (`#07090D`), grafite anodizado (`#0E1218`), alumínio escovado (`#D4DBE6` / `#8F9AA8`), ciano glacial para telemetria (`#6EE7FF`) e âmbar de alerta alpino (`#F59E0B`) / carmesim de risco letal (`#EF4444`).
- **Tipografia:** `Space Grotesk` para títulos arquitetônicos e chamadas de produto; `JetBrains Mono` em *tabular-nums* para velocidade (`KM/H`), inclinação (`°`), força G (`G`), altitude (`m`) e cronômetros de slalom.
- **Superfícies:** Painéis *glass frost* com `backdrop-filter: blur()`, bordas `1px` em hairline metálico e micro-reflexos escovados sem ruído visual.

---

## 2. Os Três Modos de Jogo e Onboarding

Antes da seleção de modos — e acessível a qualquer instante pelo menu de pausa — ALPEN apresenta um **Tutorial Interativo** com esquemático em alumínio escovado das teclas de desktop (`A/D` ou `←/→` para carving, `W/↑` impulso, `S/↓` hockey stop / derrapagem, `Shift` posição aerodinâmica *tuck*, `Space` Ollie/Salto, `Q/E` rotações aéreas, `1/2/3` Grabs no ar, `C` alternância POV/Chase, `M` mudo e `P/Esc` pausa), diagrama de polegares para mobile em modo paisagem, lições práticas de técnica alpina e aviso explícito de risco da **Vala Enorme**.

### 2.1 Aprendizado (*Ski Academy* — 6 Missões Progressivas)
Um programa estruturado de evolução técnica com coaching ao vivo no HUD, cones e portões físicos na pista e recompensa em **Pontos de Honra**:
1. **M1 — Cunha / Pizza (Controle de Velocidade):** Controlar a descida em inclinação moderada mantendo velocidade segura dentro da faixa alvo.
2. **M2 — Slalom de Cones (10 Cones):** Contornar sequencialmente 10 cones laranja-alumínio ponderados para internalizar troca de peso e antecipação de curva.
3. **M3 — Carving Paralelo (5 Carves > 28°):** Executar 5 curvas limpas com ângulo de borda superior a `28°`, desenhando trilhos nítidos na neve sem derrapar.
4. **M4 — Hockey Stop na Zona:** Atingir velocidade superior a `55 km/h` e cravar uma freada lateral precisa dentro da zona demarcada.
5. **M5 — Descida Slalom Competitiva (14 Portões):** Cruzar 14 portões articulados alternados (vermelho/azul) contra o relógio oficial.
6. **M6 — Park Air & Manobras:** Atacar o *kicker* do Freestyle Park, executar Ollie limpo e combinar rotação (`Q/E`) com Grab (`1/2/3`) antes do pouso alinhado.

### 2.2 Competição & Online
Experiência competitiva direta e sem burocracia de cadastro:
- **Identificação por Nome Apenas:** O jogador escolhe seu *callsign* na sessão (sem login, sem senha, sem e-mail).
- **Sub-eventos:**
  - *Slalom Cronometrado* (melhor tempo nos portões oficiais);
  - *Freestyle Trick Jam* (pontuação técnica em saltos, rotações e grabs);
  - *Endless Score Attack* (fluxo contínuo de honra, velocidade e desvios de risco).
- **Multiplayer Híbrido P2P + Local + AI Ghosts:** Código de sala via **PeerJS (WebRTC)** para corridas entre amigos pela internet, sincronização instantânea entre abas locais via `BroadcastChannel` e **AI Alpine Rival Ghosts** nomeados que mantêm a pista viva e competitiva mesmo solo, alimentando o **Ranking da Sessão** ao vivo.

### 2.3 Free Mode (*Endless Freeride*)
Liberdade total em uma montanha infinita configurável antes ou entre descidas:
- **4 Atmosferas de Iluminação:**
  1. *Dia* (sol alpino nítido, reflexo especular na neve);
  2. *Entardecer* (*golden hour* alaranjado com sombras longas);
  3. *Noite Iluminada* (refletores de resort azulados e luar glacial);
  4. *Noite Tenebrosa* (escuridão severa onde o `SpotLight` do capacete do esquiador é a principal fonte de leitura do terreno).
- **3 Condições Climáticas:** *Sol*, *Neve Firme* e *Nevasca* (neblina densa, vento lateral e partículas intensas).
- **Escolha Livre de Arsenal:** Seleção imediata de qualquer equipamento e traje já desbloqueado por Honra na sessão.

---

## 3. Mundo Procedural Infinito ("Minecraft Alpino") & Ameaças Vivas

O terreno de ALPEN nunca termina. Um gerador determinístico multi-ruído constrói encostas descendentes contínuas usando *Chunk Pooling* de `BufferGeometry` e **Floating Origin** (rebase de coordenadas a cada `1024 m` para eliminar qualquer tremor de ponto flutuante em longas distâncias).

Ao longo da descida, o jogador atravessa **5 biomas orgânicos**:
1. **Resort Piste:** Pistas preparadas (*groomed*), chalés alpinos, cercas de contenção e torres de teleférico animadas com gôndolas suspensas.
2. **Floresta de Pinheiros:** Bosques densos de `alpine-pine.glb` renderizados via `InstancedMesh` para máxima fluidez e risco real de colisão em alta velocidade.
3. **Freestyle Park:** Rampas (*kickers*) esculpidas na neve para saltos altos, spins e grabs.
4. **Glacier Crevasse Canyon ("Vala Enorme"):** Fissura glacial colossal cortando a montanha. Se o jogador abordar devagar demais ou hesitar na borda, **cai na vala e sofre crash letal instantâneo**; se atacar com velocidade ou Ollie bem cronometrado, atravessa o abismo e conquista **+400 Pontos de Honra**.
5. **Backcountry Bear Ridge:** Cristas selvagens fora de pista patrulhadas por **Ursos Alpinos** (`alpine-bear.glb`) animados em ronda. Passar próximo em alta velocidade gera **near-miss (+500 Pontos de Honra)** sob rugido de alerta; colidir resulta em impacto imediato.

---

## 4. Progressão Win-Win por Honra, Equipamentos Autênticos e Marcas de Luxo

Em ALPEN não existe moeda punitiva nem loja predatória:
- **Honra Nunca Cai:** Toda ação nobre — carving limpo, *near-miss* em árvores ou ursos, travessia da Vala Enorme, conclusão de missões e combos aéreos — soma **Pontos de Honra**. Quedas (*wipeouts*) geram choque visual/sonoro e reiniciam a corrida ou segmento, **jamais descontando Honra acumulada**.
- **Arsenal Autêntico (12 Equipamentos, do Básico ao Monstro):**
  - *Esquis Alpinos:* Atomic Bent 85 → Stöckli Laser WRT Pro → Zai Spada Titanium (estabilidade cirúrgica em alta velocidade);
  - *Snowboards:* Burton Ripcord → Burton Custom X Carbon → Jones Flagship Pro;
  - *Splitboards de Backcountry:* Burton Hometown Hero Split → Jones Solution Carbon Split;
  - *Hover-Skis Experimentais:* ALPEN Aero-Blade → Parvus Magneto-Hover X (levitação de baixa resistência e resposta futurista).
- **Alta Costura Alpina (5 Trajes de Luxo):**
  - *Alpine Rental* (padrão de entrada), *Montec Matte Stealth*, *Arc'teryx Alpha SV Pro*, *Bogner Fire+Ice* e *Moncler Grenoble Titanium*. Cada traje altera a paleta visível nas pernas/luvas em primeira pessoa e no modelo em terceira pessoa, além de conceder **perks passivos** (ex.: redução de arrasto aerodinâmico, melhor controle em *powder* ou bônus de manobra aérea).

---

## 5. Imersão Física, Câmera POV, Áudio Real & Spotify House

- **Primeira Pessoa por Padrão (POV):** O jogador enxerga suas pernas/calça do traje escolhido, botas, esquis/prancha carregados em `.glb` e mãos enluvadas segurando bastões (`ski-pole.glb`) que se inclinam no *carve*, recolhem no *tuck* e estendem para *grabs* no ar. A tecla `C` alterna para *Chase Cam* em terceira pessoa.
- **Sensação Fisiológica de Velocidade:** FOV dinâmico (`72° → 104°`), inclinação vestibular com estabilização de horizonte (VOR), *look-ahead* na curva, trilho 3D contínuo gravado na neve, partículas de *spray* em GPU e *trauma shake* mola-amortecedor no impacto.
- **Áudio Real Modulado:** 5 gravações MP3 reais (`carve-fast.mp3`, `spray-brake.mp3`, `snow-glide-slow.mp3`, `slope-crowd.mp3`, `lift-ambience.mp3`) controladas via Web Audio API com `playbackRate` e filtros passa-baixa dinâmicos ligados à velocidade e ao ângulo de borda.
- **Spotify House Deck:** Player acoplável no estilo *House / Melodic Electronic* ("You're In My System" vibe) via Spotify Embed iFrame API oficial, funcionando imediatamente sem login e com suporte opcional a OAuth PKCE quando configurado.

---

## 6. Entrega Dual, Landing Page $300k, Mobile Landscape e Sessão Efêmera

- **Landing Page Scroll-Driven (`/`):** Experiência de descida vertical via CSS Scroll-Driven Animations + canvas de velocidade periférica + trilho telemétrico flutuante (`Altitude 3.842m → 1.420m`, `Velocidade 0 → 148 KM/H`, `Inclinação 18° → 34°`), switch interativo das 4 atmosferas e `<dialog>` nativo acessível para download do executável Windows.
- **Browser (`/play/`) + Desktop Windows (`desktop/`):** O jogo roda direto no navegador ou como executável portátil Windows via Electron (`ALPEN-Windows-Portable.exe`), empacotados de forma unificada por `scripts/build-all.mjs`.
- **Mobile Landscape ("Deitado certin q nem Free Fire"):** Detecção de modo retrato com convite elegante para girar a tela, botão de tela cheia + `screen.orientation.lock('landscape')` e controles ergonômicos bilaterais de polegar com respeito a `dvh`/`dvw` e `safe-area-inset-*`.
- **Persistência "Saiu, Perdeu":** Uso exclusivo de `sessionStorage` para Honra, inventário desbloqueado, ranking da sessão e preferências gráficas, preservando a tensão limpa de cada sessão de jogo.
