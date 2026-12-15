import type { EdgeBlurMarqueeImage } from '@/components/ui/edge-blur-marquee-hero';

export const HERO_MARQUEE_ROWS: EdgeBlurMarqueeImage[][] = [
  [
    {
      src: './images/hero-pov-descent.png',
      alt: 'Visão em primeira pessoa descendo pista alpina ensolarada com spray de neve',
    },
    {
      src: './images/gallery-carve-edge.jpg',
      alt: 'Esquis de titânio e carbono inclinando em carving fechado na neve firme',
    },
    {
      src: './images/gallery-crevasse-jump.jpg',
      alt: 'Salto sobre a fenda glacial azul em alta montanha',
    },
    {
      src: './images/scroll-resort-golden.png',
      alt: 'Pista do resort alpino ao entardecer com teleférico e chalés iluminados',
    },
    {
      src: './images/gallery-pine-forest.jpg',
      alt: 'Curvas em S por entre pinheiros cobertos de neve fresca',
    },
  ],
  [
    {
      src: './images/scroll-night-headlamp.png',
      alt: 'Descida noturna recortada pelo feixe do headlamp sob nevasca',
    },
    {
      src: './images/gallery-hover-ski.jpg',
      alt: 'Protótipo experimental de hover-ski sobre rocha escura',
    },
    {
      src: './images/gallery-freestyle-kicker.jpg',
      alt: 'Rampa de freestyle iluminada por refletores noturnos',
    },
    {
      src: './images/gallery-bear-ridge.jpg',
      alt: 'Urso alpino em clareira nevada entre pinheiros',
    },
    {
      src: './images/gallery-carve-edge.jpg',
      alt: 'Aço da lâmina cortando pista preparada em alta velocidade',
    },
  ],
  [
    {
      src: './images/gallery-pine-forest.jpg',
      alt: 'Traçado fora de pista na floresta de altitude',
    },
    {
      src: './images/scroll-resort-golden.png',
      alt: 'Gôndolas e iluminação de fim de tarde sobre o vale',
    },
    {
      src: './images/hero-pov-descent.png',
      alt: 'Largada no cume glacial com visibilidade limpa',
    },
    {
      src: './images/gallery-hover-ski.jpg',
      alt: 'Anéis de sustentação magnética de baixa resistência',
    },
    {
      src: './images/gallery-crevasse-jump.jpg',
      alt: 'Travessia aérea acima da vala glacial',
    },
  ],
];

export interface AtmospherePreset {
  id: 'dia' | 'entardecer' | 'noite-iluminada' | 'noite-tenebrosa';
  name: string;
  shortDesc: string;
  timeLabel: string;
  backdropImage: string;
  tintOverlay: string;
  visibility: string;
  temperature: string;
  headlamp: string;
  description: string;
}

