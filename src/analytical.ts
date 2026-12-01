import { AnalyticalResult, MaterialId, MaterialSpec, SimulationParams } from './types';

export const BRACKET_LENGTH_MM = 200; // Horizontal plate length
export const BRACKET_HEIGHT_MM = 150; // Vertical wall plate height
export const BRACKET_WIDTH_MM = 120; // Width b
export const LOAD_PATCH_LENGTH_MM = 50; // Last 50 x 120 mm
export const BASE_EFFECTIVE_SPAN_MM = BRACKET_LENGTH_MM - LOAD_PATCH_LENGTH_MM / 2; // 175 mm to load centroid
export const GUSSET_SPAN_REDUCTION_MM = 60; // Shortens effective span L by 60 mm

export const MATERIALS: Record<MaterialId, MaterialSpec> = {
  structural_steel: {
    id: 'structural_steel',
    name: 'Structural Steel (ASTM A36)',
    shortName: 'Structural Steel',
    youngsModulusMPa: 200_000,
    yieldStrengthMPa: 250,
    densityKgM3: 7850,
    colorHex: '#64748B',
  },
  stainless_316: {
    id: 'stainless_316',
    name: 'Stainless Steel 316 (Marine)',
    shortName: 'Stainless 316',
    youngsModulusMPa: 193_000,
    yieldStrengthMPa: 205,
    densityKgM3: 8000,
    colorHex: '#94A3B8',
  },
  aluminium_5083: {
    id: 'aluminium_5083',
    name: 'Aluminium 5083-H116 (Marine)',
    shortName: 'Aluminium 5083',
    youngsModulusMPa: 70_000,
    yieldStrengthMPa: 215,
    densityKgM3: 2660,
    colorHex: '#CBD5E1',
  },
};

export function calculateBracketMechanics(params: SimulationParams): AnalyticalResult {
  const { loadN, thicknessMm, materialId, hasGusset } = params;
  const material = MATERIALS[materialId];

  const b = BRACKET_WIDTH_MM;
  const t = Math.max(1, thicknessMm);
  const P = Math.max(0, loadN);

  const effectiveSpanMm = hasGusset
    ? BASE_EFFECTIVE_SPAN_MM - GUSSET_SPAN_REDUCTION_MM
    : BASE_EFFECTIVE_SPAN_MM;

  // Root bending moment: M = P * L (N*mm)
  const bendingMomentNmm = P * effectiveSpanMm;

  // Second moment of area: I = b * t^3 / 12 (mm^4)
  const secondMomentOfAreaMm4 = (b * Math.pow(t, 3)) / 12;

  // Bending stress: sigma_bend = M * (t / 2) / I (MPa)
  const bendingStressMPa =
    secondMomentOfAreaMm4 > 0 ? (bendingMomentNmm * (t / 2)) / secondMomentOfAreaMm4 : 0;

  // Shear stress: tau = 1.5 * P / (b * t) (MPa)
  const shearStressMPa = (1.5 * P) / (b * t);

  // Von Mises estimate: sigma_vm = sqrt(sigma_bend^2 + 3 * tau^2) (MPa)
  const vonMisesStressMPa = Math.sqrt(
    Math.pow(bendingStressMPa, 2) + 3 * Math.pow(shearStressMPa, 2)
  );

  // Tip deflection: delta = P * L^3 / (3 * E * I) (mm)
  const tipDeflectionMm =
    secondMomentOfAreaMm4 > 0
      ? (P * Math.pow(effectiveSpanMm, 3)) /
        (3 * material.youngsModulusMPa * secondMomentOfAreaMm4)
      : 0;

  // Factor of Safety: FoS = sigma_y / sigma_vm
  const factorOfSafety =
    vonMisesStressMPa > 0.0001 ? material.yieldStrengthMPa / vonMisesStressMPa : 999;

  const failureReasons: string[] = [];
  if (tipDeflectionMm > 1.0) {
    failureReasons.push(`Deflection (${tipDeflectionMm.toFixed(3)} mm) exceeds 1.0 mm limit`);
  }
  if (factorOfSafety < 2.0) {
    failureReasons.push(`Factor of Safety (${factorOfSafety.toFixed(2)}) below 2.00 threshold`);
  }

  return {
    effectiveSpanMm,
    widthMm: b,
    thicknessMm: t,
    loadN: P,
    bendingMomentNmm,
    secondMomentOfAreaMm4,
    bendingStressMPa,
    shearStressMPa,
    vonMisesStressMPa,
    tipDeflectionMm,
    factorOfSafety,
    yieldStrengthMPa: material.yieldStrengthMPa,
    youngsModulusMPa: material.youngsModulusMPa,
    isFailed: failureReasons.length > 0,
    failureReasons,
  };
}
