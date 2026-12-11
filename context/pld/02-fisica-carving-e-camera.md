# PLD 02 — Motor de Física, Carving ICE e Câmera POV/Chase

## 1. Arquitetura de Simulação (`PhysicsEngine.ts`)

A simulação roda com passo de tempo limitado (`dt = Math.min(rawDt, 0.05)`) para impedir explosões numéricas caso o navegador sofra troca de aba ou engasgo momentâneo.

### 1.1 Estado Físico do Esquiador
O estado principal mantém:
- Posição mundial relativa ao *Floating Origin* `(x, y, z)` e distância total acumulada;
- Vetor velocidade no plano da pista + componente vertical `vy` durante voos;
- Orientação do tronco/equipamento (`heading` $\psi$), ângulo de borda atual (`edgeAngle` $\phi$) e ângulo de inclinação da pista local ($\theta$) extraído da normal da superfície $h(x, z)$;
- Estado de postura: `tucking` (`Shift`), `braking` (`S/↓`), `airborne`, `crashed`, tempo no ar, rotação acumulada no ar (`spinDeg`), *grab* ativo (`1/2/3`) e carga centrífuga instantânea em `G`.

### 1.2 Dinâmica na Neve vs. Dinâmica no Ar
1. **Componente Gravitacional da Encosta:**
   $$\vec{F}_g = m g \sin(\theta) \hat{d}_{\text{fall-line}}$$
   Calculada diretamente a partir do gradiente $(\partial h/\partial x, \partial h/\partial z)$ do terreno procedural.
2. **Carving ICE (*Ideal Carving Equation*):**
   $$\mathcal{R}(\phi) = \frac{\mathcal{R}_{sc} \cdot \cos(\phi)}{\text{agilityMul}}$$
   A taxa angular de curva no plano da pista é $\omega = v / \mathcal{R}(\phi)$ suavizada pela resposta de borda do equipamento escolhido (esqui de slalom vs. prancha freeride vs. hover-ski).
3. **Atrito Neve-Base ($\mu$) e Derrapagem (*Hockey Stop* / Cunha):**
   - Ângulo de deriva $\beta = \text{angle}(\vec{v}, \hat{f}_{\text{equip}})$.
   - Quando $\beta$ é baixo (carving alinhado), o atrito é mínimo ($\mu_{\text{carve}}$) e preserva energia.
   - Quando o jogador aciona `S/↓` ou força rotação brusca, o coeficiente escala proporcionalmente a $\sin^2(\beta)$, convertendo energia cinética em frenagem potente e disparando *spray* de neve lateral + som `spray-brake.mp3`.
4. **Arrasto Aerodinâmico e *Tuck*:**
   $$F_{\text{aero}} = \frac{1}{2} \rho_{\text{ar}} C_d A_{\text{posture}} v^2$$
   Segurar `Shift` reduz $A_{\text{posture}}$ e $C_d$ (com bônus adicional em trajes como *Arc'teryx Alpha SV Pro* e *Moncler Grenoble Titanium*).
5. **Flutuação em Powder (*Backcountry*):**
   Fora das pistas preparadas, equipamentos com maior área de flutuação (*Burton Custom X*, *Jones Flagship Pro*, *Splitboards* e *Hover-Skis*) recebem sustentação extra $F_{\text{lift}}$, perdendo menos velocidade na neve fofa.
6. **Ollie, Saltos e Pouso:**
   `Space` no solo (ou próximo ao *lip* de um *kicker*) aplica impulso vertical `vy` proporcional ao *pop* do equipamento. No ar, `Q/E` rotacionam o eixo vertical e `1/2/3` acionam *grabs* com ganho multiplicado de Honra. Pousar com desalinhamento extremo acima do limite tolerado ou bater em árvore/urso/Vala Enorme aciona *wipeout*.

---

## 2. Rig de Câmera POV, Terceira Pessoa e Neuro-Óptica (`CameraAndPOVRig.ts`)

### 2.1 Primeira Pessoa (POV Padrão)
O rig POV é o coração da imersão do ALPEN. Ele acopla à câmera um sub-grafo articulado visível ao jogador:
- **Pernas e Calça Dinâmicas:** Geometria segmentada com a cor/acabamento do traje de luxo equipado (*Rental*, *Montec*, *Arc'teryx*, *Bogner*, *Moncler*), flexionando durante *tuck*, absorvendo compressão em *carves* de alto G e encolhendo durante *grabs* aéreos.
- **Botas + Equipamento Real em `.glb`:** Carregamento via `ModelLoader.ts` de `ski-carve.glb` (par esquerdo/direito com inclinação independente de borda), `snowboard.glb`, `splitboard.glb` ou `hoverboard.glb` (com anéis emissivos ciano glacial).
- **Mãos Enluvadas + Bastões (`ski-pole.glb`):** Oscilam com o ritmo das curvas, apontam para trás durante o *aero tuck* e soltam/alcançam o equipamento ao executar *grabs* (`1/2/3`).

### 2.2 Alternância Chase Cam (`C`)
Pressionar `C` alterna suavemente para câmera *third-person chase* atrás do esquiador, revelando o corpo completo, o traje equipado, o equipamento e a silhueta do rastro na neve.

### 2.3 Efeitos Perceptivos e Segurança
- **FOV Dinâmico:** Interpolação suave de `72°` em repouso até `104°` em velocidade máxima.
- **VOR Horizon Stabilization:** O *roll* da câmera acompanha apenas uma fração amortecida do ângulo de inclinação do esquiador (`~35%`), preservando leitura natural do horizonte em curvas extremas.
- **Look-Ahead:** Pequena antecipação de *yaw* na direção da curva e inclinação sutil de *pitch* alinhada à declividade da montanha.
- **Trauma Shake Mola-Amortecedor:** Impactos aplicam impulso em um oscilador harmônico amortecido (`stiffness`, `damping`), produzindo sacudida física orgânica sem teletransportar a câmera.
- **Lanterna de Capacete (`SpotLight`):** Ativada automaticamente no modo atmosférico *Noite Tenebrosa* (e reforço em *Noite Iluminada*), projetando cone de luz focado à frente da linha de descida.
