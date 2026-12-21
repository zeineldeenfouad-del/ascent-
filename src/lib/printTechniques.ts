export type PrintTechniqueId =
  | 'dtg'
  | 'dtf'
  | 'sublimation'
  | 'screen_print'
  | 'htv'
  | 'embroidery'
  | 'puff'
  | 'metallic_foil'
  | 'reflective';

export interface PrintTechniqueProfile {
  id: PrintTechniqueId;
  label: string;
  shortLabel: string;
  description: string;
  surface: {
    roughnessByte: number;
    bumpByte: number;
    normalStrengthBoost: number;
    clearcoat: number;
    clearcoatRoughness: number;
    metalness: number;
    sheen: number;
    thicknessMm: number;
    fiberBlendAlpha: number;
    raisedEdge: boolean;
    stitchHatch: boolean;
    domedRelief: boolean;
  };
  pricing: {
    baseSurchargeUsd: number;
    per100Cm2Usd: number;
    minChargeUsd: number;
    bulkDiscountAt10Pct: number;
    bulkDiscountAt25Pct: number;
  };
  constraints: {
    maxColors?: number;
    requiresLightFabric?: boolean;
    requiresDigitization?: boolean;
    allowedFabrics: string[];
    manufacturingNote: string;
  };
}

export const PRINT_TECHNIQUES: PrintTechniqueProfile[] = [
  {
    id: 'dtg',
    label: 'Direct-to-Garment (DTG)',
    shortLabel: 'DTG',
    description: 'Soft matte water-based ink absorbed directly into natural cotton fibers.',
    surface: {
      roughnessByte: 214,
      bumpByte: 132,
      normalStrengthBoost: 0.0,
      clearcoat: 0,
      clearcoatRoughness: 0.9,
      metalness: 0,
      sheen: 0.35,
      thicknessMm: 0.05,
      fiberBlendAlpha: 0.24,
      raisedEdge: false,
      stitchHatch: false,
      domedRelief: false,
    },
    pricing: {
      baseSurchargeUsd: 0,
      per100Cm2Usd: 0.85,
      minChargeUsd: 0,
      bulkDiscountAt10Pct: 10,
      bulkDiscountAt25Pct: 18,
    },
    constraints: {
      allowedFabrics: ['cotton', 'fleece', 'pique', 'poplin'],
      manufacturingNote: 'Pre-treat dark cotton garments prior to DTG pigment curing.',
    },
  },
  {
    id: 'dtf',
    label: 'Direct-to-Film (DTF)',
    shortLabel: 'DTF',
    description: 'Vibrant crisp film transfer adhering cleanly to cotton, blends, polyester, and nylon.',
    surface: {
      roughnessByte: 162,
      bumpByte: 176,
      normalStrengthBoost: 0.08,
      clearcoat: 0.06,
      clearcoatRoughness: 0.62,
      metalness: 0,
      sheen: 0.28,
      thicknessMm: 0.15,
      fiberBlendAlpha: 0.12,
      raisedEdge: true,
      stitchHatch: false,
      domedRelief: false,
    },
    pricing: {
      baseSurchargeUsd: 1.5,
      per100Cm2Usd: 0.7,
      minChargeUsd: 1.5,
      bulkDiscountAt10Pct: 12,
      bulkDiscountAt25Pct: 22,
    },
    constraints: {
      allowedFabrics: ['cotton', 'fleece', 'denim', 'twill_cargo', 'pique', 'poplin', 'poly_drape', 'ripstop', 'knit_rib'],
      manufacturingNote: 'Heat press at calibrated temperature and peel per film spec.',
    },
  },
  {
    id: 'sublimation',
    label: 'Sublimation Dye',
    shortLabel: 'Sublimation',
    description: 'Zero-feel permanent dye infused into light polyester fibers.',
    surface: {
      roughnessByte: 228,
      bumpByte: 96,
      normalStrengthBoost: 0,
      clearcoat: 0,
      clearcoatRoughness: 0.9,
      metalness: 0,
      sheen: 0.42,
      thicknessMm: 0.0,
      fiberBlendAlpha: 0.28,
      raisedEdge: false,
      stitchHatch: false,
      domedRelief: false,
    },
    pricing: {
      baseSurchargeUsd: 1.0,
      per100Cm2Usd: 0.65,
      minChargeUsd: 1.0,
      bulkDiscountAt10Pct: 12,
      bulkDiscountAt25Pct: 20,
    },
    constraints: {
      requiresLightFabric: true,
      allowedFabrics: ['poly_drape', 'ripstop'],
      manufacturingNote: 'Light polyester fabrics only; dark/cotton garments do not accept dye sublimation.',
    },
  },
  {
    id: 'screen_print',
    label: 'Screen Printing',
    shortLabel: 'Screen Print',
    description: 'Opaque, durable layered plastisol ink ideal for bold graphics and team runs.',
    surface: {
      roughnessByte: 148,
      bumpByte: 194,
      normalStrengthBoost: 0.14,
      clearcoat: 0.05,
      clearcoatRoughness: 0.56,
      metalness: 0,
      sheen: 0.2,
      thicknessMm: 0.2,
      fiberBlendAlpha: 0.1,
      raisedEdge: true,
      stitchHatch: false,
      domedRelief: false,
    },
    pricing: {
      baseSurchargeUsd: 2.5,
      per100Cm2Usd: 0.5,
      minChargeUsd: 2.5,
      bulkDiscountAt10Pct: 18,
      bulkDiscountAt25Pct: 30,
    },
    constraints: {
      maxColors: 6,
      allowedFabrics: ['cotton', 'fleece', 'pique', 'denim', 'twill_cargo', 'poly_drape'],
      manufacturingNote: 'Separate mesh screens required per spot color; bulk pricing scales strongly.',
    },
  },
  {
    id: 'htv',
    label: 'Heat-Transfer Vinyl (HTV)',
    shortLabel: 'HTV',
    description: 'Sharp-edged precision-cut matte vinyl perfect for names, numbers, and crests.',
    surface: {
      roughnessByte: 128,
      bumpByte: 198,
      normalStrengthBoost: 0.16,
      clearcoat: 0.08,
      clearcoatRoughness: 0.48,
      metalness: 0.02,
      sheen: 0.16,
      thicknessMm: 0.22,
      fiberBlendAlpha: 0.06,
      raisedEdge: true,
      stitchHatch: false,
      domedRelief: false,
    },
    pricing: {
      baseSurchargeUsd: 2.0,
      per100Cm2Usd: 0.9,
      minChargeUsd: 2.0,
      bulkDiscountAt10Pct: 10,
      bulkDiscountAt25Pct: 18,
    },
    constraints: {
      allowedFabrics: ['cotton', 'fleece', 'pique', 'poly_drape', 'ripstop', 'denim'],
      manufacturingNote: 'Provide clean vector SVG cut paths; mirror artwork prior to plotter cutting.',
    },
  },
  {
    id: 'embroidery',
    label: 'Embroidery',
    shortLabel: 'Embroidery',
    description: 'Raised directional satin thread texture with classic stitched dimensionality.',
    surface: {
      roughnessByte: 112,
      bumpByte: 248,
      normalStrengthBoost: 0.34,
      clearcoat: 0.1,
      clearcoatRoughness: 0.44,
      metalness: 0.06,
      sheen: 0.72,
      thicknessMm: 1.6,
      fiberBlendAlpha: 0.08,
      raisedEdge: true,
      stitchHatch: true,
      domedRelief: true,
    },
    pricing: {
      baseSurchargeUsd: 5.5,
      per100Cm2Usd: 2.4,
      minChargeUsd: 5.5,
      bulkDiscountAt10Pct: 12,
      bulkDiscountAt25Pct: 20,
    },
    constraints: {
      maxColors: 12,
      requiresDigitization: true,
      allowedFabrics: ['cotton', 'fleece', 'wool', 'denim', 'twill_cargo', 'pique', 'knit_rib', 'leather'],
      manufacturingNote: 'Visual browser simulation only. Separate DST/PES stitch digitization is required prior to machine sewing.',
    },
  },
  {
    id: 'puff',
    label: 'Puff 3D Print',
    shortLabel: 'Puff Print',
    description: 'Domed matte 3D ink that rises dramatically off heavyweight fleece and cotton.',
    surface: {
      roughnessByte: 202,
      bumpByte: 252,
      normalStrengthBoost: 0.36,
      clearcoat: 0,
      clearcoatRoughness: 0.85,
      metalness: 0,
      sheen: 0.38,
      thicknessMm: 2.0,
      fiberBlendAlpha: 0.08,
      raisedEdge: true,
      stitchHatch: false,
      domedRelief: true,
    },
    pricing: {
      baseSurchargeUsd: 4.0,
      per100Cm2Usd: 1.35,
      minChargeUsd: 4.0,
      bulkDiscountAt10Pct: 14,
      bulkDiscountAt25Pct: 24,
    },
    constraints: {
      maxColors: 4,
      allowedFabrics: ['cotton', 'fleece', 'pique', 'denim'],
      manufacturingNote: 'Uses heat-expanding puff additive; avoid micro-thin hairlines under 1.2 mm.',
    },
  },
  {
    id: 'metallic_foil',
    label: 'Metallic Foil',
    shortLabel: 'Foil',
    description: 'Mirror-smooth specular metallic finish for luxury emblems and accents.',
    surface: {
      roughnessByte: 42,
      bumpByte: 214,
      normalStrengthBoost: 0.14,
      clearcoat: 0.32,
      clearcoatRoughness: 0.22,
      metalness: 0.82,
      sheen: 0.12,
      thicknessMm: 0.12,
      fiberBlendAlpha: 0.04,
      raisedEdge: true,
      stitchHatch: false,
      domedRelief: false,
    },
    pricing: {
      baseSurchargeUsd: 4.5,
      per100Cm2Usd: 1.6,
      minChargeUsd: 4.5,
      bulkDiscountAt10Pct: 10,
      bulkDiscountAt25Pct: 18,
    },
    constraints: {
      maxColors: 2,
      allowedFabrics: ['cotton', 'fleece', 'pique', 'poplin', 'poly_drape'],
      manufacturingNote: 'Wash cold inside-out; avoid direct ironing over metallic foil.',
    },
  },
  {
    id: 'reflective',
    label: 'Reflective Print',
    shortLabel: 'Reflective',
    description: 'High-visibility retroreflective micro-bead finish activated under direct light.',
    surface: {
      roughnessByte: 76,
      bumpByte: 222,
      normalStrengthBoost: 0.2,
      clearcoat: 0.28,
      clearcoatRoughness: 0.28,
      metalness: 0.38,
      sheen: 0.6,
      thicknessMm: 0.18,
      fiberBlendAlpha: 0.05,
      raisedEdge: true,
      stitchHatch: false,
      domedRelief: false,
    },
    pricing: {
      baseSurchargeUsd: 4.0,
      per100Cm2Usd: 1.5,
      minChargeUsd: 4.0,
      bulkDiscountAt10Pct: 12,
      bulkDiscountAt25Pct: 20,
    },
    constraints: {
      maxColors: 2,
      allowedFabrics: ['cotton', 'fleece', 'poly_drape', 'ripstop', 'denim', 'twill_cargo'],
      manufacturingNote: 'Retroreflective vinyl/ink yields silver-gray finish in ambient light and bright reflection under flash.',
    },
  },
];

