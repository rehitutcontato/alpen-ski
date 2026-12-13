---
name: alpen-cross-tier-optimization
description: Matriz de escalonamento extremo do ALPEN entre PC Intel i5 3a geracao (Intel HD 2500/4000 no preset Baixo a 60 FPS) e celulares flagship/desktop em 4K Ultra (ultra4k) mantendo orcamentos rigidos de draw calls, triangulos e zero-alloc.
---
# ALPEN Cross-Tier Optimization Skill (i5 3rd Gen <-> 4K Ultra)

Use esta skill ao calibrar `HardwareProfile.ts`, `catalog.ts` (`GRAPHICS_PRESETS`), resolução dinâmica, LODs de malha e loops por frame.

## Deteccao de Hardware & Limites de Resolucao

1. **PC Fraco / Intel i5 3a Geracao (`baixo`):**
   - Detecte `Intel HD Graphics 2500/3000/4000/4200/4400/4600`, `Ivy Bridge`, `Sandy Bridge`, `UHD 600-630`, `GT 2xx-7xx`, `Mali-4xx`, `Adreno 3xx-5xx` e CPUs `<= 4` threads com GPU mascarada -> recomende `baixo`.
   - No preset `baixo`: `dprCap: 0.85`, `shadows: false`, `enableBloom: false`, `enableIbl: false`, shader Lambert de 1 textura (`256px`, `anisotropy: 1`), chunks leves (`26x10` segs, alcance `5` chunks), pinheiros LOD `medium`, `trailSegments: 64`, `0` post-passes.

2. **Celular Top & Desktop 4K (`ultra4k`):**
   - Detecte `Adreno 740/750/830/840`, `Immortalis-G720/G925`, `Apple A17+` / `Apple GPU` (`dpr >= 2.5 && cores >= 6`), `RTX 3080/3090/40xx/50xx`, `RX 78xx/79xx`, `Apple M3+` -> recomende `ultra4k`.
   - Permita `dprCap: 3.0`, porem aplique **teto de pixels totais (`3840 * 2160`)** no `applyResolutionAndComposerSize()` calculando `effectiveDpr` de forma que telas mobile 3.5x não ultrapassem 4K nativo nem estourem VRAM.

3. **Orçamento Rigido & Zero-Alloc em Hot Paths:**
   - Desktop/Flagship: `drawCalls <= 300`, `triangles <= 750k`, `textures <= 60`.
   - Low-end/Mobile: `drawCalls <= 150`, `triangles <= 300k`.
   - Reutilize `Vector3`, `Quaternion`, `Matrix4` e arrays tipados (`Float32Array`) nos ticks de `PhysicsEngine`, `ProceduralWorld`, `SnowTrailAndParticles` e `CameraAndPOVRig`.
   - Mantenha **Floating Origin Rebasing** (`REBASE_STEP = 1024m`) sincronizado entre chunks, batches instanciados, marcadores dinamicos, jibs, particulas e camera.
   - Mantenha `Dynamic Resolution Scaling` ativo por padrao para segurar ~60 FPS em cenarios intensos (como Nevasca ou Freestyle Park denso).
