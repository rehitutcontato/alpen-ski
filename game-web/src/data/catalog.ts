import {
  ApparelItem,
  EquipmentItem,
  EquipmentStats,
  GearRatings,
  GraphicsPreset,
  LeaderboardEntry,
  MissionDef,
  MountainSectorId,
  TimeOfDay,
} from '../types/game';

export const EQUIPMENT_CATALOG: EquipmentItem[] = [
  // SKIS (5)
  {
    id: 'atomic-bent-85',
    name: 'Atomic Bent 85',
    brand: 'Atomic',
    category: 'ski',
    tierLabel: 'Iniciante · All-Mountain',
    honorThreshold: 0,
    modelFile: 'ski-carve.glb',
    accentColor: '#38BDF8',
    description:
      'Esqui ágil de núcleo leve para dominar a cunha, curvas paralelas e primeiros saltos no park.',
    stats: {
      topSpeed: 88,
      carveRadiusM: 14.5,
      edgeGrip: 0.88,
      powderFloat: 0.85,
      ollieBoost: 0.95,
      airSpinRate: 1.0,
      aeroDragFactor: 1.04,
    },
  },
  {
    id: 'armada-arv-96',
    name: 'Armada ARV 96',
    brand: 'Armada',
    category: 'ski',
    tierLabel: 'Intermediário · Freeride Twin',
    honorThreshold: 450,
    modelFile: 'ski-carve.glb',
    accentColor: '#F59E0B',
    description:
      'Twin-tip equilibrado entre pista dura e powder lateral, com excelente resposta em giros aéreos.',
    stats: {
      topSpeed: 102,
      carveRadiusM: 16.0,
      edgeGrip: 0.96,
      powderFloat: 1.05,
      ollieBoost: 1.08,
      airSpinRate: 1.12,
      aeroDragFactor: 0.98,
    },
  },
  {
    id: 'stockli-laser-sc',
    name: 'Stöckli Laser SC',
    brand: 'Stöckli',
    category: 'ski',
    tierLabel: 'Avançado · Swiss Precision',
    honorThreshold: 1100,
    modelFile: 'ski-carve.glb',
    accentColor: '#EF4444',
    description:
      'Construção suíça sanduíche titanal: transforma cada curva em trilho cirúrgico com alta força G.',
    stats: {
      topSpeed: 118,
      carveRadiusM: 13.5,
      edgeGrip: 1.15,
      powderFloat: 0.92,
      ollieBoost: 1.02,
      airSpinRate: 1.0,
      aeroDragFactor: 0.9,
    },
  },
  {
    id: 'bomber-pro-carve',
    name: 'Bomber Pro Carve',
    brand: 'Bomber',
    category: 'ski',
    tierLabel: 'Elite · Race Titanium',
    honorThreshold: 2000,
    modelFile: 'ski-carve.glb',
    accentColor: '#E2E8F0',
    description:
      'Lâmina de competição com reforço duplo em titânio para estabilidade brutal acima de 125 km/h.',
    stats: {
      topSpeed: 132,
      carveRadiusM: 15.2,
      edgeGrip: 1.24,
      powderFloat: 0.96,
      ollieBoost: 1.05,
      airSpinRate: 1.05,
      aeroDragFactor: 0.84,
    },
  },
  {
    id: 'zai-spada-titanium',
    name: 'Zai Spada Titanium',
    brand: 'Zai',
    category: 'ski',
    tierLabel: 'Monster · Carbon-Stone Hypercarve',
    honorThreshold: 3600,
    modelFile: 'ski-carve.glb',
    accentColor: '#22D3EE',
    description:
      'Obra-prima suíça com núcleo de pedra compósita e fibra de carbono: zero vibração, aderência absoluta.',
    stats: {
      topSpeed: 146,
      carveRadiusM: 12.8,
      edgeGrip: 1.34,
      powderFloat: 1.1,
      ollieBoost: 1.14,
      airSpinRate: 1.12,
      aeroDragFactor: 0.78,
    },
  },

  // SNOWBOARDS (3)
  {
    id: 'burton-ripcord',
    name: 'Burton Ripcord',
    brand: 'Burton',
    category: 'snowboard',
    tierLabel: 'Iniciante · Directional',
    honorThreshold: 300,
    modelFile: 'snowboard.glb',
    accentColor: '#60A5FA',
    description:
      'Prancha direcional perdoadora com perfil Flat Top para curvas suaves e controle instantâneo.',
    stats: {
      topSpeed: 92,
      carveRadiusM: 12.2,
      edgeGrip: 0.92,
      powderFloat: 1.12,
      ollieBoost: 1.02,
      airSpinRate: 1.08,
      aeroDragFactor: 1.0,
    },
  },
  {
    id: 'burton-process',
    name: 'Burton Process Flying V',
    brand: 'Burton',
    category: 'snowboard',
    tierLabel: 'Avançado · Park Freestyle',
    honorThreshold: 950,
    modelFile: 'snowboard.glb',
    accentColor: '#A78BFA',
    description:
      'Pop explosivo nos kickers do Freestyle Park, projetada para spins rápidos e grabs estilosos.',
    stats: {
      topSpeed: 108,
      carveRadiusM: 11.4,
      edgeGrip: 1.04,
      powderFloat: 1.18,
      ollieBoost: 1.24,
      airSpinRate: 1.26,
      aeroDragFactor: 0.94,
    },
  },
  {
    id: 'burton-custom-x',
    name: 'Burton Custom X Carbon',
    brand: 'Burton',
    category: 'snowboard',
    tierLabel: 'Pro · Carbon Big Air',
    honorThreshold: 2400,
    modelFile: 'snowboard.glb',
    accentColor: '#F43F5E',
    description:
      'Carbono 45° High-Voltage: precisão cirúrgica em halfpipes, alta velocidade e pousos agressivos.',
    stats: {
      topSpeed: 128,
      carveRadiusM: 10.8,
      edgeGrip: 1.22,
      powderFloat: 1.22,
      ollieBoost: 1.32,
      airSpinRate: 1.32,
      aeroDragFactor: 0.85,
    },
  },

  // SPLITBOARDS (2)
  {
    id: 'burton-flight-split',
    name: 'Burton Flight Attendant Split',
    brand: 'Burton',
    category: 'splitboard',
    tierLabel: 'Backcountry · Touring Split',
    honorThreshold: 1400,
    modelFile: 'splitboard.glb',
    accentColor: '#34D399',
    description:
      'Splitboard bipartida com travas anodizadas para flutuação superior na neve fofa fora de pista.',
    stats: {
      topSpeed: 112,
      carveRadiusM: 13.0,
      edgeGrip: 1.06,
      powderFloat: 1.36,
      ollieBoost: 1.12,
      airSpinRate: 1.1,
      aeroDragFactor: 0.92,
    },
  },
  {
    id: 'jones-solution-split',
    name: 'Jones Solution Carbon Split',
    brand: 'Jones',
    category: 'splitboard',
    tierLabel: 'Expedição · Deep Powder',
    honorThreshold: 2800,
    modelFile: 'splitboard.glb',
    accentColor: '#10B981',
    description:
      'Referência mundial em backcountry extremo: corta cristas de gelo e desliza sem esforço no powder.',
    stats: {
      topSpeed: 126,
      carveRadiusM: 12.0,
      edgeGrip: 1.18,
      powderFloat: 1.46,
      ollieBoost: 1.2,
      airSpinRate: 1.18,
      aeroDragFactor: 0.86,
    },
  },

  // HOVER-SKIS (2)
  {
    id: 'alpen-aero-blade',
    name: 'ALPEN Aero-Blade',
    brand: 'ALPEN Lab',
    category: 'hover',
    tierLabel: 'Protótipo · Hover-Ski',
    honorThreshold: 4800,
    modelFile: 'hoverboard.glb',
    accentColor: '#06B6D4',
    description:
      'Propulsão magnética de efeito solo: elimina atrito no powder profundo e amplia o impulso de salto.',
    stats: {
      topSpeed: 152,
      carveRadiusM: 11.2,
      edgeGrip: 1.26,
      powderFloat: 1.5,
      ollieBoost: 1.34,
      airSpinRate: 1.28,
      aeroDragFactor: 0.74,
    },
  },
  {
    id: 'parvus-magneto-hover',
    name: 'Parvus Magneto-Hover X',
    brand: 'Parvus Originals',
    category: 'hover',
    tierLabel: 'Apex · Levitação Quântica',
    honorThreshold: 7500,
    modelFile: 'hoverboard.glb',
    accentColor: '#38BDF8',
    description:
      'O ápice da engenharia Parvus: anéis de levitação criogênica para cruzar a Vala Enorme e dominar o cronômetro.',
    stats: {
      topSpeed: 168,
      carveRadiusM: 10.2,
      edgeGrip: 1.35,
      powderFloat: 1.55,
      ollieBoost: 1.42,
      airSpinRate: 1.36,
      aeroDragFactor: 0.68,
    },
  },
];

