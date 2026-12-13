---
name: alpen-ski-track-freestyle
description: Design e fisica de pistas alpinas variadas (curvas banked, zigzags, subidas/rollers), park jibs (down-rails, funboxes, rainbow rails, troncos), mecanica de grind, flips, combos, colisoes completas e controles analogicos no ALPEN.
---
# ALPEN Track Variety, Freestyle Jibbing & Game Feel Skill

Use esta skill ao editar geometria de pistas (`ProceduralWorld.ts`), fisica (`PhysicsEngine.ts`), rig/animacoes (`CameraAndPOVRig.ts`), eventos/controles (`AlpenEngine.ts`, `MobileTouchControls.tsx`) e foley (`AudioEngine.ts`).

## Arquitetura de Pistas Variadas

1. **Curvas Banked & Zigzags Sem Degraus:**
   - Estruture `getPisteCenterX(absZ)` por zonas dentro do ciclo de `2400m` usando `smoothstep` nas transicoes entre biomas para continuidade C1 da pista:
     - Resort: curvas amplas fluidas.
     - Floresta Zigzag: curvas S fechadas em zigue-zague com cercas/redes de seguranca nas bordas externas.
     - Freestyle Park: corredor amplo para alinhar saltos e jibs com paredes suaves de halfpipe nas laterais.
     - Glacier Approach & Bear Ridge: abordagem em subida + couloir sinuoso.
   - Aplique **banked berms**: meça a curvatura local de `getPisteCenterX` e eleve suavemente o lado externo da curva para sustentar carving de alta força G.

2. **Subidas Reais & Rollers:**
   - Inclua rampas ascendentes reais (`+3.5m` a `+7.5m`) e sequencias de rollers/camelbacks no perfil longitudinal `getElevationProfile`.
   - Em `PhysicsEngine.ts`, quando `gravAlongHeading < 0` (subida), reforce o impulso de remada (`W`) para que o jogador vença a subida com tecnica, enquanto quem entra embalado em `tuck` (`Shift`) ganha ar limpo na crista.

3. **Estruturas Jib ("bater em cima e mandar manobra") & Grind Physics:**
   - Suporte `down-rail`, `funbox`, `rainbow-rail` e `log-jib` (troncos caidos no backcountry) orientados pela tangente da pista (`yaw`).
   - Snap ao grind quando o esquiador estiver dentro da largura da estrutura, entre `startAbsZ` e `endAbsZ`, e proximo ao topo `sampleJibHeight(jib, absZ)`.
   - Durante `grinding === true`: trave suavemente no trilho com velocidade minima de deslize, permita alternar estilo (`50-50`, `BOARDSLIDE`, `NOSEPRESS`), emita faiscas HDR douradas (`emissive > 1.2`) + som metalico e permita `Ollie pop-out` (`Espaco`) a qualquer momento.

4. **Flips, Combos, Colisoes & Controles:**
   - No ar, `W`/`S` executam Frontflip/Backflip (`airBodyPitchOffset`) com leve auto-alinhamento ao soltar perto da vertical.
   - Mantenha `Combo Chain` (`1x`..`8x`, janela de `4.5s`) somando carving G-force, portoes, grinds, flips, grabs e near-misses sem jamais punir Honra acumulada (regra Win-Win).
   - Checar colisao real contra arvores, rochas, chales e torres/postes, acionando explosao de neve + hitstop/delay dramatico antes do modal de queda.
   - Suporte nativo a **Gamepad API** (stick analogico) e **Carve Touch Pad** deslizante no mobile.
