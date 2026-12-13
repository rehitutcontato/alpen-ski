import { BRAND_MARKS } from '@/data/alpenData';

export function BrandCraftStrip() {
  return (
    <section
      className="border-y border-[var(--border)] bg-[#101010] py-14"
      aria-label="Marcas de engenharia e alta costura representadas no simulador"
    >
      <div className="alpen-shell">
        <p className="m-0 text-center text-[var(--text-sm)] text-[var(--ink-muted)]">
          Silhuetas e equipamentos inspirados nas oficinas alpinas de referência
        </p>

        <div className="mt-8 grid grid-cols-2 gap-x-6 gap-y-6 sm:grid-cols-4 lg:grid-cols-8">
          {BRAND_MARKS.map((brand) => (
            <div
              key={brand.name}
              className="flex flex-col items-center justify-center text-center"
            >
              <span
                className="text-[1.0625rem] tracking-[0.04em] text-[#8d8d89] transition-colors duration-200 hover:text-[var(--ink)]"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                {brand.name}
              </span>
              <span className="mt-0.5 text-[var(--text-sm)] text-[#5e5e5a]">
                {brand.origin}
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