// ===== ALPEN ORIGINALS (Parvus) — 10 equipamentos com habilidades. Honra nunca é descontada. =====
function fromRatings(r: GearRatings): EquipmentStats {
  return {
    topSpeed: 70 + r.speed * 9,
    carveRadiusM: 17 - r.handling * 0.5,
    edgeGrip: 0.7 + r.stability * 0.065,
    powderFloat: 0.75 + r.stability * 0.04,
    ollieBoost: 0.85 + r.jump * 0.055,
    airSpinRate: 0.85 + r.handling * 0.05,
    aeroDragFactor: 1.1 - r.speed * 0.03,
  };
}

const ORIGINALS: Array<Omit<EquipmentItem, 'stats'> & { ratings: GearRatings }> = [
  {
    id: 'alpen-classic-carver',
    name: 'Prancha de Carving Clássica',
    brand: 'ALPEN Originals',
    category: 'snowboard',
    tierLabel: 'Original · Equilíbrio Perfeito',
    honorThreshold: 800,
    modelFile: 'snowboard.glb',
    accentColor: '#38BDF8',
    description: 'Snowboard All-Mountain de fibra de carbono e madeira, simétrico.',
    ratings: { speed: 6, handling: 7, stability: 8, jump: 6 },
    ability: { id: 'perfect-balance', name: 'Equilíbrio Perfeito', text: 'Não perde velocidade em curvas fechadas na neve fofa e recupera estabilidade mais rápido após quedas de manobras.' },
    visualFx: 'none',
  },
  {
    id: 'alpen-slalom-twin',
    name: 'Skis Duplos de Slalom',
    brand: 'ALPEN Originals',
    category: 'ski',
    tierLabel: 'Original · Zigue-Zague Rápido',
    honorThreshold: 3500,
    modelFile: 'ski-carve.glb',
    accentColor: '#F59E0B',
    description: 'Dois skis finos e curtos de pontas curvadas, com bastões de apoio.',
    ratings: { speed: 7, handling: 10, stability: 5, jump: 7 },
    ability: { id: 'quick-zigzag', name: 'Zigue-Zague Rápido', text: 'Desvia de obstáculos instantaneamente para os lados e usa os bastões para um impulso extra na largada.' },
    visualFx: 'none',
  },
  {
    id: 'alpen-snowskate',
    name: 'Snowskate',
    brand: 'ALPEN Originals',
    category: 'snowskate',
    tierLabel: 'Original · Flip Aéreo',
    honorThreshold: 6000,
    modelFile: 'snowboard.glb',
    accentColor: '#A78BFA',
    description: 'Shape de skate largo, canais profundos na base, sem rodas nem presilhas.',
    ratings: { speed: 5, handling: 8, stability: 4, jump: 10 },
    ability: { id: 'aerial-flip', name: 'Flip Aéreo', text: 'Pés soltos: gira a prancha no ar (kickflips) para multiplicar combos e ganhar impulso ao aterrissar.' },
    visualFx: 'none',
  },
  {
    id: 'alpen-hydro-monoski',
    name: 'Monoski Hidráulico',
    brand: 'ALPEN Originals',
    category: 'monoski',
    tierLabel: 'Original · Tanque de Neve',
    honorThreshold: 12000,
    modelFile: 'snowboard.glb',
    accentColor: '#F97316',
    description: 'Ski único e largo com os dois pés lado a lado e amortecedores visíveis.',
    ratings: { speed: 8, handling: 6, stability: 9, jump: 4 },
    ability: { id: 'snow-tank', name: 'Tanque de Neve', text: 'Quebra pedras soltas, cercas de madeira e blocos de gelo sem perder o ritmo.' },
    visualFx: 'none',
  },
  {
    id: 'alpen-thermal-skates',
    name: 'Patins de Gelo Térmicos',
    brand: 'ALPEN Originals',
    category: 'skates',
    tierLabel: 'Original · Corte de Plasma',
    honorThreshold: 20000,
    modelFile: 'ski-carve.glb',
    accentColor: '#F43F5E',
    description: 'Botas reforçadas com lâminas brilhantes que soltam vapor quente.',
    ratings: { speed: 9, handling: 8, stability: 3, jump: 8 },
    ability: { id: 'plasma-cut', name: 'Corte de Plasma', text: 'Velocidade máxima em gelo sólido, mas afunda e fica muito lento na neve fofa.' },
    visualFx: 'steam',
  },
  {
    id: 'alpen-saw-board',
    name: 'Prancha Serrilhada (Saw-Board)',
    brand: 'ALPEN Originals',
    category: 'sawboard',
    tierLabel: 'Original · Tração Absoluta',
    honorThreshold: 30000,
    modelFile: 'snowboard.glb',
    accentColor: '#94A3B8',
    description: 'Snowboard de bordas metálicas dentadas que giram como motosserra.',
    ratings: { speed: 6, handling: 9, stability: 10, jump: 5 },
    ability: { id: 'absolute-traction', name: 'Tração Absoluta', text: 'Gruda em paredes de gelo inclinadas e faz curvas de 90° sem derrapar.' },
    visualFx: 'saw-edges',
  },
  {
    id: 'alpen-roller-jet',
    name: 'Patins Propulsores (Roller-Jet)',
    brand: 'ALPEN Originals',
    category: 'rollerjet',
    tierLabel: 'Original · Dash Lateral',
    honorThreshold: 45000,
    modelFile: 'ski-carve.glb',
    accentColor: '#22C55E',
    description: 'Patins híbridos com mini-esquis retráteis e propulsores nos calcanhares.',
    ratings: { speed: 8, handling: 9, stability: 5, jump: 7 },
    ability: { id: 'lateral-dash', name: 'Dash Lateral', text: 'Consome energia para arrancadas para frente ou para os lados, empurrando adversários em corridas.' },
    visualFx: 'boosters',
  },
  {
    id: 'alpen-olympic-jump',
    name: 'Skis de Salto Olímpico',
    brand: 'ALPEN Originals',
    category: 'ski',
    tierLabel: 'Original · Asas de Vento',
    honorThreshold: 60000,
    modelFile: 'ski-carve.glb',
    accentColor: '#E2E8F0',
    description: 'Skis extremamente longos e largos, com pintura aerodinâmica.',
    ratings: { speed: 9, handling: 3, stability: 6, jump: 10 },
    ability: { id: 'wind-wings', name: 'Asas de Vento', text: 'Ao saltar de qualquer rampa, abre os braços e plana por distâncias absurdas — ideal para atalhos aéreos.' },
    visualFx: 'none',
  },
  {
    id: 'alpen-mag-hover',
    name: 'Hoverboard Magnético',
    brand: 'ALPEN Originals',
    category: 'hover',
    tierLabel: 'Original · Flutuação',
    honorThreshold: 80000,
    modelFile: 'hoverboard.glb',
    accentColor: '#22D3EE',
    description: 'Prancha futurista sem contato com o chão, com brilho azulado por baixo.',
    ratings: { speed: 8, handling: 7, stability: 7, jump: 9 },
    ability: { id: 'levitation', name: 'Flutuação', text: 'Ignora o atrito do terreno e plana por 2 s no ar após saltar de rampas.' },
    visualFx: 'hover-glow',
  },
  {
    id: 'alpen-twin-jet',
    name: 'Prancha Propulsora Twin-Jet',
    brand: 'ALPEN Originals',
    category: 'jetboard',
    tierLabel: 'Original · Afterburner',
    honorThreshold: 100000,
    modelFile: 'snowboard.glb',
    accentColor: '#FB923C',
    description: 'Duas turbinas compactas na traseira e entradas de ar na base. Topo da linha: 100k de Honra.',
    ratings: { speed: 10, handling: 4, stability: 5, jump: 5 },
    ability: { id: 'afterburner', name: 'Afterburner', text: 'Turbo que ignora a inclinação do terreno (sobe morros pequenos), mas superaquece se usado por muito tempo.' },
    visualFx: 'jets',
  },
];

