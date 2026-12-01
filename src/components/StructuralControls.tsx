import React from 'react';
import {
  AlertTriangle,
  Calculator,
  CheckCircle2,
  Info,
  Layers,
  ShieldAlert,
  ShieldCheck,
  Sliders,
} from 'lucide-react';
import { STEEL_SPEC } from '../analytical';
import { AnalyticalResult, HorizontalThicknessMm, SimulationParams } from '../types';

interface StructuralControlsProps {
  params: SimulationParams;
  onChange: (next: SimulationParams) => void;
  result: AnalyticalResult;
}

export const StructuralControls: React.FC<StructuralControlsProps> = ({
  params,
  onChange,
  result,
}) => {
  const setPlateThickness = (thickness: HorizontalThicknessMm) => {
    onChange({ ...params, horizontalThicknessMm: thickness });
  };

  return (
    <aside className="flex flex-col gap-4 p-4 rounded-xl bg-[#112240]/90 border border-[#1B3358]">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[#1B3358] pb-3">
        <div className="flex items-center gap-2">
          <Sliders className="w-4 h-4 text-[#00B4D8]" />
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[#F0F9FF]">
            Analytical Controls &amp; Results
          </h2>
        </div>
        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#06101F] border border-[#233554] text-[#00B4D8]">
          mm / N / MPa
        </span>
      </div>

      {/* Beam Theory Disclaimer */}
      <div className="p-2.5 rounded-lg bg-[#00B4D8]/10 border border-[#00B4D8]/40 flex items-center gap-2 text-[11px] font-mono text-[#BAE6FD]">
        <Info className="w-3.5 h-3.5 text-[#00B4D8] shrink-0" />
        <span>Beam theory only. Not Ansys or FEA results.</span>
      </div>

      {/* Horizontal Plate 10 mm / 12 mm Switch (replaces gusset switch) */}
      <div className="p-3 rounded-lg bg-[#06101F] border border-[#1B3358] space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-[#F0F9FF]">Horizontal Plate Thickness</span>
          <span className="text-[11px] font-mono text-[#00B4D8]">
            {params.horizontalThicknessMm === 10 ? 'Original (10 mm)' : 'Modified (12 mm)'}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setPlateThickness(10)}
            className={`py-2 px-3 rounded-lg border text-xs font-mono transition-colors ${
              params.horizontalThicknessMm === 10
                ? 'bg-[#00B4D8]/20 border-[#00B4D8] text-[#F0F9FF] font-semibold'
                : 'bg-[#112240] border-[#233554] text-[#BAE6FD]/75 hover:border-[#00B4D8]/50'
            }`}
          >
            10 mm (Original)
          </button>
          <button
            type="button"
            onClick={() => setPlateThickness(12)}
            className={`py-2 px-3 rounded-lg border text-xs font-mono transition-colors ${
              params.horizontalThicknessMm === 12
                ? 'bg-[#00B4D8]/20 border-[#00B4D8] text-[#F0F9FF] font-semibold'
                : 'bg-[#112240] border-[#233554] text-[#BAE6FD]/75 hover:border-[#00B4D8]/50'
            }`}
          >
            12 mm (Modified)
          </button>
        </div>
      </div>

      {/* Specification Summary */}
      <div className="p-3 rounded-lg bg-[#06101F] border border-[#1B3358] space-y-1.5 text-[11px]">
        <div className="flex items-center gap-1.5 text-xs font-medium text-[#F0F9FF] mb-1">
          <Layers className="w-3.5 h-3.5 text-[#00B4D8]" />
          Material &amp; Boundary Specification
        </div>
        <div className="flex justify-between font-mono text-[#BAE6FD]/80">
          <span>Material:</span>
          <span className="text-[#F0F9FF]">Steel (E = 200 GPa, ν = 0.30)</span>
        </div>
        <div className="flex justify-between font-mono text-[#BAE6FD]/80">
          <span>Yield / Density:</span>
          <span className="text-[#F0F9FF]">250 MPa · 7,850 kg/m³</span>
        </div>
        <div className="flex justify-between font-mono text-[#BAE6FD]/80">
          <span>Uniform Load (150–200 mm):</span>
          <span className="text-[#00B4D8]">
            {params.loadN.toLocaleString()} N ({result.distributedLoadNPerMm.toFixed(0)} N/mm)
          </span>
        </div>
        <div className="flex justify-between font-mono text-[#BAE6FD]/80">
          <span>Reaction Force (Fixed Rear):</span>
          <span className="text-[#F0F9FF]">{result.reactionForceN.toLocaleString()} N</span>
        </div>
      </div>

      {/* Analytical Calculation Output */}
      <div className="p-3.5 rounded-lg bg-[#06101F] border border-[#1B3358] space-y-2.5">
        <div className="flex items-center justify-between border-b border-[#1B3358] pb-2">
          <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#F0F9FF]">
            <Calculator className="w-3.5 h-3.5 text-[#00B4D8]" />
            Cantilever Beam Theory
          </span>
          <span className="text-[10px] font-mono text-[#BAE6FD]/60">x = 0 at front face</span>
        </div>

        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2 rounded bg-[#112240]/60 border border-[#1B3358]">
            <div className="text-[10px] text-[#BAE6FD]/70">Moment M(0)</div>
            <div className="font-mono font-semibold text-[#F0F9FF]">
              {result.rootBendingMomentNmm.toLocaleString()} N·mm
            </div>
          </div>

          <div className="p-2 rounded bg-[#112240]/60 border border-[#1B3358]">
            <div className="text-[10px] text-[#BAE6FD]/70">Inertia I = bt³/12</div>
            <div className="font-mono font-semibold text-[#F0F9FF]">
              {result.secondMomentOfAreaMm4.toLocaleString()} mm⁴
            </div>
          </div>

          <div className="p-2 rounded bg-[#112240]/60 border border-[#1B3358]">
            <div className="text-[10px] text-[#BAE6FD]/70">Section Mod Z = bt²/6</div>
            <div className="font-mono font-semibold text-[#F0F9FF]">
              {result.sectionModulusMm3.toLocaleString()} mm³
            </div>
          </div>

          <div className="p-2 rounded bg-[#112240]/60 border border-[#1B3358]">
            <div className="text-[10px] text-[#BAE6FD]/70">Yield σ_y</div>
            <div className="font-mono font-semibold text-[#F0F9FF]">
              {STEEL_SPEC.yieldStrengthMPa} MPa
            </div>
          </div>
        </div>

        {/* Required Outputs */}
        <div className="pt-1 space-y-2">
          <div className="flex items-center justify-between p-2 rounded bg-[#112240] border border-[#233554]">
            <span className="text-xs text-[#BAE6FD]">Bending Stress (175000 / Z)</span>
            <span className="font-mono text-sm font-bold text-[#F0F9FF]">
              {result.bendingStressMPa.toFixed(1)} MPa
            </span>
          </div>

          <div className="flex items-center justify-between p-2 rounded bg-[#112240] border border-[#233554]">
            <span className="text-xs text-[#BAE6FD]">Tip Deflection v(200)</span>
            <span
              className={`font-mono text-sm font-bold ${
                result.deflectionFails ? 'text-[#EF233C]' : 'text-emerald-400'
              }`}
            >
              {result.tipDeflectionMm.toFixed(2)} mm
            </span>
          </div>

          <div className="flex items-center justify-between p-2 rounded bg-[#112240] border border-[#233554]">
            <span className="text-xs text-[#BAE6FD] flex items-center gap-1.5">
              {result.stressFails ? (
                <ShieldAlert className="w-3.5 h-3.5 text-[#EF233C]" />
              ) : (
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              )}
              Factor of Safety (250 / σ)
            </span>
            <span
              className={`font-mono text-sm font-bold ${
                result.stressFails ? 'text-[#EF233C]' : 'text-emerald-400'
              }`}
            >
              {result.factorOfSafety.toFixed(2)}
            </span>
          </div>
        </div>

        {/* Pass / Fail Status Banner */}
        <div
          className={`p-2.5 rounded-lg border flex items-center gap-2 text-xs font-mono ${
            result.isFailed
              ? 'bg-[#EF233C]/15 border-[#EF233C] text-[#EF233C]'
              : 'bg-emerald-500/15 border-emerald-500/60 text-emerald-300'
          }`}
        >
          {result.isFailed ? (
            <>
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>DEFLECTION FAILS 1.0 mm LIMIT</span>
            </>
          ) : (
            <>
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>PASSES (v(200) ≤ 1.0 mm &amp; FoS ≥ 2.0)</span>
            </>
          )}
        </div>
      </div>
    </aside>
  );
};
