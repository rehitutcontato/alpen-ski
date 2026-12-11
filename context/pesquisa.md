# ALPEN — Pesquisa Técnica, Biomecânica, Neuro-Óptica e Arquitetura

Este documento consolida os fundamentos científicos, esportivos, de *game feel* e de engenharia que sustentam cada decisão de implementação do **ALPEN**.

---

## 1. Dinâmica Real do Esqui Alpino e Equação Ideal do Carving

No esqui moderno com geometria *parabolic/sidecut*, uma curva limpa (*railroad carve*) não ocorre por derrapagem lateral, mas pelo arco geométrico imposto pela flexão da lâmina de aço contra a neve compactada sob um ângulo de inclinação de borda (*edge angle*) $\phi$.

### 1.1 Equação Ideal do Raio de Carving
$$\mathcal{R}(\phi) = \mathcal{R}_{sc} \cdot \cos(\phi)$$

Onde:
- $\mathcal{R}_{sc}$ é o raio nominal de *sidecut* do equipamento (por exemplo, `14 m` em um esqui de slalom/carving ágil ou `21 m` em um freeride longo);
- $\phi \in [0, \phi_{\max}]$ é o ângulo de inclinação da borda em relação à normal do plano inclinado da pista.

Quando $\phi \to 0$, o esqui segue praticamente reto ($\mathcal{R} \to \mathcal{R}_{sc}$ ou infinito sem pressão); ao inclinar o corpo até $\phi = 45^\circ$, o raio de curva cai para $\approx 0{,}707 \cdot \mathcal{R}_{sc}$, permitindo curvas fechadas com perda mínima de energia cinética.

### 1.2 Força Centrípeta e Carga em G
Durante uma curva em velocidade escalar $v$, a aceleração centrípeta normal à trajetória é:
$$F_c = \frac{m \cdot v^2}{\mathcal{R}(\phi)}$$

Combinada à componente normal da gravidade sobre uma encosta de ângulo $\theta$, a reação total sobre a borda atinge múltiplas vezes o peso corporal ($G_{\text{load}} = \sqrt{(g \cos\theta)^2 + (v^2/\mathcal{R})^2} / g$). Essa carga real alimenta tanto o HUD de telemetria quanto a deformação visual do trilho na neve e a compressão da suspensão corporal da câmera.

### 1.3 Forças Longitudinais: Gravidade, Atrito de Coulomb + Viscoso e Arrasto Aerodinâmico
A aceleração ao longo da direção de movimento obedece à soma vetorial:
$$m \frac{dv}{dt} = m g \sin(\theta) - F_f - F_{\text{aero}}$$

1. **Atrito Neve-Base ($F_f$ — Modelo Misto Coulomb + Derrapagem Viscosa):**
   $$F_f = \mu(v, \phi, \text{derrapagem}, \text{superfície}) \cdot F_N$$
   - Em *carving* puro (baixo ângulo de deriva), predomina o atrito cinético de película líquida microscópica ($\mu \approx 0{,}02 - 0{,}04$ em neve firme).
   - Em *hockey stop* ou cunha/pizza (alto ângulo de ataque transversal entre a orientação do esqui e o vetor velocidade), o atrito cresce abruptamente por cisalhamento da neve ($\mu_{\text{slide}} \gg \mu_{\text{glide}}$), gerando forte desaceleração e pluma de *spray*.
2. **Arrasto Aerodinâmico ($F_{\text{aero}}$):**
   $$F_{\text{aero}} = \frac{1}{2} \rho_{\text{ar}} C_d A(\text{postura}) v^2$$
   Onde a área frontal efetiva $A$ cai drasticamente quando o jogador pressiona `Shift` (*aero tuck*), permitindo velocidades terminais acima de `140 km/h` em trechos íngremes.
3. **Flutuação em Neve Profunda (*Powder Buoyancy*):**
   Em zonas fora de pista (*backcountry*), além do afundamento viscoso, ocorre empuxo hidrodinâmico proporcional à área da prancha/esqui e ao quadrado da velocidade:
   $$F_b = \rho_{\text{neve}} V_{\text{sub}} g + F_{\text{lift}}(v, \alpha_{\text{ataque}})$$
   Pranchas *freeride* e *splitboards* oferecem maior área de sustentação (*float*) em *powder*, reduzindo a perda de velocidade em comparação a esquis estreitos de pista.