EQUIPMENT_CATALOG.push(
  ...ORIGINALS.map((o) => ({ ...o, stats: fromRatings(o.ratings) }) as EquipmentItem),
);

export const APPAREL_CATALOG: ApparelItem[] = [
  {
    id: 'alpine-rental',
    name: 'Alpine Club Standard',
    brand: 'ALPEN Club',
    honorThreshold: 0,
    primaryColor: '#334155',
    secondaryColor: '#1E293B',
    accentColor: '#94A3B8',
    perkLabel: 'Equilíbrio Base',
    perk: {},
    description: 'Conjunto técnico padrão em grafite fosco com isolamento térmico confiável.',
  },
  {
    id: 'montec-stealth',
    name: 'Montec Matte Stealth',
    brand: 'Montec',
    honorThreshold: 600,
    primaryColor: '#0F172A',
    secondaryColor: '#020617',
    accentColor: '#38BDF8',
    perkLabel: '+8% Estabilidade Aero',
    perk: { aeroBonus: 0.08, coldStability: 0.1 },
    description: 'Corte minimalista preto obsidiana com costuras seladas e zíperes ciano gelo.',
  },
  {
    id: 'arcteryx-alpha-sv',
    name: "Arc'teryx Alpha SV Pro",
    brand: "Arc'teryx",
    honorThreshold: 1500,
    primaryColor: '#0F766E',
    secondaryColor: '#134E4A',
    accentColor: '#5EEAD4',
    perkLabel: '+25% Visibilidade na Nevasca',
    perk: { visibilityBoost: 0.25, coldStability: 0.2 },
    description: 'Membrana GORE-TEX PRO alpina com contraste técnico superior sob nevascas intensas.',
  },
  {
    id: 'bogner-fire-ice',
    name: 'Bogner Fire+Ice',
    brand: 'Bogner',
    honorThreshold: 3000,
    primaryColor: '#991B1B',
    secondaryColor: '#18181B',
    accentColor: '#FBBF24',
    perkLabel: '+15% Honra em Carving G-Force',
    perk: { carveGHonorBonus: 0.15, aeroBonus: 0.05 },
    description: 'Silhueta de luxo em carmesim e ouro escovado desenhada para curvas de alta força G.',
  },
  {
    id: 'moncler-grenoble',
    name: 'Moncler Grenoble Titanium',
    brand: 'Moncler',
    honorThreshold: 5500,
    primaryColor: '#CBD5E1',
    secondaryColor: '#1E293B',
    accentColor: '#38BDF8',
    perkLabel: '+20% Pontos de Trick & Prestígio',
    perk: { trickScoreBonus: 0.2, carveGHonorBonus: 0.1, aeroBonus: 0.08 },
    description: 'Acabamento alumínio escovado de alta-costura alpina com bônus máximo em estilo e velocidade.',
  },
];

