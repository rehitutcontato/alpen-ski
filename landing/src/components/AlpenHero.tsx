import { ArrowRight } from 'lucide-react';
import EdgeBlurMarqueeHero from '@/components/ui/edge-blur-marquee-hero';
import { HERO_MARQUEE_ROWS } from '@/data/alpenData';

export function AlpenHero() {
  return (
    <section id="topo" className="alpen-hero-stage" aria-label="ALPEN Hero">
      <EdgeBlurMarqueeHero
        rowImages={HERO_MARQUEE_ROWS}
        rows={3}
        directions={['ltr', 'rtl', 'ltr']}
        speed={30}
        draggable={true}
        dragMode="all"
        hoverPause={false}
        cardWidth={340}
        cardHeight={240}
        phoneCardWidth={168}
        phoneCardHeight={122}
        cardGap={20}
        rowGap={20}
        radius={4}
        sharp={48}
        curve={88}
        depth={68}
        blur={18}
        stretch={136}
        smear={52}
        rainbow={42}
        wobble={14}
        sideFade={6}
        edgeFade={10}
        backdrop={true}
        backdropShape="oval"
        backdropWidth={62}
        backdropHeight={72}
        backdropSoftness={26}
        backdropOpacity={95}
        backdropBlur={16}
        background="#101010"
        backdropColor="#101010"
        contentWidth={720}
      >
        <div className="flex flex-col items-center px-2 pt-8 text-center">
          <h1 className="alpen-hero-title">
            Desça a montanha em estado puro
          </h1>
          <p className="alpen-hero-copy">
            Simulador alpino em primeira pessoa com física real de carving,
            terreno glacial infinito e áudio espacial.
          </p>
          <div className="alpen-hero-actions">
            <a href="/play/" className="btn-pearl">
              Jogar no navegador
              <ArrowRight size={16} aria-hidden="true" />
            </a>
          </div>
        </div>
      </EdgeBlurMarqueeHero>
    </section>
  );
}