---

## 2. Neuro-Óptica Humana, Fluxo Periférico e Estabilização Vestibular

A sensação de velocidade de **ALPEN** evita o erro clássico de simplesmente exagerar valores numéricos no HUD; ela replica mecanismos perceptivos reais do sistema visual humano:

1. **Via Magnocelular e Fluxo Óptico Periférico:**
   Células ganglionares magnocelulares na retina periférica são altamente sensíveis a contraste rápido e movimento radial. O uso de **streaks periféricos** em tela (em canvas/GPU) e partículas de neve próximas à câmera aciona essa leitura visceral sem poluir a fóvea central, onde o jogador lê os portões, árvores e a borda da Vala Enorme.
2. **FOV Dinâmico Escalonado por Velocidade:**
   O campo de visão vertical escala suavemente de `72°` (em repouso / baixa velocidade) até `104°` (em *tuck* máximo acima de `120 km/h`), comprimindo lateralmente a profundidade e ampliando a taxa de fluxo periférico.
3. **Estabilização Vestíbulo-Ocular (VOR) do Horizonte:**
   Na vida real, quando um esquiador inclina o tronco a `40°` em um *carve*, o reflexo vestíbulo-ocular compensa parcialmente o *roll* da cabeça para manter o horizonte legível. Aplicar 100% da inclinação do corpo na câmera causa náusea; aplicar ~`30%–45%` de *roll* amortecido com *look-ahead* na direção da curva entrega imersão extrema sem fadiga visual.
4. **Chatter de Alta Frequência e Trauma Shake Mola-Amortecedor:**
   Micro-vibrações no gelo (*speed chatter*) em alta velocidade utilizam ruído amortecido proporcional à carga na borda, enquanto colisões e quedas acionam um sistema **spring-damper** de trauma ($\ddot{x} = -k x - c \dot{x}$) que decai organicamente até o repouso.

---

## 3. Psicologia de Fluxo (*r/skiing* Flow State) e Progressão Pedagógica Real

Relatos recorrentes de esquiadores avançados descrevem três sensações-assinatura que o *game feel* de ALPEN prioriza:
- **G-Force Trenches:** A transição de uma borda para outra no *carving*, onde o corpo parece "comprimido contra um trilho invisível" antes de ser lançado para a curva seguinte.
- **Powder Weightlessness:** O silêncio relativo e a leveza flutuante ao sair da pista batida para neve fofa intocada.
- **Consequência Espacial:** A tensão real de ler a linha antes de um abismo glacial ou bosque fechado.

Para traduzir isso em jogabilidade acessível, as 6 missões do modo **Aprendizado (Ski Academy)** seguem a progressão pedagógica real das escolas alpinas internacionais:
1. **Cunha / Pizza (*Snowplow / Wedge*):** Controle simétrico de velocidade sem pânico.
2. **Curva em J (*J-Turn*):** Uso da inclinação inicial para fechar o arco para cima da linha de queda e reduzir velocidade naturalmente.
3. **Paralelo em Trilho Largo (*Wide-Track Parallel*):** Sincronização das duas pernas e transferência de peso.
4. **Hockey Stop:** Rotação brusca transversal das lâminas para frenagem de emergência.
5. **Railroad Carving:** Condução limpa em alta velocidade sobre as bordas metálicas com ângulo superior a `28°`.
6. **Freestyle Progression:** *Ollie* no *lip* do *kicker*, estabilização de eixo, *Grabs* (`1/2/3`) e rotações `180°/360°` (`Q/E`) com aterrissagem alinhada à inclinação do *landing*.

---

## 4. Curadoria de Marcas Autênticas e Tiers de Equipamento