export const ACADEMY_MISSIONS: MissionDef[] = [
  {
    id: 'M1',
    code: 'M1',
    title: 'Cunha & Controle de Velocidade',
    subtitle: 'Pizza / Snowplow Pace',
    briefing: 'Mantenha velocidade controlada entre 22 e 44 km/h usando S/↓ para dosar o atrito por 10s acumulados.',
    drillTip: 'Use toques suaves em S/↓ para abrir a cunha sem travar completamente.',
    honorReward: 250,
    targetCount: 10,
  },
  {
    id: 'M2',
    code: 'M2',
    title: 'Slalom de Cones',
    subtitle: 'Ritmo & Traçado',
    briefing: 'Contorne e passe pela zona dos 10 cones laranja de treinamento posicionados ao longo da pista.',
    drillTip: 'Antecipe cada cone com A/D mantendo o olhar à frente da curva.',
    honorReward: 350,
    targetCount: 10,
  },
  {
    id: 'M3',
    code: 'M3',
    title: 'Carving Paralelo',
    subtitle: 'Inclinação > 28°',
    briefing: 'Execute 5 curvas limpas de carving com inclinação de borda superior a 28° e velocidade acima de 40 km/h.',
    drillTip: 'Segure A ou D em curvas longas; observe o ângulo e a força G no HUD.',
    honorReward: 450,
    targetCount: 5,
  },
  {
    id: 'M4',
    code: 'M4',
    title: 'Hockey Stop na Zona',
    subtitle: 'Frenagem de Emergência',
    briefing: 'Acelere acima de 55 km/h com Shift/W e execute um Hockey Stop completo (<6 km/h) dentro da zona marcada.',
    drillTip: 'Aproxime-se embalado, vire o bordo com A/D e crave S/↓ dentro do retângulo luminoso.',
    honorReward: 550,
    targetCount: 1,
  },
  {
    id: 'M5',
    code: 'M5',
    title: 'Descida Slalom Competitiva',
    subtitle: '14 Portões Alternados',
    briefing: 'Atravesse os 14 portões vermelhos e azuis em sequência contra o relógio de 52 segundos.',
    drillTip: 'Encurte o raio inclinando fundo e usando Shift entre os portões.',
    honorReward: 750,
    targetCount: 14,
  },
  {
    id: 'M6',
    code: 'M6',
    title: 'Park Air & Manobras',
    subtitle: 'Kicker + Spin + Grab',
    briefing: 'Decole em uma rampa do Park, combine giro (Q/E >= 180°) + Grab (1/2/3) e pouse alinhado.',
    drillTip: 'Aperte Espaço no topo da rampa, gire com Q/E e segure 1, 2 ou 3 antes de alinhar o pouso.',
    honorReward: 950,
    targetCount: 1,
  },
];

