export interface TelemetryStage {
  id: string;
  label: string;
  sector: string;
  elevationRange: string;
}

export interface AudioPreviewTrack {
  id: string;
  title: string;
  subtitle: string;
  src: string;
  badge: string;
  fallbackFreq: number;
}

export interface AtmospherePreset {
  id: 'dia' | 'entardecer' | 'noite-iluminada' | 'noite-tenebrosa';
  name: string;
  code: string;
  skyNote: string;
  backdropImage: string;
  tintGradient: string;
  visibility: string;
  temperature: string;
  headlamp: string;
  description: string;
}

export interface ArmoryCategory {
  id: 'skis' | 'snowboards' | 'splitboards' | 'hover' | 'apparel';
  label: string;
  tagline: string;
  tiers: Array<{
    tier: 'BASIC' | 'PRO' | 'MONSTER';
    name: string;
    craftRef: string;
    description: string;
    stats: Array<{ label: string; value: number }>;
  }>;
}

export interface GameModeItem {
  id: string;
  number: string;
  title: string;
  summary: string;
  tags: string[];
}

export interface HouseTrackItem {
  id: string;
  title: string;
  artist: string;
  bpm: number;
  vibe: string;
}

export const AUDIO_PREVIEW_TRACKS: AudioPreviewTrack[] = [
  {
    id: 'carve-fast',
    title: 'Carve Fast — Aço no Gelo',
    subtitle: 'Corte de lâmina em alta inclinação (R = R_sc cos φ)',
    src: '/play/audio/carve-fast.mp3',
    badge: '110+ KM/H',
    fallbackFreq: 680,
  },
  {
    id: 'spray-brake',
    title: 'Spray Brake — Hockey Stop',
    subtitle: 'Derrapagem transversal e jato de cristais na borda',
    src: '/play/audio/spray-brake.mp3',
    badge: 'FRENAGEM',
    fallbackFreq: 440,
  },
  {
    id: 'snow-glide',
    title: 'Snow Glide — Powder Suave',
    subtitle: 'Flutuação silenciosa em neve fresca acima de 1.800m',
    src: '/play/audio/snow-glide-slow.mp3',
    badge: 'FLOAT',
    fallbackFreq: 260,
  },
  {
    id: 'lift-ambience',
    title: 'Lift Ambience — Teleférico',
    subtitle: 'Vento de altitude e cabos de aço antes da largada',
    src: '/play/audio/lift-ambience.mp3',
    badge: 'CUME 3.842M',
    fallbackFreq: 180,
  },
];

export const ATMOSPHERE_PRESETS: AtmospherePreset[] = [
  {
    id: 'dia',
    name: 'Dia',
    code: '11:40 CET · HIGH ALPS',
    skyNote: 'Contraste máximo e brilho glacial no cume',
    backdropImage: './images/hero-pov-descent.png',
    tintGradient:
      'linear-gradient(155deg, rgba(14, 34, 58, 0.35), rgba(7, 9, 13, 0.72))',
    visibility: '4.2 KM',
    temperature: '-9 °C',
    headlamp: 'STANDBY',
    description:
      'Sol rasante sobre cristas virgens com sombras duras para leitura precisa de inclinação e valas.',
  },
  {
    id: 'entardecer',
    name: 'Entardecer',
    code: '17:52 CET · GOLDEN RIDGE',
    skyNote: 'Luz âmbar de resort alpino e reflexos metálicos',
    backdropImage: './images/scroll-resort-golden.png',
    tintGradient:
      'linear-gradient(155deg, rgba(84, 42, 16, 0.42), rgba(7, 9, 13, 0.76))',
    visibility: '2.8 KM',
    temperature: '-12 °C',
    headlamp: 'AUTO 20%',
    description:
      'Brilho dourado aquece os pinheiros enquanto o vale escurece rapidamente rumo às pistas técnicas.',
  },
  {
    id: 'noite-iluminada',
    name: 'Noite Iluminada',
    code: '21:15 CET · FLOODLIT RUN',
    skyNote: 'Torres de refletor + feixe de capacete em alta velocidade',
    backdropImage: './images/scroll-night-headlamp.png',
    tintGradient:
      'linear-gradient(155deg, rgba(16, 36, 64, 0.56), rgba(7, 9, 13, 0.82))',
    visibility: '1.6 KM',
    temperature: '-16 °C',
    headlamp: '1.200 LM',
    description:
      'Slalom noturno cinematográfico: luz fria de estádio alpino recortando cristais suspensos no ar.',
  },
  {
    id: 'noite-tenebrosa',
    name: 'Noite Tenebrosa',
    code: '01:30 CET · BLACKOUT',
    skyNote: 'Apenas seu headlamp contra a tempestade e ursos',
    backdropImage: './images/scroll-night-headlamp.png',
    tintGradient:
      'linear-gradient(155deg, rgba(4, 7, 14, 0.82), rgba(7, 9, 13, 0.94))',
    visibility: '420 M',
    temperature: '-22 °C',
    headlamp: 'MAX 2.400 LM',
    description:
      'Breu total fora do cone de luz. Som espacial e instinto definem quem sobrevive à vala enorme.',
  },
];

