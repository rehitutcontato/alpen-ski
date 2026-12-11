# PLD 04 — Equipamentos, Marcas de Luxo e Progressão Win-Win

## 1. Filosofia Econômica: Honra Win-Win (Zero Punição)

Em **ALPEN**, não existe "moeda comprável" nem penalidade regressiva. O sistema utiliza **Pontos de Honra (*Honor Points*)** com duas regras absolutas:
1. **Saldo Monotônico:** Pontos de Honra ganhos durante uma sessão **nunca são subtraídos**. Desbloquear um equipamento ou traje verifica apenas `honorPoints >= item.unlockHonor` (dignidade acumulada), sem gastar nem zerar o placar do jogador.
2. **Sem Pay-to-Win:** Todo o arsenal do básico ao experimental é conquistado exclusivamente por perícia na montanha (carving limpo, slalom, saltos com grabs, travessia da Vala Enorme e *near-miss* em ursos/pinheiros).

---

## 2. Catálogo de Equipamentos (`catalog.ts` — 12 Modelos em 4 Categorias)

Cada item possui parâmetros físicos reais injetados no `PhysicsEngine.ts` e aponta para um modelo `.glb` dedicado em `public/models/`:

| Categoria | Tier | Marca & Modelo | Modelo `.glb` | Perfil Técnico & Física |
| :--- | :--- | :--- | :--- | :--- |
| **Ski** | Básico | Atomic Bent 85 | `ski-carve.glb` | Equilíbrio tolerante para aprendizado e cunha |
| **Ski** | Avançado | Stöckli Laser WRT Pro | `ski-carve.glb` | Sidecut preciso, resposta imediata em gelo |
| **Ski** | Monstro | Zai Spada Titanium | `ski-carve.glb` | Estabilidade extrema acima de 130 km/h e alto G |
| **Snowboard** | Básico | Burton Ripcord | `snowboard.glb` | Flex suave, fácil transição de borda |
| **Snowboard** | Avançado | Burton Custom X Carbon | `snowboard.glb` | Pop explosivo em kickers e alta aderência |
| **Snowboard** | Monstro | Jones Flagship Pro | `snowboard.glb` | Flutuação superior em powder e controle em declive |
| **Splitboard** | Avançado | Burton Hometown Hero Split | `splitboard.glb` | Estabilidade off-piste com baixo afundamento |
| **Splitboard** | Monstro | Jones Solution Carbon Split | `splitboard.glb` | Precisão leve de expedição em backcountry |
| **Hover-Ski** | Experimental | ALPEN Aero-Blade | `hoverboard.glb` | Atrito reduzido por colchão aerodinâmico |
| **Hover-Ski** | Monstro | Parvus Magneto-Hover X | `hoverboard.glb` | Levitação ciano-glacial, velocidade e ollie máximos |

*(Nota: o catálogo completo em `catalog.ts` soma 12 equipamentos ordenados por `unlockHonor`, mantendo progressão clara entre iniciante, intermediário, pro e protótipos experimentais.)*

---

## 3. Catálogo de Trajes de Luxo (5 Marcas com Perks e Manobras)

Os trajes alteram visualmente as pernas/calça e luvas na câmera POV, o conjunto do esquiador na câmera Chase e desbloqueiam vantagens passivas reais:

| Traje | Marca | Estética | Perk & Bônus de Gameplay |
| :--- | :--- | :--- | :--- |
| **Alpine Rental** | Padrão ALPEN | Grafite utilitário + detalhes laranja | Disponível desde o início (`0` Honra) |
| **Montec Matte Stealth** | Montec | Preto fosco tático minimalista | Bônus de estabilidade em manobras iniciais |
| **Arc'teryx Alpha SV Pro** | Arc'teryx | GORE-TEX técnico titânio/azul glacial | Redução de arrasto em clima *Nevasca* e *backcountry* |
| **Bogner Fire+Ice** | Bogner | Luxo esportivo alto contraste | Multiplicador de pontuação em *carves* e *slalom* |
| **Moncler Grenoble Titanium** | Moncler | Alumínio anodizado + acabamento alta costura | Redução máxima de arrasto em *tuck* e bônus aéreo em *grabs* |

---

## 4. Persistência Efêmera de Sessão ("Saiu, Perdeu")

Conforme a decisão de design **"Saiu, Perdeu"**:
- Todo o estado de progressão (`honorPoints`, `unlockedEquipmentIds`, `unlockedApparelIds`, `equippedEquipmentId`, `equippedApparelId`, `completedMissions`, `playerName`, `sessionLeaderboard` e `graphicsPreset`) é serializado exclusivamente em `window.sessionStorage`.
- Ao fechar a aba do navegador ou encerrar o app Windows, a sessão é encerrada de forma limpa — preservando o espírito de corrida/jornada autêntica de montanha.
- Um botão explícito **"Resetar Sessão"** no menu principal e no Armory limpa imediatamente `sessionStorage` para reiniciar do zero sob demanda.