export const ATMOSPHERE_PRESETS: AtmospherePreset[] = [
  {
    id: 'dia',
    name: 'Dia Alpino',
    shortDesc: 'Luz solar nítida e leitura de relevo em alto contraste',
    timeLabel: '11:40 CET',
    backdropImage: './images/hero-pov-descent.png',
    tintOverlay: 'linear-gradient(180deg, rgba(16,16,16,0.12) 0%, rgba(16,16,16,0.72) 100%)',
    visibility: '4.2 km',
    temperature: '-9 °C',
    headlamp: 'Desligado',
    description:
      'Sol direto sobre cristas virgens com sombras duras para ler inclinações e antecipar a vala glacial.',
  },
  {
    id: 'entardecer',
    name: 'Entardecer',
    shortDesc: 'Reflexos dourados de fim de tarde e sombras alongadas',
    timeLabel: '17:52 CET',
    backdropImage: './images/scroll-resort-golden.png',
    tintOverlay: 'linear-gradient(180deg, rgba(28,18,12,0.18) 0%, rgba(16,16,16,0.76) 100%)',
    visibility: '2.8 km',
    temperature: '-12 °C',
    headlamp: 'Standby 20%',
    description:
      'Luz baixa aquece os chalés e torres de teleférico enquanto o vale entra rapidamente na penumbra.',
  },
  {
    id: 'noite-iluminada',
    name: 'Noite Iluminada',
    shortDesc: 'Refletores de estádio alpino e feixe frio na pista',
    timeLabel: '21:15 CET',
    backdropImage: './images/gallery-freestyle-kicker.jpg',
    tintOverlay: 'linear-gradient(180deg, rgba(12,18,28,0.22) 0%, rgba(16,16,16,0.78) 100%)',
    visibility: '1.6 km',
    temperature: '-16 °C',
    headlamp: '1.200 lm',
    description:
      'Slalom noturno cinematográfico com torres de luz recortando os saltos e cristais suspensos no ar.',
  },
  {
    id: 'noite-tenebrosa',
    name: 'Noite Tenebrosa',
    shortDesc: 'Breu total guiado apenas pelo foco do seu capacete',
    timeLabel: '01:30 CET',
    backdropImage: './images/scroll-night-headlamp.png',
    tintOverlay: 'linear-gradient(180deg, rgba(8,10,14,0.42) 0%, rgba(16,16,16,0.88) 100%)',
    visibility: '420 m',
    temperature: '-22 °C',
    headlamp: 'Máximo 2.400 lm',
    description:
      'Escuridão severa fora do cone de luz. Áudio espacial e reflexo imediato decidem a linha de descida.',
  },
];

export const WEATHER_CONDITIONS = [
  { id: 'sol', label: 'Sol', detail: 'Aderência padrão e visibilidade limpa' },
  { id: 'neve-firme', label: 'Neve Firme', detail: 'Carving preciso com +8% de velocidade final' },
  { id: 'nevasca', label: 'Nevasca', detail: 'Neblina densa, vento lateral e powder fundo' },
] as const;

export const BRAND_MARKS = [
  { name: 'Atomic', origin: 'Altenmarkt' },
  { name: 'Stöckli', origin: 'Malters' },
  { name: 'Zai', origin: 'Disentis' },
  { name: 'Burton', origin: 'Burlington' },
  { name: 'Jones', origin: 'Truckee' },
  { name: "Arc'teryx", origin: 'North Van' },
  { name: 'Bogner', origin: 'Munique' },
  { name: 'Moncler', origin: 'Grenoble' },
] as const;

export interface AudioPreviewTrack {
  id: string;
  title: string;
  subtitle: string;
  src: string;
  meta: string;
  fallbackFreq: number;
}

export const AUDIO_PREVIEW_TRACKS: AudioPreviewTrack[] = [
  {
    id: 'carve-fast',
    title: 'Carve Fast',
    subtitle: 'Lâmina cortando gelo em inclinação alta',
    src: '/play/audio/carve-fast.mp3',
    meta: '110+ km/h',
    fallbackFreq: 680,
  },
  {
    id: 'spray-brake',
    title: 'Spray Brake',
    subtitle: 'Frenagem transversal e jato de cristais',
    src: '/play/audio/spray-brake.mp3',
    meta: 'Hockey Stop',
    fallbackFreq: 440,
  },
  {
    id: 'snow-glide',
    title: 'Snow Glide',
    subtitle: 'Deslize contínuo em neve fresca de altitude',
    src: '/play/audio/snow-glide-slow.mp3',
    meta: 'Powder',
    fallbackFreq: 260,
  },
  {
    id: 'lift-ambience',
    title: 'Lift Ambience',
    subtitle: 'Vento de cume e cabos de teleférico',
    src: '/play/audio/lift-ambience.mp3',
    meta: '3.842 m',
    fallbackFreq: 180,
  },
];

export const SKI_SIDECUT_PRESETS = [
  { id: 'zai', label: 'Zai 12.8m', radius: 12.8 },
  { id: 'atomic', label: 'Atomic 14.5m', radius: 14.5 },
  { id: 'armada', label: 'Armada 16.0m', radius: 16.0 },
] as const;