export interface GraphicsPresetConfig {
  label: string;
  shortTag: string;
  detail: string;
  dprCap: number;
  antialias: boolean;
  shadows: boolean;
  shadowSoft: boolean;
  shadowSize: number;
  shadowFrustum: number;
  treeShadows: boolean;
  contactShadows: boolean;
  enableBloom: boolean;
  enableIbl: boolean;
  enableCloudSea: boolean;
  enableFrostShader: boolean;
  enableExtraNightLights: boolean;
  shaderTier: GraphicsPreset;
  pineLod: 'high' | 'medium' | 'low';
  drawDistanceChunks: number;
  particleScale: number;
  treeDensity: number;
  textureSize: 128 | 256 | 512 | 1024;
  anisotropy: 1 | 2 | 4 | 8 | 16;
  terrainSegX: number;
  terrainSegZ: number;
  postMsaaSamples: 0 | 2 | 4;
  enableDepthSoftParticles: boolean;
  enableGodRays: boolean;
  enableSnowSSS: boolean;
  trailSegments: number;
}

export const GRAPHICS_PRESETS: Record<GraphicsPreset, GraphicsPresetConfig> = {
  ultra4k: {
    label: 'Ultra 4K',
    shortTag: '4K Nativo · Texturas 1K · MSAA 4x',
    detail:
      'Celular Top / RTX 4K: até 3840×2160, Texturas GPU 1024px (Aniso 16x), MSAA 4x HDR, Snow SSS, Soft Particles, God Rays e Sombras 2K',
    dprCap: 3.0,
    antialias: true,
    shadows: true,
    shadowSoft: true,
    shadowSize: 2048,
    shadowFrustum: 82,
    treeShadows: true,
    contactShadows: true,
    enableBloom: true,
    enableIbl: true,
    enableCloudSea: true,
    enableFrostShader: true,
    enableExtraNightLights: true,
    shaderTier: 'ultra4k',
    pineLod: 'high',
    drawDistanceChunks: 11,
    particleScale: 1.2,
    treeDensity: 1.0,
    textureSize: 1024,
    anisotropy: 16,
    terrainSegX: 68,
    terrainSegZ: 24,
    postMsaaSamples: 4,
    enableDepthSoftParticles: true,
    enableGodRays: true,
    enableSnowSSS: true,
    trailSegments: 220,
  },
  ultra: {
    label: 'Ultra',
    shortTag: 'HDR + Bloom + Texturas 1K',
    detail:
      'DPR até 2.0x, Texturas GPU 1024px (Aniso 8x), Bloom HDR + MSAA 4x, Sky IBL, Snow SSS, Soft Particles e Sombras 1.5K',
    dprCap: 2.0,
    antialias: true,
    shadows: true,
    shadowSoft: true,
    shadowSize: 1536,
    shadowFrustum: 70,
    treeShadows: true,
    contactShadows: true,
    enableBloom: true,
    enableIbl: true,
    enableCloudSea: true,
    enableFrostShader: true,
    enableExtraNightLights: true,
    shaderTier: 'ultra',
    pineLod: 'high',
    drawDistanceChunks: 10,
    particleScale: 1.0,
    treeDensity: 0.95,
    textureSize: 1024,
    anisotropy: 8,
    terrainSegX: 56,
    terrainSegZ: 20,
    postMsaaSamples: 4,
    enableDepthSoftParticles: true,
    enableGodRays: true,
    enableSnowSSS: true,
    trailSegments: 180,
  },
  alto: {
    label: 'Alto',
    shortTag: 'Sombras 1K + Sky IBL + SSS',
    detail:
      'DPR até 1.5x, Texturas 512px (Aniso 4x), sombras 1024px PCF, Sky IBL + Snow SSS e render direto 1-pass sem pós-FX pesado',
    dprCap: 1.5,
    antialias: true,
    shadows: true,
    shadowSoft: false,
    shadowSize: 1024,
    shadowFrustum: 56,
    treeShadows: false,
    contactShadows: true,
    enableBloom: false,
    enableIbl: true,
    enableCloudSea: true,
    enableFrostShader: true,
    enableExtraNightLights: true,
    shaderTier: 'alto',
    pineLod: 'high',
    drawDistanceChunks: 8,
    particleScale: 0.72,
    treeDensity: 0.8,
    textureSize: 512,
    anisotropy: 4,
    terrainSegX: 44,
    terrainSegZ: 16,
    postMsaaSamples: 0,
    enableDepthSoftParticles: false,
    enableGodRays: false,
    enableSnowSSS: true,
    trailSegments: 130,
  },
  medio: {
    label: 'Médio',
    shortTag: 'Sem Sombras + PBR Limpo',
    detail:
      'DPR 1.0x, Texturas 256px (Aniso 2x), sem ShadowMap/IBL/Bloom, AO de contato nas árvores, 60 FPS fluido em GPUs médias',
    dprCap: 1.0,
    antialias: false,
    shadows: false,
    shadowSoft: false,
    shadowSize: 512,
    shadowFrustum: 45,
    treeShadows: false,
    contactShadows: true,
    enableBloom: false,
    enableIbl: false,
    enableCloudSea: false,
    enableFrostShader: false,
    enableExtraNightLights: false,
    shaderTier: 'medio',
    pineLod: 'medium',
    drawDistanceChunks: 7,
    particleScale: 0.45,
    treeDensity: 0.58,
    textureSize: 256,
    anisotropy: 2,
    terrainSegX: 34,
    terrainSegZ: 12,
    postMsaaSamples: 0,
    enableDepthSoftParticles: false,
    enableGodRays: false,
    enableSnowSSS: false,
    trailSegments: 96,
  },
  baixo: {
    label: 'Baixo',
    shortTag: 'PC i5 3ª Gen / Intel HD 4000',
    detail:
      'Escala 0.85x, shader Lambert ultrarrápido (256px, 1 lookup), malha 26×10 leve e zero pós-FX para 60 FPS cravados',
    dprCap: 0.85,
    antialias: false,
    shadows: false,
    shadowSoft: false,
    shadowSize: 256,
    shadowFrustum: 40,
    treeShadows: false,
    contactShadows: true,
    enableBloom: false,
    enableIbl: false,
    enableCloudSea: false,
    enableFrostShader: false,
    enableExtraNightLights: false,
    shaderTier: 'baixo',
    pineLod: 'medium',
    drawDistanceChunks: 5,
    particleScale: 0.25,
    treeDensity: 0.38,
    textureSize: 256,
    anisotropy: 1,
    terrainSegX: 26,
    terrainSegZ: 10,
    postMsaaSamples: 0,
    enableDepthSoftParticles: false,
    enableGodRays: false,
    enableSnowSSS: false,
    trailSegments: 64,
  },
  potato: {
    label: 'Potato',
    shortTag: 'Máximo FPS · Zero Fillrate',
    detail:
      'Escala 0.65x, zero texturas extras no terreno/céu, LOD mínimo (20×8) e partículas enxutas para hardware mínimo',
    dprCap: 0.65,
    antialias: false,
    shadows: false,
    shadowSoft: false,
    shadowSize: 256,
    shadowFrustum: 36,
    treeShadows: false,
    contactShadows: false,
    enableBloom: false,
    enableIbl: false,
    enableCloudSea: false,
    enableFrostShader: false,
    enableExtraNightLights: false,
    shaderTier: 'potato',
    pineLod: 'low',
    drawDistanceChunks: 4,
    particleScale: 0.12,
    treeDensity: 0.22,
    textureSize: 128,
    anisotropy: 1,
    terrainSegX: 20,
    terrainSegZ: 8,
    postMsaaSamples: 0,
    enableDepthSoftParticles: false,
    enableGodRays: false,
    enableSnowSSS: false,
    trailSegments: 40,
  },
};