A progressão do arsenal respeita a hierarquia real da cultura alpina e *freeride*:
- **Esquis Alpinos:** **Atomic** (versatilidade *all-mountain* / *Bent 85*) → **Stöckli** (precisão suíça *Laser WRT*) → **Zai** (*Spada Titanium*, artesanato suíço exótico de fibra de carbono e pedra/titânio). Complemento de referência técnica: **Armada** (*freestyle*) e **Bomber** (luxo artesanal).
- **Snowboards & Splitboards:** **Burton** (*Ripcord* iniciante → *Custom X Carbon* alta resposta; *Hometown Hero Split* para travessia) e **Jones** (*Flagship Pro* e *Solution Carbon Split*, referência mundial em *backcountry* extremo).
- **Conceito Proprietário Futurista:** **ALPEN Aero-Blade** e **Parvus Magneto-Hover X** como ápice experimental desbloqueável exclusivamente por mérito de Honra.
- **Vestuário Técnico de Luxo (Apparel):** **Montec** (estética *matte stealth* contemporânea), **Arc'teryx** (*Alpha SV Pro* técnico de expedição), **Bogner** (*Fire+Ice* herança alpina de luxo) e **Moncler** (*Grenoble Titanium* alta costura de montanha).

---

## 5. Mundo Infinito Estilo Minecraft, Floating Origin e Anti-Lag

Simular quilômetros infinitos de descida em WebGL exige três técnicas combinadas para evitar perda de precisão (*float32 jitter*) e quedas de quadro (*frame drops*):
1. **Ruído Determinístico Multi-Oitava:** Altura $h(x, z)$ composta por macro-declive constante descendente + cristas senoidais/Simplex + depressões de bioma + máscara analítica para a **Vala Enorme** (*glacier crevasse*). Como a função é pura e determinística, qualquer cliente ou reconexão gera exatamente a mesma montanha para a mesma *seed*.
2. **Chunk Pooling com Saia (*Skirts*):** Malhas de terreno pré-alocadas e recicladas atrás da câmera, eliminando alocação contínua de `Float32Array` e pressão no *Garbage Collector*.
3. **Floating Origin Rebase (`1024 m`):** Ao cruzar múltiplos de `1024 m`, o mundo inteiro (chunks, obstáculos, partículas e câmera) é deslocado de volta para perto de `(0, 0, 0)`, mantendo coordenadas dentro da zona de precisão sub-milimétrica do `float32` na GPU.
4. **InstancedMesh para Florestas e Obstáculos:** Centenas de pinheiros (`alpine-pine.glb`) são desenhados em uma única *draw call* por chunk ou lote, garantindo 60 FPS mesmo nos presets *Baixo* e *Anti-Lag / Potato*.

---

## 6. Web Audio em Tempo Real e Integração Spotify House

- **Mapeamento Físico de Áudio:** Em vez de disparar *one-shots* repetitivos, o `AudioEngine.ts` mantém *loops* contínuos das gravações reais (`carve-fast.mp3`, `spray-brake.mp3`, `snow-glide-slow.mp3`, `slope-crowd.mp3`, `lift-ambience.mp3`) modulados via `AudioParam.setTargetAtTime()`:
  - O ganho e o `playbackRate` de `snow-glide-slow` acompanham a velocidade linear;
  - O ganho e a frequência de corte de `BiquadFilterNode` de `carve-fast` respondem à força lateral e ao ângulo de borda;
  - `spray-brake` entra proporcionalmente ao índice de derrapagem (*slide factor*).
- **Spotify Embed iFrame API + PKCE OAuth:**
  - A API oficial `https://open.spotify.com/embed/iframe-api/v1` permite embutir e controlar playlists *House* (inspiradas na energia melódica de *"You're In My System"*) imediatamente no navegador sem exigir chave de API ou conta de desenvolvedor.
  - Um fluxo **OAuth PKCE** (`VITE_SPOTIFY_CLIENT_ID`) é suportado como melhoria opcional para usuários que queiram conectar biblioteca própria, sem jamais bloquear a experiência padrão.

---

## 7. Trade-off Electron vs Tauri no Windows Sem Rust/Cargo

Embora **Tauri** produza binários menores, sua compilação no Windows depende obrigatoriamente da *toolchain* **Rust / Cargo** e do compilador MSVC (`link.exe`), ausentes no ambiente alvo. **Electron + `electron-builder`** permite:
- Empacotar diretamente o bundle `game-web/dist` em Node.js puro sem compilação nativa Rust;
- Gerar executável portátil (`ALPEN-Windows-Portable.exe`) ou pacote `.zip` portátil com aceleração de hardware Chromium/WebGL garantida e suporte nativo a tela cheia (`F11`) e atalhos de janela;
- Manter assinatura desabilitada de forma limpa (`signAndEditExecutable: false`, `CSC_IDENTITY_AUTO_DISCOVERY=false`) para builds locais reprodutíveis.