export const OPTIC_FLOW_CHANNELS = [
  { name: 'Campo visual dinâmico', range: '72° a 104°', offsetPct: 12, spanPct: 76 },
  { name: 'Estabilização VOR', range: 'Horizonte ativo', offsetPct: 8, spanPct: 82 },
  { name: 'Filtro acústico dinâmico', range: 'BiquadFilter Hz', offsetPct: 22, spanPct: 64 },
  { name: 'Trauma mola-amortecedor', range: 'Resposta tátil', offsetPct: 36, spanPct: 48 },
] as const;

export const ENGINE_GUARANTEES = [
  {
    title: 'Terreno infinito sem travamento',
    description:
      'Geração determinística em chunks com Floating Origin a cada 1.024 m para manter precisão após dezenas de quilômetros.',
  },
  {
    title: 'Cinco biomas interligados',
    description:
      'Alternância orgânica entre Resort Piste, Floresta de Pinheiros, Freestyle Park, Glacier Crevasse e Backcountry Bear Ridge.',
  },
  {
    title: 'Seis perfis gráficos escaláveis',
    description:
      'Do Ultra 4K com texturas 1K e MSAA 4x ao modo Baixo calibrado para Intel HD (i5 3ª geração) e celulares a 60 FPS.',
  },
] as const;

export interface BiomeMosaicTile {
  id: string;
  title: string;
  description: string;
  image: string;
  alt: string;
  spanClass: 'biome-tile--span8' | 'biome-tile--span4' | 'biome-tile--span6';
}

export const BIOME_MOSAIC: BiomeMosaicTile[] = [
  {
    id: 'crevasse',
    title: 'Glacier Crevasse Canyon',
    description:
      'Fenda glacial aberta no setor intermediário. Velocidade e salto limpo garantem travessia com +400 pontos de honra.',
    image: './images/gallery-crevasse-jump.jpg',
    alt: 'Salto sobre fenda glacial aberta na montanha',
    spanClass: 'biome-tile--span8',
  },
  {
    id: 'bear',
    title: 'Backcountry Bear Ridge',
    description:
      'Ursos alpinos patrulham as clareiras. Desvios em alta velocidade somam +500 pontos de honra.',
    image: './images/gallery-bear-ridge.jpg',
    alt: 'Urso pardo alpino em clareira nevada entre pinheiros',
    spanClass: 'biome-tile--span4',
  },
  {
    id: 'forest',
    title: 'Floresta de Pinheiros',
    description:
      'Bosques densos instanciados em GPU que exigem leitura antecipada e trocas rápidas de borda.',
    image: './images/gallery-pine-forest.jpg',
    alt: 'Descida entre pinheiros carregados de neve ao entardecer',
    spanClass: 'biome-tile--span4',
  },
  {
    id: 'resort',
    title: 'Resort Piste e Teleférico',
    description:
      'Pistas preparadas, chalés alpinos e torres de teleférico com gôndolas animadas ao longo do vale.',
    image: './images/scroll-resort-golden.png',
    alt: 'Pista iluminada de resort alpino com teleférico ao pôr do sol',
    spanClass: 'biome-tile--span8',
  },
  {
    id: 'kicker',
    title: 'Freestyle Park Noturno',
    description:
      'Rampas esculpidas para combinar Ollie, rotações aéreas e grabs antes do alinhamento no pouso.',
    image: './images/gallery-freestyle-kicker.jpg',
    alt: 'Rampa de freestyle iluminada sob o céu noturno',
    spanClass: 'biome-tile--span6',
  },
  {
    id: 'carving',
    title: 'Trilho Real de Carving',
    description:
      'Cada curva grava rastros contínuos na neve proporcionalmente ao ângulo de inclinação da lâmina.',
    image: './images/gallery-carve-edge.jpg',
    alt: 'Esquis escavando trilha limpa na neve firme',
    spanClass: 'biome-tile--span6',
  },
];

export interface ArmoryItemSpec {
  id: string;
  name: string;
  brand: string;
  tierLabel: string;
  honorThreshold: number;
  description: string;
  image?: string;
  stats: Array<{ label: string; display: string; pct: number }>;
}

export interface ArmoryCategory {
  id: 'ski' | 'snowboard' | 'splitboard' | 'hover' | 'apparel';
  label: string;
  tagline: string;
  items: ArmoryItemSpec[];
}