export const AI_RIVALS_SEED: LeaderboardEntry[] = [
  {
    id: 'ai-lukas',
    name: 'Lukas Vonn (AI)',
    event: 'slalom-time',
    score: 2840,
    timeSec: 38.4,
    equipmentName: 'Stöckli Laser SC',
    isAI: true,
    timestamp: 1,
  },
  {
    id: 'ai-sora',
    name: 'Sora Takahashi (AI)',
    event: 'freestyle-jam',
    score: 4150,
    timeSec: null,
    equipmentName: 'Burton Custom X Carbon',
    isAI: true,
    timestamp: 2,
  },
  {
    id: 'ai-matteo',
    name: 'Matteo Rossi (AI)',
    event: 'endless-attack',
    score: 5200,
    timeSec: null,
    equipmentName: 'Zai Spada Titanium',
    isAI: true,
    timestamp: 3,
  },
  {
    id: 'ai-elena',
    name: 'Elena Lindqvist (AI)',
    event: 'slalom-time',
    score: 2490,
    timeSec: 42.1,
    equipmentName: 'Bomber Pro Carve',
    isAI: true,
    timestamp: 4,
  },
];

export function getEquipmentById(id: string): EquipmentItem {
  return EQUIPMENT_CATALOG.find((e) => e.id === id) ?? EQUIPMENT_CATALOG[0];
}

