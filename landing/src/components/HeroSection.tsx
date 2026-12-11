interface HeroSectionProps {
  onOpenDownload: () => void;
}

export function HeroSection({ onOpenDownload }: HeroSectionProps) {
  return (
    <section className="section-block hero-section" id="summit">
      <div className="hero-card">
        <div className="hero-brand-row">
          <div className="hero-logo-frame">
            <img
              src="./images/alpen-logo-mark.png"
              alt="Emblema ALPEN"
              width={66}
              height={66}
            />
          </div>
          <div className="hero-parvus-badge">
            <span aria-hidden="true" />
            PARVUS ORIGINALS
          </div>
        </div>

        <h1 className="hero-title">ALPEN</h1>
        <p className="hero-subtitle">
          Descida alpina em primeira pessoa forjada em alumínio anodizado, física
          real de carving e mundo glacial infinito. Sinta o aço morder o gelo a{' '}
          <strong>148 KM/H</strong> direto no navegador ou no desktop Windows.
        </p>

        <div className="hero-cta-row">
          <a href="/play/" className="btn-primary-alu">
            JOGAR NO NAVEGADOR
            <svg
              width="16"
              height="16"
              viewBox="0 0 16 16"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M3 8h10M9 4l4 4-4 4"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </a>

          <button
            type="button"
            className="btn-secondary-glass"
            onClick={onOpenDownload}
          >
            BAIXAR PARA WINDOWS
            <svg
              width="16"
              height="16"
              viewBox="0 0 16 16"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M8 2.5v7.5m0 0l-3-3m3 3l3-3M3 13h10"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        </div>

        <div className="hero-specs-strip">
          <div className="hero-spec-item">
            <strong>3.842m → 1.420m</strong>
            <span>Desnível Contínuo</span>
          </div>
          <div className="hero-spec-item">
            <strong>R = R_sc cos(φ)</strong>
            <span>Carving Dinâmico</span>
          </div>
          <div className="hero-spec-item">
            <strong>4 Atmosferas</strong>
            <span>Dia ao Blackout Noturno</span>
          </div>
          <div className="hero-spec-item">
            <strong>Win-Win Honor</strong>
            <span>Zero Pay-to-Win</span>
          </div>
        </div>
      </div>

      <div className="hero-scroll-cue" aria-hidden="true">
        <span className="hero-scroll-cue__line" />
        ROLE PARA INICIAR A DESCIDA · TELEMETRIA AO VIVO
      </div>
    </section>
  );
}
