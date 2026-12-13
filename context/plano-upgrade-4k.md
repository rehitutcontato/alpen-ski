# ALPEN — Plano Mestre de Atualização 4K, Pistas Variadas, Freestyle Jibbing & Otimização Cross-Tier

Este documento registra a arquitetura técnica da atualização **ALPEN 4K AAA**, projetada para escalar de um **PC Intel Core i5 de 3ª Geração (Intel HD Graphics 2500/4000)** em `60 FPS` no preset **Baixo**, até **4K Nativo (`3840×2160`) com texturas `1024px`, MSAA 4x, Soft Particles e SSS na neve** em **celulares top de linha** (Snapdragon 8 Gen 3/8 Elite, Apple A17–A19 Pro, Dimensity Immortalis-G720/G925) e GPUs desktop dedicadas.

---

## 1. Matriz de Otimização Cross-Tier (6 Presets)

| Preset | Público-Alvo | Escala DPR / Cap | Texturas & Anisotropia | Malha do Terreno | Sombras & IBL | Pós-FX & Soft VFX |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`ultra4k`** | Celular Top (Adreno 740/750/830, A17–A19 Pro, Immortalis-G720+) & RTX Desktop | até `3.0x` (teto `3840×2160`) | `1024×1024` (GPU Bake) · `16x` | `68×24` segs / chunk (`11` chunks) | `2048px` PCFSoft + Sky PMREM IBL | `HalfFloatType` MSAA `4x` + Bloom + `DepthTexture` Soft Particles + God Rays + Snow SSS |
| **`ultra`** | GPUs dedicadas RTX 3060 / M1–M2 / Adreno 730 | até `2.0x` | `1024×1024` (GPU Bake) · `8x` | `56×20` segs / chunk (`10` chunks) | `1536px` PCFSoft + Sky PMREM IBL | `HalfFloatType` MSAA `4x` + Bloom + `DepthTexture` Soft Particles + God Rays + Snow SSS |
| **`alto`** | GPUs intermediárias / Notebooks Iris / Apple GPU | até `1.5x` | `512×512` · `4x` | `44×16` segs / chunk (`8` chunks) | `1024px` PCF + Sky PMREM IBL | 1-pass direto + Snow SSS + Frost shader nos esquis |
| **`medio`** | Integradas modernas (UHD 7xx, Vega, MX) | `1.0x` | `256×256` · `2x` | `34×12` segs / chunk (`7` chunks) | AO de contato | Shader Standard enxuto sem sombras nem pós-FX |
| **`baixo`** | **PC Intel i5 3ª Gen (HD 2500/4000)** / Notebooks antigos | `0.85x` | `256×256` CPU leve · `1x` | `26×10` segs / chunk (`5` chunks) | AO de contato | Lambert ultrarrápido (1 lookup), LOD médio de pinheiros, 0 pós-FX |
| **`potato`** | Software WebGL / Hardware mínimo | `0.65x` | `128×128` · `1x` | `20×8` segs / chunk (`4` chunks) | Desligado | Lambert sem texturas extras, partículas mínimas |

---

## 2. Pipeline Gráfico 4K (`AlpenVfxAndPost`, `AlpineSkyAndVista`, `AlpenEngine`)

1. **GPU PBR Texture Baker (`1024×1024` em `< 3 ms`):**
   - `snowDetailTex` (`R`: micro-grão, `G`: sastrugi anisotrópico, `B`: granito Voronoi+FBM, `A`: micro-sparkle diamante).
   - `snowNormalTex` (normal map derivado em GPU do heightfield multi-oitava).
   - Texturas de materiais compartilhados (`chaletWoodTex`, `chaletStoneTex`, `barkTex`, `jibDeckTex`) e **Topsheets exclusivos por marca/equipamento** (`clearcoat: 0.92`) em `ModelLoader.ts`.
2. **Sky-Derived PMREM IBL:**
   - Substitui `RoomEnvironment` por uma cena alpina coerente com `timeOfDay` e `weather` (cúpula de céu + piso de neve refletiva) assada via `PMREMGenerator` e atualizada ao trocar horário/clima.
3. **Opaque Depth Pre-Pass + MSAA 4x `HalfFloatType`:**
   - `vfxRootGroup` isola partículas transparentes (plumas de powder, spray, faíscas de grind, flocos de neve) do mundo opaco (`opaqueGroup`), evitando feedback loops WebGL2 ao amostrar `DepthTexture` para *soft particles*.
   - `EffectComposer` usa `samples: 4` no `ultra`/`ultra4k` com fallback seguro para `samples: 0`.
4. **Snow Subsurface Scattering (SSS) & God Rays:**
   - Wrap-diffuse + translucidez azul-glacial (`vec3(0.42, 0.72, 1.0)`) contra o sol nas cristas e sulcos da pista.
   - Raios crepusculares volumétricos em 1 draw call durante Dia Alpino e Entardecer (céu limpo / neve firme).

---

## 3. Variedade de Pistas, Jib Park, Física & Experiência

1. **Curvas Banked, Zigzags Técnicos e Subidas Reais:**
   - Ciclo de `2400m` reestruturado:
     - `0–480m`: **Resort Piste** (curvas amplas *banked*, chalés PBR, gôndolas, subida panorâmica em `~290m` e jib introdutório no final).
     - `480–960m`: **Zigzag Forest** (curvas S técnicas em zigue-zague com paredes inclinadas/*berms*, cercas/redes laranja de segurança nas curvas externas e rollers rápidos).
     - `960–1450m`: **Freestyle Jib Park** (kickers + **Down-Rails**, **Funboxes** e **Rainbow Rails** em arco com halfpipe natural nas bordas).
     - `1450–1820m`: **Glacier Crevasse** (subida de embalo + queda glacial até a Vala Enorme).
     - `1820–2400m`: **Backcountry Bear Ridge** (cânion técnico sinuoso, **troncos caídos grindáveis**, pedregulhos colidíveis e ursos alpinos animados).
2. **Grind, Flips, Combos & Colisões Completas:**
   - **Grind em Rails/Funboxes/Rainbow/Troncos:** snap suave, velocidade mínima garantida, estilos dinâmicos (`50-50`, `BOARDSLIDE`, `NOSEPRESS`) e faíscas HDR douradas + pop-out com `Espaço`.
   - **Flips no ar (`W`/`S`):** Frontflip e Backflip com auto-nivelamento sutil perto da vertical.
   - **Combo Chain (`1x`–`8x`):** encadeia carving G-force, portões, grinds, flips, grabs e near-misses (Honra nunca é descontada).
   - **Colisões Reais:** árvores, rochas, chalés, torres/postes, com burst de neve, hitstop sutil e foley dedicado.
3. **Controles & Áudio:**
   - **Gamepad API** nativo com carving analógico no stick esquerdo.
   - **Carve Touch Pad deslizante** analógico no mobile + botões de Flip/Spin/Grab no ar.
   - Canais contínuos de **vento alpino** e **grind metálico**, além de foley para pouso, colisão, combo e urso.
