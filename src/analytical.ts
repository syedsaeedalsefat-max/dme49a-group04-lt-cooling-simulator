import { AnalyticalResult, HorizontalThicknessMm, SimulationParams } from './types';

export const BRACKET_LENGTH_MM = 200; // Horizontal plate length from front face (x = 0 to 200 mm)
export const BRACKET_HEIGHT_MM = 150; // Vertical plate height
export const BRACKET_WIDTH_MM = 120; // Plate width b
export const VERTICAL_THICKNESS_MM = 10; // Vertical plate thickness
export const LOAD_START_MM = 150; // Uniform load start x = 150 mm
export const LOAD_END_MM = 200; // Uniform load end x = 200 mm
export const LOAD_PATCH_LENGTH_MM = LOAD_END_MM - LOAD_START_MM; // 50 mm

export const STEEL_SPEC = {
  name: 'Structural Steel',
  youngsModulusMPa: 200_000, // 200 GPa
  poissonRatio: 0.30,
  yieldStrengthMPa: 250, // 250 MPa
  densityKgM3: 7850, // 7850 kg/m^3
  colorHex: '#64748B',
};

/**
 * Computes exact Euler-Bernoulli cantilever deflection v(x) in mm
 * with x = 0 at the front face of the vertical plate:
 *   w = P / 50  (20 N/mm for P = 1000 N) over x in [150, 200]
 *   M(x) = P * (175 - x)           for x <= 150
 *   M(x) = (w / 2) * (200 - x)^2   for x > 150
 *   E * I * v''(x) = M(x),  v(0) = 0,  v'(0) = 0
 */
export function computeDeflectionAtX(
  xMm: number,
  loadN: number,
  horizontalThicknessMm: HorizontalThicknessMm
): number {
  const x = Math.max(0, Math.min(BRACKET_LENGTH_MM, xMm));
  const P = Math.max(0, loadN);
  const w = P / LOAD_PATCH_LENGTH_MM; // 20 N/mm at P = 1000 N
  const I = (BRACKET_WIDTH_MM * Math.pow(horizontalThicknessMm, 3)) / 12;
  const EI = STEEL_SPEC.youngsModulusMPa * I;

  if (EI <= 0 || P === 0) return 0;

  if (x <= LOAD_START_MM) {
    // E*I*v(x) = P * (175 * x^2 / 2 - x^3 / 6)
    const EIv = P * ((175 * x * x) / 2 - (x * x * x) / 6);
    return EIv / EI;
  }

  // At x = 150 mm:
  // E*I*v'(150) = P * (175 * 150 - 150^2 / 2) = 15000 * P
  // E*I*v(150)  = P * (175 * 150^2 / 2 - 150^3 / 6) = 1406250 * P
  const EIvPrime150 = 15000 * P;
  const EIv150 = 1406250 * P;
  const dx = x - LOAD_START_MM;
  const rem = LOAD_END_MM - x; // 200 - x
  const patchLen = LOAD_PATCH_LENGTH_MM; // 50

  const EIv =
    EIv150 +
    EIvPrime150 * dx +
    (w / 6) * (Math.pow(patchLen, 3) * dx + (Math.pow(rem, 4) - Math.pow(patchLen, 4)) / 4);

  return EIv / EI;
}

/**
 * Computes slope dv/dx at x in mm (rad) for pump alignment on the deflected plate.
 */
export function computeSlopeAtX(
  xMm: number,
  loadN: number,
  horizontalThicknessMm: HorizontalThicknessMm
): number {
  const x = Math.max(0, Math.min(BRACKET_LENGTH_MM, xMm));
  const P = Math.max(0, loadN);
  const w = P / LOAD_PATCH_LENGTH_MM;
  const I = (BRACKET_WIDTH_MM * Math.pow(horizontalThicknessMm, 3)) / 12;
  const EI = STEEL_SPEC.youngsModulusMPa * I;

  if (EI <= 0 || P === 0) return 0;

  if (x <= LOAD_START_MM) {
    return (P * (175 * x - (x * x) / 2)) / EI;
  }

  const EIvPrime150 = 15000 * P;
  const rem = LOAD_END_MM - x;
  return (EIvPrime150 + (w / 6) * (Math.pow(LOAD_PATCH_LENGTH_MM, 3) - Math.pow(rem, 3))) / EI;
}

export function calculateBracketMechanics(params: SimulationParams): AnalyticalResult {
  const { loadN, horizontalThicknessMm } = params;
  const P = Math.max(0, loadN);
  const t = horizontalThicknessMm;
  const b = BRACKET_WIDTH_MM;

  const I = (b * Math.pow(t, 3)) / 12;
  const Z = (b * Math.pow(t, 2)) / 6;

  // M(0) = P * 175 (175,000 N*mm at P = 1,000 N)
  const rootBendingMomentNmm = P * 175;
  const bendingStressMPa = Z > 0 ? rootBendingMomentNmm / Z : 0;
  const tipDeflectionMm = computeDeflectionAtX(BRACKET_LENGTH_MM, P, t);
  const factorOfSafety =
    bendingStressMPa > 0.0001 ? STEEL_SPEC.yieldStrengthMPa / bendingStressMPa : 999;

  const deflectionFails = tipDeflectionMm > 1.0;
  const stressFails = factorOfSafety < 2.0;

  return {
    lengthMm: BRACKET_LENGTH_MM,
    widthMm: b,
    verticalHeightMm: BRACKET_HEIGHT_MM,
    verticalThicknessMm: VERTICAL_THICKNESS_MM,
    horizontalThicknessMm: t,
    loadN: P,
    distributedLoadNPerMm: P / LOAD_PATCH_LENGTH_MM,
    reactionForceN: P,
    secondMomentOfAreaMm4: I,
    sectionModulusMm3: Z,
    rootBendingMomentNmm,
    bendingStressMPa,
    tipDeflectionMm,
    factorOfSafety,
    yieldStrengthMPa: STEEL_SPEC.yieldStrengthMPa,
    youngsModulusMPa: STEEL_SPEC.youngsModulusMPa,
    poissonRatio: STEEL_SPEC.poissonRatio,
    densityKgM3: STEEL_SPEC.densityKgM3,
    deflectionFails,
    stressFails,
    isFailed: deflectionFails || stressFails,
  };
}
