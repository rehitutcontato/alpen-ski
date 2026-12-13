---
name: alpen-4k-snow-rendering
description: 'Renderizacao 4K e shaders de neve AAA em Three.js/WebGL2 para o projeto ALPEN: GPU texture baking 1024px, Sky PMREM IBL, MSAA HalfFloatType, Snow Subsurface Scattering (SSS), DepthTexture soft particles e God Rays NaN-safe.'
---
# ALPEN 4K Snow & Alpine Rendering Skill

Use esta skill ao evoluir ou manter o pipeline grafico 3D (`AlpenVfxAndPost.ts`, `AlpineSkyAndVista.ts`, `AlpenEngine.ts`, `ProceduralWorld.ts`, `SnowTrailAndParticles.ts`, `ModelLoader.ts`).

## Regras Obrigatorias de Renderizacao 4K WebGL2

1. **GPU Texture Baking (Zero Travamento na CPU):**
   - Texturas procedurais `>= 512px` (`512x512` e `1024x1024`) DEVEM ser assadas na GPU em 1 draw call via `WebGLRenderTarget` com `RepeatWrapping` e `generateMipmaps = true`.
   - Use CPU `DataTexture` apenas para fallbacks `<= 256px` ou quando `softGL === true`.
   - Aplique `tex.anisotropy = Math.min(presetCfg.anisotropy, renderer.capabilities.getMaxAnisotropy())` em texturas de terreno, topsheets e fachadas.

2. **Sky-Derived PMREM IBL (Nunca RoomEnvironment em Cena Externa):**
   - Gere `scene.environment` assando um mini domo de ceu alpino + solo nevado coerente com `timeOfDay` (`dia`, `entardecer`, `noite-iluminada`, `noite-tenebrosa`) e `weather`.
   - Recalcule ao trocar horario/clima e ajuste `scene.environmentIntensity` (`0.75` dia, `0.65` entardecer, `0.30` noite iluminada, `0.10` noite tenebrosa).

3. **MSAA 4x em HalfFloatType + Opaque Depth Pre-Pass:**
   - No `EffectComposer`, configure `samples: cfg.postMsaaSamples` (`4` no `ultra`/`ultra4k`) com fallback automatico para `samples: 0` se `WebGL2` ou driver rejeitar.
   - Para *soft particles* com `DepthTexture` (`THREE.FloatType`), isole particulas e VFX transparentes em `vfxRootGroup`.
   - **Regra critica anti-feedback-loop:** antes de renderizar o `depthTarget`, defina `vfxRootGroup.visible = false` (e oculte cones/raios volumetricos), renderize a cena opaca no `depthTarget`, restaure `vfxRootGroup.visible = true` e só entao chame `composer.render()`.

4. **Snow Subsurface Scattering (SSS) & PBR de Materiais:**
   - Combine micro-normal map 4K com wrap-diffuse + translucidez azul-glacial (`vec3(0.42, 0.72, 1.0)`) contra `uSunDir` em neve compactada e cristas.
   - Separe superficies por rugosidade extrema: gelo vivo (`roughness ~0.10-0.14`), neve fresca (`0.60-0.78`), granito (`0.92`) e esquis em POV (`MeshPhysicalMaterial` com `clearcoat: 0.92` + topsheet dedicado por marca).

5. **Seguranca GLSL ES 3.0 (Zero Tela Preta):**
   - Nunca use palavras reservadas GLSL como identificadores: `active`, `sample`, `smooth`, `output`, `input`, `filter`, `common`, `partition`.
   - Proteja todo `pow(x, p)` com `pow(max(0.0001, x), p)` (ou `x * x` para quadrado) e todo `normalize(v)` com `normalize(v + vec3(1e-5))` para evitar propagacao de `NaN` no `UnrealBloomPass`.
   - Sempre defina `customProgramCacheKey` unico em qualquer material com `onBeforeCompile`.