export function getApparelById(id: string): ApparelItem {
  return APPAREL_CATALOG.find((a) => a.id === id) ?? APPAREL_CATALOG[0];
}

export interface MountainSectorDef {
  id: MountainSectorId;
  title: string;
  subtitle: string;
  altitudeLabel: string;
  startDist: number;
  preview: string;
  summary: string;
  hazard: string;
}

export const MOUNTAIN_SECTORS: MountainSectorDef[] = [
  {
    id: 'resort',
    title: 'Resort Piste',
    subtitle: 'Vila Alpina · 3.842m',
    altitudeLabel: '3.842m',
    startDist: 0,
    preview: './images/previews/map-resort.jpg',
    summary: 'Curvas amplas preparadas, chalés iluminados, teleférico e funbox de aquecimento.',
    hazard: 'Pista rápida · Subida panorâmica',
  },
  {
    id: 'zigzag',
    title: 'Zigzag Forest',
    subtitle: 'Curvas S Técnicas · 3.420m',
    altitudeLabel: '3.420m',
    startDist: 470,
    preview: './images/previews/map-zigzag.jpg',
    summary: 'Zigue-zague fechado entre pinheiros densos com curvas banked e redes de proteção.',
    hazard: 'Curvas fechadas · Rollers na floresta',
  },
  {
    id: 'park',
    title: 'Freestyle Park',
    subtitle: 'Rails & Big Air · 3.080m',
    altitudeLabel: '3.080m',
    startDist: 960,
    preview: './images/previews/map-park.jpg',
    summary: 'Corredor de halfpipe com kickers, down-rails, funboxes e rainbow rail para combos até 8x.',
    hazard: 'Jibs & Saltos · Flips e Grinds',
  },
  {
    id: 'glacier',
    title: 'Glacier Crevasse',
    subtitle: 'Vala Enorme · 2.740m',
    altitudeLabel: '2.740m',
    startDist: 1450,
    preview: './images/previews/map-glacier.jpg',
    summary: 'Reta de alta velocidade descendo direto para a fenda glacial aberta (+400 honra ao cruzar).',
    hazard: 'Vala >58 km/h ou Ollie',
  },
  {
    id: 'ridge',
    title: 'Bear Ridge',
    subtitle: 'Backcountry Couloir · 2.410m',
    altitudeLabel: '2.410m',
    startDist: 1830,
    preview: './images/previews/map-ridge.jpg',
    summary: 'Neve funda fora de pista, troncos caídos para grind e ursos alpinos patrulhando o vale.',
    hazard: 'Ursos (+500 honra) · Powder fundo',
  },
];

