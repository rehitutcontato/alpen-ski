# PLD 03 — Mundo Procedural Infinito, Biomas e Desafios Letais

## 1. Geração Determinística Estilo Minecraft (`ProceduralWorld.ts`)

O terreno de ALPEN é contínuo e infinito na direção de descida (`-Z` ou eixo longitudinal configurado), gerado por funções matemáticas puras parametrizadas por *seed* (permitindo pistas idênticas entre jogadores no modo Competição e treinos consistentes na Ski Academy).

### 1.1 Composição da Função de Altura $h(x, z)$
$$h(x, z) = -\text{baseSlope} \cdot z + \text{macroRidge}(x, z) + \text{microRelief}(x, z) - \text{crevasseMask}(x, z) + \text{kickerMask}(x, z)$$

- **Declive Base Progressivo:** Varia suavemente entre `18°` (trechos de resort e aprendizado) e `34°` (paredões técnicos de *backcountry*), garantindo aceleração constante sem platôs mortos.
- **Chunk Pooling & Skirts:** Os chunks de terreno (`BufferGeometry` com malha regular e normais analíticas) são mantidos em um *pool* fixo ao redor do jogador. Quando um chunk fica para trás, sua geometria é recalculada à frente e reutilizada sem novas alocações de memória. Bordas descendentes (*skirts*) fecham qualquer fresta entre chunks adjacentes.
- **Floating Origin (`1024 m`):** Sempre que a distância percorrida atinge múltiplos de `1024 m`, todas as entidades da cena (chunks, obstáculos, ursos, portões, partículas e fita de rastro) sofrem translação compensatória de volta à origem, garantindo precisão geométrica infinita.

---

## 2. Os 5 Biomas da Montanha

1. **Resort Piste (Pista Preparada):**
   - Corredor central de neve compactada (baixo atrito, alta fidelidade de *carving*), ladeado por cercas de proteção, chalés alpinos e torres de teleférico (`chairlift-tower.glb`) com cabos e gôndolas suspensas em movimento contínuo.
2. **Floresta de Pinheiros (*Alpine Forest*):**
   - Árvores `alpine-pine.glb` distribuídas com ruído azulado/estratificado fora do eixo principal da pista e em trechos *backcountry*, renderizadas via `InstancedMesh` (uma única chamada de desenho por lote). Colidir com troncos causa *wipeout* imediato; passar rente em alta velocidade concede bônus de Honra por *near-miss*.
3. **Freestyle Park:**
   - Rampas esculpidas (*kickers*) com ângulo de saída elevado e zona de pouso limpa em declive, preparadas para combos de `Space` + `Q/E` + `1/2/3`.
4. **Glacier Crevasse Canyon ("Vala Enorme"):**
   - Fissura glacial profunda e larga que corta transversalmente segmentos específicos da descida, sinalizada visualmente por placas/desnível abrupto e variação de tonalidade de gelo ciano.
   - **Regra Mecânica Letal:**
     - Se o jogador atravessar abaixo da velocidade crítica de salto ou sem impulso suficiente, cai dentro da fenda, acionando colisão letal imediata com trauma shake e aviso de falha por velocidade insuficiente.
     - Se atacar em alta velocidade ou executar um *Ollie* limpo sobre o vão, voa sobre a vala e ganha **+400 Pontos de Honra**.
5. **Backcountry Bear Ridge:**
   - Cristas selvagens fora da pista onde **Ursos Alpinos** (`alpine-bear.glb`) patrulham transversalmente a neve.
   - Possuem estado de ronda e reação de proximidade (alerta/rugido quando o esquiador entra no raio de detecção).
   - **Near-miss** em velocidade alta rende **+500 Pontos de Honra**; colisão direta derruba o esquiador.

---

## 3. Atmosferas, Clima e Rastro 3D (`SnowTrailAndParticles.ts`)

### 3.1 Combinação Atmosfera × Clima
- **4 Iluminações (Free Mode & Showcase):**
  - *Dia:* Luz solar direta brilhante, céu alpino límpido, névoa distante azul-clara.
  - *Entardecer:* Luz rasante dourada, sombras longas na neve, gradiente quente-frio no horizonte.
  - *Noite Iluminada:* Luar frio + postes/refletores de pista em resort, excelente contraste de bordas.
  - *Noite Tenebrosa:* Visibilidade externa mínima, exigindo leitura pelo facho da lanterna de capacete (`SpotLight`).
- **3 Climas:** *Sol* (neve seca e rápida), *Neve Firme* (gelo veloz de alto G), *Nevasca* (redução da distância de neblina `FogExp2`, precipitação volumétrica densa e sensação de isolamento).

### 3.2 Rastro de Carving e Partículas
- **Trilho 3D Contínuo:** Fita poligonal em buffer circular que grava dois sulcos paralelos (ou faixa única para snowboard/hover) diretamente acima da altura $h(x, z)$ do terreno sempre que o jogador está no chão, escurecendo levemente conforme o ângulo de borda $\phi$.
- **Spray & Speed Streaks:** Emissor GPU de partículas de neve projetadas lateralmente durante *carves* acima de `25°` e freadas `S/↓`, somado a linhas periféricas de velocidade escaladas pelo fluxo óptico acima de `75 km/h`.
