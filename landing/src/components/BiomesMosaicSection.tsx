import { BIOME_MOSAIC } from '@/data/alpenData';

export function BiomesMosaicSection() {
  return (
    <section id="montanha" className="chapter-section">
      <div className="alpen-shell">
        <div className="mb-12">
          <h2 className="editorial-head">
            Cinco biomas orgânicos.{' '}
            <span className="editorial-head__muted">
              A montanha não tem parede invisível e cobra leitura constante do terreno.
            </span>
          </h2>
        </div>

        <div className="arch-frame">
          <div className="biome-mosaic">
            {BIOME_MOSAIC.map((tile) => (
              <article key={tile.id} className={`biome-tile ${tile.spanClass}`}>
                <img src={tile.image} alt={tile.alt} loading="lazy" />
                <div className="biome-tile__scrim" aria-hidden="true" />
                <div className="biome-tile__caption">
                  <h3 className="cell-title">{tile.title}</h3>
                  <p className="mt-1 mb-0 max-w-[48ch] text-[var(--text-sm)] leading-relaxed text-[#c6c6c0]">
                    {tile.description}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