export const ARMORY_CATEGORIES: ArmoryCategory[] = [
  {
    id: 'ski',
    label: 'Esquis',
    tagline:
      'Do controle ágil para aprender snowplow à precisão em carbono e pedra composta acima de 145 km/h.',
    items: [
      {
        id: 'atomic-bent-85',
        name: 'Atomic Bent 85',
        brand: 'Atomic',
        tierLabel: 'Iniciante · All-Mountain',
        honorThreshold: 0,
        description:
          'Esqui ágil de núcleo leve para dominar a cunha, curvas paralelas e primeiros saltos no park.',
        stats: [
          { label: 'Velocidade final', display: '88 km/h', pct: 52 },
          { label: 'Aderência de borda', display: '0.88x', pct: 65 },
          { label: 'Flutuação powder', display: '0.85x', pct: 55 },
        ],
      },
      {
        id: 'stockli-laser-sc',
        name: 'Stöckli Laser SC',
        brand: 'Stöckli',
        tierLabel: 'Avançado · Swiss Precision',
        honorThreshold: 1100,
        description:
          'Construção suíça sanduíche titanal que transforma cada curva em trilho cirúrgico com alta força G.',
        stats: [
          { label: 'Velocidade final', display: '118 km/h', pct: 74 },
          { label: 'Aderência de borda', display: '1.15x', pct: 86 },
          { label: 'Flutuação powder', display: '0.92x', pct: 62 },
        ],
      },
      {
        id: 'zai-spada-titanium',
        name: 'Zai Spada Titanium',
        brand: 'Zai',
        tierLabel: 'Monster · Carbon-Stone Hypercarve',
        honorThreshold: 3600,
        description:
          'Núcleo de pedra compósita e fibra de carbono para zero vibração em descida máxima.',
        stats: [
          { label: 'Velocidade final', display: '146 km/h', pct: 90 },
          { label: 'Aderência de borda', display: '1.34x', pct: 98 },
          { label: 'Flutuação powder', display: '1.10x', pct: 74 },
        ],
      },
    ],
  },
  {
    id: 'snowboard',
    label: 'Snowboards',
    tagline:
      'Perfis direcionais e twin-tip com pop explosivo para saltos no park e rotações de 360 graus.',
    items: [
      {
        id: 'burton-ripcord',
        name: 'Burton Ripcord',
        brand: 'Burton',
        tierLabel: 'Iniciante · Directional',
        honorThreshold: 300,
        description:
          'Prancha direcional perdoadora com perfil Flat Top para curvas suaves e controle imediato.',
        stats: [
          { label: 'Velocidade final', display: '92 km/h', pct: 56 },
          { label: 'Impulso de salto', display: '1.02x', pct: 72 },
          { label: 'Flutuação powder', display: '1.12x', pct: 74 },
        ],
      },
      {
        id: 'burton-process',
        name: 'Burton Process Flying V',
        brand: 'Burton',
        tierLabel: 'Avançado · Park Freestyle',
        honorThreshold: 950,
        description:
          'Pop explosivo nos kickers do Freestyle Park, projetada para spins rápidos e grabs no ar.',
        stats: [
          { label: 'Velocidade final', display: '108 km/h', pct: 66 },
          { label: 'Impulso de salto', display: '1.24x', pct: 88 },
          { label: 'Flutuação powder', display: '1.18x', pct: 78 },
        ],
      },
      {
        id: 'burton-custom-x',
        name: 'Burton Custom X Carbon',
        brand: 'Burton',
        tierLabel: 'Pro · Carbon Big Air',
        honorThreshold: 2400,
        description:
          'Carbono em 45 graus para precisão em halfpipes, alta velocidade e pousos comprometidos.',
        stats: [
          { label: 'Velocidade final', display: '128 km/h', pct: 80 },
          { label: 'Impulso de salto', display: '1.32x', pct: 94 },
          { label: 'Flutuação powder', display: '1.22x', pct: 82 },
        ],
      },
    ],
  },
  {
    id: 'splitboard',
    label: 'Splitboards',
    tagline:
      'Chassi bipartido com travas anodizadas para máxima sustentação em neve profunda fora de pista.',
    items: [
      {
        id: 'burton-flight-split',
        name: 'Burton Flight Attendant Split',
        brand: 'Burton',
        tierLabel: 'Backcountry · Touring Split',
        honorThreshold: 1400,
        description:
          'Splitboard bipartida com travas anodizadas para flutuação superior em neve fofa fora de pista.',
        stats: [
          { label: 'Velocidade final', display: '112 km/h', pct: 68 },
          { label: 'Aderência de borda', display: '1.06x', pct: 80 },
          { label: 'Flutuação powder', display: '1.36x', pct: 90 },
        ],
      },
      {
        id: 'jones-solution-split',
        name: 'Jones Solution Carbon Split',
        brand: 'Jones',
        tierLabel: 'Expedição · Deep Powder',
        honorThreshold: 2800,
        description:
          'Referência em backcountry extremo que corta cristas de gelo e desliza sem afundar no pó.',
        stats: [
          { label: 'Velocidade final', display: '126 km/h', pct: 78 },
          { label: 'Aderência de borda', display: '1.18x', pct: 88 },
          { label: 'Flutuação powder', display: '1.46x', pct: 96 },
        ],
      },
    ],
  },
  {
    id: 'hover',
    label: 'Hover-Skis',
    tagline:
      'Protótipos experimentais de levitação magnética desbloqueados apenas por mérito técnico na pista.',
    items: [
      {
        id: 'alpen-aero-blade',
        name: 'ALPEN Aero-Blade',
        brand: 'ALPEN Lab',
        tierLabel: 'Protótipo · Hover-Ski',
        honorThreshold: 4800,
        image: './images/gallery-hover-ski.jpg',
        description:
          'Propulsão magnética de efeito solo que elimina atrito na neve funda e amplia o salto.',
        stats: [
          { label: 'Velocidade final', display: '152 km/h', pct: 92 },
          { label: 'Aderência de borda', display: '1.26x', pct: 93 },
          { label: 'Flutuação powder', display: '1.50x', pct: 97 },
        ],
      },
      {
        id: 'parvus-magneto-hover',
        name: 'Parvus Magneto-Hover X',
        brand: 'Parvus Originals',
        tierLabel: 'Apex · Levitação Quântica',
        honorThreshold: 7500,
        image: './images/gallery-hover-ski.jpg',
        description:
          'Anéis de levitação criogênica projetados para cruzar a Vala Enorme e liderar o cronômetro.',
        stats: [
          { label: 'Velocidade final', display: '168 km/h', pct: 100 },
          { label: 'Aderência de borda', display: '1.35x', pct: 100 },
          { label: 'Flutuação powder', display: '1.55x', pct: 100 },
        ],
      },
    ],
  },
  {
    id: 'apparel',
    label: 'Alta Costura',
    tagline:
      'Trajes visíveis em primeira e terceira pessoa com bônus reais de aerodinâmica, visão na nevasca e manobras.',
    items: [
      {
        id: 'montec-stealth',
        name: 'Montec Matte Stealth',
        brand: 'Montec',
        tierLabel: '+8% Estabilidade Aero',
        honorThreshold: 600,
        description:
          'Corte minimalista preto obsidiana com costuras seladas e zíperes ciano gelo.',
        stats: [
          { label: 'Aerodinâmica', display: '+8%', pct: 68 },
          { label: 'Estabilidade térmica', display: '+10%', pct: 72 },
        ],
      },
      {
        id: 'arcteryx-alpha-sv',
        name: "Arc'teryx Alpha SV Pro",
        brand: "Arc'teryx",
        tierLabel: '+25% Visibilidade na Nevasca',
        honorThreshold: 1500,
        description:
          'Membrana GORE-TEX PRO alpina com leitura nítida da pista mesmo sob nevascas fechadas.',
        stats: [
          { label: 'Visão em nevasca', display: '+25%', pct: 92 },
          { label: 'Estabilidade térmica', display: '+20%', pct: 86 },
        ],
      },
      {
        id: 'bogner-fire-ice',
        name: 'Bogner Fire+Ice',
        brand: 'Bogner',
        tierLabel: '+15% Honra em Carving G-Force',
        honorThreshold: 3000,
        description:
          'Silhueta em carmesim e ouro escovado desenhada para curvas agressivas de alta força G.',
        stats: [
          { label: 'Bônus de Carving', display: '+15%', pct: 88 },
          { label: 'Aerodinâmica', display: '+5%', pct: 74 },
        ],
      },
      {
        id: 'moncler-grenoble',
        name: 'Moncler Grenoble Titanium',
        brand: 'Moncler',
        tierLabel: '+20% Pontos de Trick & Prestígio',
        honorThreshold: 5500,
        description:
          'Acabamento em alumínio escovado com bônus máximo em manobras aéreas e velocidade.',
        stats: [
          { label: 'Bônus de Tricks', display: '+20%', pct: 98 },
          { label: 'Aerodinâmica', display: '+8%', pct: 84 },
        ],
      },
    ],
  },
];

