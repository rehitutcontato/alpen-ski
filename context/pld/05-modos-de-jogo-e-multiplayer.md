# PLD 05 — Modos de Jogo, Ski Academy e Multiplayer P2P

## 1. Fluxo de Entrada: Tutorial Interativo Obrigatório/Reabrível

Antes de escolher um modo (e acessível a qualquer momento pelo menu de pausa `P` / `Esc`), o usuário passa por uma tela de **Tutorial Interativo** em alumínio escovado contendo:
- **Esquemático Desktop:** `A/D` ou `←/→` (carving/borda), `W/↑` (impulso/remada), `S/↓` (hockey stop / derrapagem), `Shift` (*aero tuck*), `Space` (Ollie/Salto), `Q/E` (giro 180°/360° no ar), `1/2/3` (Grabs aéreos), `C` (alternar câmera POV / Terceira Pessoa), `M` (mudo rápido) e `P/Esc` (pausa);
- **Diagrama Mobile Paisagem:** Posicionamento ergonômico de polegares esquerdo (direção + freio/tuck) e direito (salto, spins e grabs);
- **Lições de Técnica & Risco:** Explicação visual de *cunha vs. carving paralelo*, uso do *hockey stop* e alerta claro sobre a **Vala Enorme** (velocidade alta ou *Ollie* obrigatório).

---

## 2. Modo 1 — Aprendizado (*Ski Academy*: 6 Missões)

Cada missão gera objetos físicos reais na encosta (`training-cone.glb`, `slalom-gate.glb` e rampas do *Freestyle Park*) e exibe *coaching* dinâmico no HUD:

| Missão | Objetivo Técnico | Critério de Conclusão | Recompensa |
| :--- | :--- | :--- | :--- |
| **M1 — Cunha / Pizza** | Controle inicial de velocidade em pista leve | Manter velocidade controlada na descida até a linha de chegada | Honra Win-Win + desbloqueio inicial |
| **M2 — Slalom de Cones** | Antecipação e troca de borda entre obstáculos | Contornar sequencialmente **10 cones** (`training-cone.glb`) | Honra + avanço para carving |
| **M3 — Carving Paralelo** | Condução limpa sobre a lâmina sem derrapar | Executar **5 carves** com inclinação de borda `> 28°` | Honra + liberação de equipamentos intermediários |
| **M4 — Hockey Stop na Zona** | Frenagem de emergência controlada | Ultrapassar `55 km/h` e parar completamente dentro da zona marcada | Honra + domínio de frenagem |
| **M5 — Descida Slalom Competitiva** | Precisão em ritmo de prova | Cruzar **14 portões alternados** (`slalom-gate.glb`) dentro do tempo alvo | Honra + certificação de slalom |
| **M6 — Park Air & Manobras** | Expressão aérea e pouso alinhado | Saltar no *kicker* e completar combo de **Spin (`Q/E`) + Grab (`1/2/3`)** com pouso limpo | Honra alta + graduação da Academy |

---

## 3. Modo 2 — Competição & Online

Projetado para competitividade instantânea sem fricção de conta:
- **Identificação por Nome Apenas:** O jogador digita seu nome de pista (ex.: `KAI-CH`) e entra direto; zero cadastro ou servidor central obrigatório.
- **Sub-eventos Selecionáveis:**
  1. **Slalom Cronometrado:** Menor tempo oficial cruzando portões alternados com penalidade de tempo por portão perdido.
  2. **Freestyle Trick Jam:** Pontuação acumulada por amplitude aérea, spins, grabs e limpeza no pouso dentro do tempo da bateria.
  3. **Endless Score Attack:** Sobrevivência e pontuação contínua somando *carves*, *near-misses* em pinheiros/ursos e travessia da Vala Enorme.
- **Arquitetura de Sincronização Híbrida:**
  - **PeerJS (WebRTC P2P):** Host cria um código de sala compartilhável; convidados conectam via código de sala e trocam estado leve de posição, orientação, equipamento/traje e pontuação em tempo real.
  - **`BroadcastChannel` Local:** Sincroniza automaticamente múltiplas abas abertas no mesmo navegador para testes instantâneos e partidas locais sem rede externa.
  - **AI Alpine Rival Ghosts:** Corredores fantasmas com nomes de atletas alpinos simulam linhas paralelas determinísticas na pista, garantindo adversários e um **Ranking da Sessão** ativo mesmo offline.

---

## 4. Modo 3 — Free Mode (*Endless Freeride*)

Modo aberto em montanha infinita onde o jogador define livremente:
- **Horário / Atmosfera:** *Dia*, *Entardecer*, *Noite Iluminada* ou *Noite Tenebrosa*;
- **Clima:** *Sol*, *Neve Firme* ou *Nevasca*;
- **Setup Completo:** Qualquer combinação de equipamento e traje já desbloqueada por Honra na sessão.
