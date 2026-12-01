export type MaterialId = 'structural_steel' | 'stainless_316' | 'aluminium_5083';

export interface MaterialSpec {
  id: MaterialId;
  name: string;
  shortName: string;
  youngsModulusMPa: number;
  yieldStrengthMPa: number;
  densityKgM3: number;
  colorHex: string;
}

export interface SimulationParams {
  loadN: number; // 0 - 3000 N (default 1000 N)
  thicknessMm: number; // 5 - 20 mm (default 10 mm)
  materialId: MaterialId;
  hasGusset: boolean;
}

export interface AnalyticalResult {
  effectiveSpanMm: number;
  widthMm: number;
  thicknessMm: number;
  loadN: number;
  bendingMomentNmm: number;
  secondMomentOfAreaMm4: number;
  bendingStressMPa: number;
  shearStressMPa: number;
  vonMisesStressMPa: number;
  tipDeflectionMm: number;
  factorOfSafety: number;
  yieldStrengthMPa: number;
  youngsModulusMPa: number;
  isFailed: boolean;
  failureReasons: string[];
}

export type CameraPreset = 'iso' | 'front' | 'side' | 'top';

export interface MeshRow {
  id: 'coarse' | 'medium' | 'fine';
  label: string;
  elements: string;
  maxStressMPa: string;
  maxDeflectionMm: string;
}

export interface AnsysEvidenceState {
  meshRows: MeshRow[];
  reactionForceN: string;
  gussetAnsysStressMPa: string;
  gussetAnsysDeflectionMm: string;
  gussetNotes: string;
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