export const WEATHER_CONDITIONS = [
  { id: 'sol', label: 'Sol', detail: 'Aderência máxima · Drag padrão' },
  { id: 'neve-firme', label: 'Neve Firme', detail: 'Carving cirúrgico · +8% velocidade' },
  { id: 'nevasca', label: 'Nevasca', detail: 'Visibilidade reduzida · Powder profundo' },
] as const;

export const ARMORY_CATEGORIES: ArmoryCategory[] = [
  {
    id: 'skis',
    label: 'Skis',
    tagline: 'Do controle escolar em cunha à lâmina de titânio de Copa do Mundo.',
    tiers: [
      {
        tier: 'BASIC',
        name: 'ALPEN Alpine-01',
        craftRef: 'Insp. Atomic / Stöckli Entry',
        description:
          'Raio dócil e flexão progressiva para dominar snowplow, J-turn e transição paralela.',
        stats: [
          { label: 'CARVE', value: 64 },
          { label: 'VELOC.', value: 62 },
          { label: 'FLOAT', value: 58 },
        ],
      },
      {
        tier: 'PRO',
        name: 'Stöckli Laser Carbon',
        craftRef: 'Insp. Zai / Stöckli Race',
        description:
          'Núcleo laminado em fibra de carbono para railroad carving com precisão sub-grau.',
        stats: [
          { label: 'CARVE', value: 88 },
          { label: 'VELOC.', value: 85 },
          { label: 'FLOAT', value: 72 },
        ],
      },
      {
        tier: 'MONSTER',
        name: 'Bomber Titanium Apex',
        craftRef: 'Insp. Bomber / Armada Monster',
        description:
          'Estabilidade brutal acima de 140 km/h com resposta imediata sobre gelo azul e valas.',
        stats: [
          { label: 'CARVE', value: 98 },
          { label: 'VELOC.', value: 99 },
          { label: 'FLOAT', value: 84 },
        ],
      },
    ],
  },
  {
    id: 'snowboards',
    label: 'Snowboards',
    tagline: 'Rocker agressivo para powder profundo, grabs e rotações limpas.',
    tiers: [
      {
        tier: 'BASIC',
        name: 'Burton Process Core',
        craftRef: 'Insp. Burton All-Mountain',
        description:
          'Twin direcional equilibrado para primeiras descidas laterais e curvas encadeadas.',
        stats: [
          { label: 'CARVE', value: 62 },
          { label: 'VELOC.', value: 64 },
          { label: 'FLOAT', value: 74 },
        ],
      },
      {
        tier: 'PRO',
        name: 'Jones Flagship Carbon',
        craftRef: 'Insp. Jones Freeride',
        description:
          'Bordas Traction Tech que mordem inclinações de 34° sem perder sustentação no pó.',
        stats: [
          { label: 'CARVE', value: 84 },
          { label: 'VELOC.', value: 86 },
          { label: 'FLOAT', value: 91 },
        ],
      },
      {
        tier: 'MONSTER',
        name: 'ALPEN Obsidian Swallowtail',
        craftRef: 'Insp. Custom Alpine Powder',
        description:
          'Rabeta recortada de alta flutuação + torque explosivo para saltos de 180° e 360°.',
        stats: [
          { label: 'CARVE', value: 92 },
          { label: 'VELOC.', value: 95 },
          { label: 'FLOAT', value: 99 },
        ],
      },
    ],
  },
  {
    id: 'splitboards',
    label: 'Splitboards',
    tagline: 'Engenharia bi-partida com travas anodizadas para travessias remotas.',
    tiers: [
      {
        tier: 'BASIC',
        name: 'Touring Twin-Half',
        craftRef: 'Split Entry',
        description:
          'Prancha divisível com travas centrais em alumínio para subir cristas e descer firme.',
        stats: [
          { label: 'CARVE', value: 66 },
          { label: 'VELOC.', value: 65 },
          { label: 'FLOAT', value: 78 },
        ],
      },
      {
        tier: 'PRO',
        name: 'Jones Solution Ultralight',
        craftRef: 'Insp. Jones Carbon Split',
        description:
          'Chassi aliviado que reduz fadiga em nevasca mantendo rigidez torsional de descida.',
        stats: [
          { label: 'CARVE', value: 86 },
          { label: 'VELOC.', value: 84 },
          { label: 'FLOAT', value: 93 },
        ],
      },
      {
        tier: 'MONSTER',
        name: 'Zai Monolith Split-X',
        craftRef: 'Insp. Zai Alpine Craft',
        description:
          'Juntas CNC sem folga e amortecimento magnético para enfrentar terrenos de geleira.',
        stats: [
          { label: 'CARVE', value: 94 },
          { label: 'VELOC.', value: 92 },
          { label: 'FLOAT', value: 98 },
        ],
      },
    ],
  },
  {
    id: 'hover',
    label: 'Hover-Skis',
    tagline: 'Protótipos experimentais de levitação magnética desbloqueados por honra.',
    tiers: [
      {
        tier: 'BASIC',
        name: 'Aero-Blade Mk.I',
        craftRef: 'ALPEN Lab Prototype',
        description:
          'Anéis de sustentação reduzem o atrito viscoso em neve úmida mantendo curvas suaves.',
        stats: [
          { label: 'CARVE', value: 76 },
          { label: 'VELOC.', value: 84 },
          { label: 'FLOAT', value: 95 },
        ],
      },
      {
        tier: 'PRO',
        name: 'Aero-Blade Cryo-V2',
        craftRef: 'Titanium Ring Array',
        description:
          'Propulsão lateral assistida que estabiliza aterrissagens após cruzar a Vala Enorme.',
        stats: [
          { label: 'CARVE', value: 89 },
          { label: 'VELOC.', value: 94 },
          { label: 'FLOAT', value: 98 },
        ],
      },
      {
        tier: 'MONSTER',
        name: 'ALPEN Singularity Hover',
        craftRef: 'Honor Prestige Tier',
        description:
          'Zero arrasto na camada limite. Feixes ciano-gelo iluminam a pista em Noite Tenebrosa.',
        stats: [
          { label: 'CARVE', value: 99 },
          { label: 'VELOC.', value: 100 },
          { label: 'FLOAT', value: 100 },
        ],
      },
    ],
  },
  {
    id: 'apparel',
    label: 'Luxury Apparel',
    tagline: 'Indumentária técnica de alta costura alpina com perks reais de física e manobras.',
    tiers: [
      {
        tier: 'BASIC',
        name: 'Montec Dune Shell',
        craftRef: 'Insp. Montec Technical',
        description:
          'Perk: +10% resistência térmica em nevasca e visibilidade nítida do HUD lateral.',
        stats: [
          { label: 'AERO', value: 72 },
          { label: 'TRICKS', value: 74 },
          { label: 'CLIMA', value: 82 },
        ],
      },
      {
        tier: 'PRO',
        name: 'Arc’teryx Rush Alpine',
        craftRef: 'Insp. Arc’teryx Gore-Tex Pro',
        description:
          'Perk: -12% arrasto aerodinâmico (Cd·A) e recuperação rápida de equilíbrio pós-salto.',
        stats: [
          { label: 'AERO', value: 90 },
          { label: 'TRICKS', value: 86 },
          { label: 'CLIMA', value: 94 },
        ],
      },
      {
        tier: 'MONSTER',
        name: 'Moncler × Bogner Apex',
        craftRef: 'Insp. Moncler / Bogner Couture',
        description:
          'Perk: Libera assinatura visual de rastro cromado e bônus de multiplicador em manobras 360°.',
        stats: [
          { label: 'AERO', value: 97 },
          { label: 'TRICKS', value: 98 },
          { label: 'CLIMA', value: 99 },
        ],
      },
    ],
  },
];

