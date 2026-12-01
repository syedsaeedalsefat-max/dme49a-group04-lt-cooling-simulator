export type HorizontalThicknessMm = 10 | 12;

export interface SimulationParams {
  loadN: number; // Default 1000 N
  horizontalThicknessMm: HorizontalThicknessMm; // 10 mm (Original) or 12 mm (Modified)
}

export interface AnalyticalResult {
  lengthMm: number; // 200 mm from front face of vertical plate
  widthMm: number; // 120 mm
  verticalHeightMm: number; // 150 mm
  verticalThicknessMm: number; // 10 mm
  horizontalThicknessMm: HorizontalThicknessMm; // 10 or 12 mm
  loadN: number; // 1000 N
  distributedLoadNPerMm: number; // w = P / 50 = 20 N/mm over 150..200 mm
  reactionForceN: number; // 1000 N
  secondMomentOfAreaMm4: number; // I = 120 * t^3 / 12
  sectionModulusMm3: number; // Z = 120 * t^2 / 6
  rootBendingMomentNmm: number; // M(0) = 175 * P (175,000 N*mm)
  bendingStressMPa: number; // Stress = M(0) / Z
  tipDeflectionMm: number; // v(200)
  factorOfSafety: number; // FoS = 250 / Stress
  yieldStrengthMPa: number; // 250 MPa
  youngsModulusMPa: number; // 200,000 MPa
  poissonRatio: number; // 0.30
  densityKgM3: number; // 7850 kg/m^3
  deflectionFails: boolean; // v(200) > 1.0 mm
  stressFails: boolean; // FoS < 2.0
  isFailed: boolean;
}

export type CameraPreset = 'iso' | 'front' | 'side' | 'top';

export interface ReportingState {
  contributions: {
    s1: string;
    s2: string;
    s3: string;
  };
  reflections: {
    s1: string;
    s2: string;
    s3: string;
  };
  aiUseLog: string;
}