export const PRINT_TECHNIQUE_MAP: Record<PrintTechniqueId, PrintTechniqueProfile> =
  PRINT_TECHNIQUES.reduce(
    (acc, t) => {
      acc[t.id] = t;
      return acc;
    },
    {} as Record<PrintTechniqueId, PrintTechniqueProfile>,
  );

export function getPrintTechnique(id?: string): PrintTechniqueProfile {
  if (id && id in PRINT_TECHNIQUE_MAP) {
    return PRINT_TECHNIQUE_MAP[id as PrintTechniqueId];
  }
  return PRINT_TECHNIQUE_MAP.dtg;
}

export function isPrintTechniqueCompatible(
  techniqueId: PrintTechniqueId,
  surfaceMode: string,
  isLightFabric: boolean,
): { compatible: boolean; reason?: string } {
  const tech = getPrintTechnique(techniqueId);
  if (!tech.constraints.allowedFabrics.includes(surfaceMode)) {
    return {
      compatible: false,
      reason: `${tech.shortLabel} is not recommended for ${surfaceMode} fabric.`,
    };
  }
  if (tech.constraints.requiresLightFabric && !isLightFabric) {
    return {
      compatible: false,
      reason: `${tech.shortLabel} requires a light-colored polyester garment.`,
    };
  }
  return { compatible: true };
}

export function calculateTechniqueSurchargeUsd(
  techniqueId: PrintTechniqueId,
  areaMm2: number,
  quantity = 1,
): number {
  const tech = getPrintTechnique(techniqueId);
  const areaCm2 = Math.max(0, areaMm2) / 100;
  const raw = Math.max(
    tech.pricing.minChargeUsd,
    tech.pricing.baseSurchargeUsd + (areaCm2 / 100) * tech.pricing.per100Cm2Usd,
  );
  const discountPct =
    quantity >= 25
      ? tech.pricing.bulkDiscountAt25Pct
      : quantity >= 10
        ? tech.pricing.bulkDiscountAt10Pct
        : 0;
  const discounted = raw * (1 - discountPct / 100);
  return Math.round(discounted * 100) / 100;
}