export function getSectorStartDist(sector?: MountainSectorId): number {
  if (!sector) return 0;
  return MOUNTAIN_SECTORS.find((s) => s.id === sector)?.startDist ?? 0;
}

export interface AtmosphereCardDef {
  id: TimeOfDay;
  label: string;
  desc: string;
  timeLabel: string;
  preview: string;
}

export const ATMOSPHERE_CARDS: AtmosphereCardDef[] = [
  {
    id: 'dia',
    label: 'Dia Alpino',
    desc: 'Sol nítido de altitude',
    timeLabel: '11:40',
    preview: './images/previews/atmo-dia.jpg',
  },
  {
    id: 'entardecer',
    label: 'Entardecer',
    desc: 'Hora dourada cênica',
    timeLabel: '17:52',
    preview: './images/previews/atmo-entardecer.jpg',
  },
  {
    id: 'noite-iluminada',
    label: 'Noite Iluminada',
    desc: 'Refletores de pista',
    timeLabel: '21:15',
    preview: './images/previews/atmo-noite-iluminada.jpg',
  },
  {
    id: 'noite-tenebrosa',
    label: 'Noite Tenebrosa',
    desc: 'Lanterna de capacete',
    timeLabel: '01:30',
    preview: './images/previews/atmo-noite-tenebrosa.jpg',
  },
];