export const HONOR_PILLARS = [
  {
    title: 'Zero deduções',
    detail: 'Quedas reiniciam seu ritmo, mas nunca descontam a Honra conquistada na sessão.',
  },
  {
    title: 'Desbloqueio por mérito',
    detail: 'Cada equipamento do Básico ao Hover-Ski é liberado apenas por técnica na encosta.',
  },
  {
    title: 'Perks físicos reais',
    detail: 'Os trajes alteram sua silhueta em primeira pessoa e melhoram aerodinâmica e visão.',
  },
  {
    title: 'Progresso salvo no dispositivo',
    detail: 'Honra, pranchas e trajes salvos em banco local (IndexedDB) sem cadastro nem senhas.',
  },
] as const;

export const GAME_MODES = [
  {
    id: 'academy',
    title: 'Ski Academy',
    subtitle: '6 missões guiadas na pista',
    summary:
      'Domine snowplow, slalom em 10 cones, carving acima de 28 graus, hockey stop na zona, descida de 14 portões e salto com spin no park.',
    detail: 'Coaching ao vivo no HUD com progressão imediata em Pontos de Honra.',
  },
  {
    id: 'competition',
    title: 'Competição e Online',
    subtitle: 'Slalom, Trick Jam e P2P',
    summary:
      'Escolha seu nome único na sessão sem precisar de login. Corra contra rivais de IA, abas locais ou amigos via código de sala PeerJS.',
    detail: 'Ranking compartilhado em tempo real para Slalom, Freestyle e Score Attack.',
  },
  {
    id: 'free',
    title: 'Free Mode Infinito',
    subtitle: '4 atmosferas e 3 climas',
    summary:
      'Combine Dia, Entardecer, Noite Iluminada ou Noite Tenebrosa com Sol, Neve Firme ou Nevasca e desça sem fronteiras.',
    detail: 'Troque livremente entre qualquer equipamento e traje já desbloqueados.',
  },
] as const;

export const SPOTIFY_HOUSE_TRACKS = [
  {
    id: 'deep-house',
    style: 'deep-house',
    title: 'Deep House · Kerri Chandler Radio',
    artist: "You're In My System & Clássicos",
    bpm: 124,
    vibe: 'Deep House · Grooves hipnóticos para linhas limpas de carving',
  },
  {
    id: 'house',
    style: 'house',
    title: 'House · Startup Founder & Housewerk',
    artist: 'Melodic & Club House',
    bpm: 126,
    vibe: 'Melodic & Club House · Energia contínua em alta velocidade',
  },
  {
    id: 'funk',
    style: 'funk',
    title: 'Funk · Party Funk Radio',
    artist: 'Funk BR & Automotivo',
    bpm: 130,
    vibe: 'Funk de pista · Grave pesado para descidas agressivas',
  },
  {
    id: 'hoodtrap',
    style: 'hoodtrap',
    title: 'Hoodtrap · LARP MIX & Slowed Radio',
    artist: '808 Underground & Dark Slowed',
    bpm: 142,
    vibe: 'Hoodtrap & Slowed · Clima noturno para freestyle e neve pesada',
  },
] as const;