export const GAME_MODES: GameModeItem[] = [
  {
    id: 'academy',
    number: 'MODO 01',
    title: 'Tutorial & Ski Academy',
    summary:
      'Drills reais guiados por cones: Snowplow, J-Turn, Parallel Carving, Hockey Stop e Railroad Carving com feedback de ângulo.',
    tags: ['Missões com Cones', 'Zero Punição', 'Progressão Real'],
  },
  {
    id: 'competition',
    number: 'MODO 02',
    title: 'Competição & Online',
    summary:
      'Slalom e Downhill cronometrados por portões articulados. Identidade por nome único e ranking peer-to-peer em tempo real.',
    tags: ['Slalom Gates', 'PeerJS Online', 'Ranking de Tempo'],
  },
  {
    id: 'free',
    number: 'MODO 03',
    title: 'Free Mode Infinito',
    summary:
      'Escolha Dia, Entardecer, Noite Iluminada ou Noite Tenebrosa com Sol, Neve Firme ou Nevasca. Explore sem limites de fronteira.',
    tags: ['4 Atmosferas', '3 Climas', 'Chunk Infinito'],
  },
];

export const SPOTIFY_HOUSE_TRACKS: HouseTrackItem[] = [
  {
    id: 'system',
    title: "You're In My System (Alpine Mix)",
    artist: 'Parvus House Curated',
    bpm: 124,
    vibe: 'Deep House · Subgrave quente para carving contínuo',
  },
  {
    id: 'glacier',
    title: 'Glacier Telemetry 04:00',
    artist: 'Zurich Midnight Club',
    bpm: 126,
    vibe: 'Melodic House · Arpejos frios sincronizados com Optic Flow',
  },
  {
    id: 'crevasse',
    title: 'Whiteout Afterhours',
    artist: 'Engadin Modular',
    bpm: 128,
    vibe: 'Driving Tech · Energia máxima na aproximação da Vala Enorme',
  },
];
