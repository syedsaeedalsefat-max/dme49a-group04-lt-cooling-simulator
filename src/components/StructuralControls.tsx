import React from 'react';
import { Activity, Calculator, Layers, ShieldAlert, ShieldCheck, Sliders } from 'lucide-react';
import { MATERIALS } from '../analytical';
import { AnalyticalResult, MaterialId, SimulationParams } from '../types';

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
  const material = MATERIALS[params.materialId];

  const updateParam = <K extends keyof SimulationParams>(key: K, value: SimulationParams[K]) => {
    onChange({ ...params, [key]: value });
  };

  return (
    <aside className="flex flex-col gap-4 p-4 rounded-xl bg-[#112240]/90 border border-[#1B3358]">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[#1B3358] pb-3">
        <div className="flex items-center gap-2">
          <Sliders className="w-4 h-4 text-[#00B4D8]" />
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[#F0F9FF]">
            Structural Controls
          </h2>
        </div>
        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#06101F] border border-[#233554] text-[#00B4D8]">
          mm / N / MPa
        </span>
      </div>

      {/* Sliders & Inputs */}
      <div className="space-y-4">
        {/* Load P */}
        <div className="p-3 rounded-lg bg-[#06101F] border border-[#1B3358]">
          <div className="flex justify-between items-center mb-2">
            <label htmlFor="load-slider" className="text-xs font-medium text-[#F0F9FF]">
              Downward Load (P)
            </label>
            <span className="text-xs font-mono font-bold text-[#00B4D8]">
              {params.loadN.toLocaleString()} N
            </span>
          </div>
          <input
            id="load-slider"
            type="range"
            min={0}
            max={3000}
            step={50}
            value={params.loadN}
            onChange={(e) => updateParam('loadN', Number(e.target.value))}
            className="w-full marine-slider"
          />
          <div className="flex justify-between text-[10px] font-mono text-[#BAE6FD]/50 mt-1">
            <span>0 N</span>
            <span>1,000 N (Design)</span>
            <span>3,000 N</span>
          </div>
        </div>

        {/* Plate Thickness t */}
        <div className="p-3 rounded-lg bg-[#06101F] border border-[#1B3358]">
          <div className="flex justify-between items-center mb-2">
            <label htmlFor="thickness-slider" className="text-xs font-medium text-[#F0F9FF]">
              Plate Thickness (t)
            </label>
            <span className="text-xs font-mono font-bold text-[#00B4D8]">
              {params.thicknessMm.toFixed(1)} mm
            </span>
          </div>
          <input
            id="thickness-slider"
            type="range"
            min={5}
            max={20}
            step={0.5}
            value={params.thicknessMm}
            onChange={(e) => updateParam('thicknessMm', Number(e.target.value))}
            className="w-full marine-slider"
          />
          <div className="flex justify-between text-[10px] font-mono text-[#BAE6FD]/50 mt-1">
            <span>5 mm</span>
            <span>10 mm (Base)</span>
            <span>20 mm</span>
          </div>
        </div>

        {/* Material Dropdown */}
        <div className="p-3 rounded-lg bg-[#06101F] border border-[#1B3358]">
          <label
            htmlFor="material-select"
            className="flex items-center gap-1.5 text-xs font-medium text-[#F0F9FF] mb-2"
          >
            <Layers className="w-3.5 h-3.5 text-[#00B4D8]" />
            Bracket Material
          </label>
          <select
            id="material-select"
            value={params.materialId}
            onChange={(e) => updateParam('materialId', e.target.value as MaterialId)}
            className="w-full px-2.5 py-2 rounded bg-[#112240] border border-[#233554] text-xs text-[#F0F9FF] focus:outline-none focus:border-[#00B4D8]"
          >
            {Object.values(MATERIALS).map((mat) => (
              <option key={mat.id} value={mat.id}>
                {mat.name}
              </option>
            ))}
          </select>
          <div className="flex justify-between text-[10px] font-mono text-[#BAE6FD]/70 mt-2">
            <span>E = {(material.youngsModulusMPa / 1000).toFixed(0)} GPa</span>
            <span>σ_y = {material.yieldStrengthMPa} MPa</span>
          </div>
        </div>

        {/* Gusset Toggle */}
        <div className="p-3 rounded-lg bg-[#06101F] border border-[#1B3358] flex items-center justify-between gap-3">
          <div>
            <div className="text-xs font-medium text-[#F0F9FF]">Triangular Gusset Support</div>
            <div className="text-[10px] text-[#BAE6FD]/70">
              Shortens effective span L by 60 mm
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={params.hasGusset}
            onClick={() => updateParam('hasGusset', !params.hasGusset)}
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ${
              params.hasGusset ? 'bg-[#00B4D8]' : 'bg-[#1B3358]'
            }`}
          >
            <span
              className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition duration-200 ${
                params.hasGusset ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>
      </div>

      {/* Live Math Engine Output */}
      <div className="p-3.5 rounded-lg bg-[#06101F] border border-[#1B3358] space-y-2.5">
        <div className="flex items-center justify-between border-b border-[#1B3358] pb-2">
          <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#F0F9FF]">
            <Calculator className="w-3.5 h-3.5 text-[#00B4D8]" />
            Analytical Math Engine
          </span>
          <span className="text-[10px] font-mono text-[#BAE6FD]/60">
            L = {result.effectiveSpanMm} mm
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2 rounded bg-[#112240]/60 border border-[#1B3358]">
            <div className="text-[10px] text-[#BAE6FD]/70">Bending Moment (M)</div>
            <div className="font-mono font-semibold text-[#F0F9FF]">
              {(result.bendingMomentNmm / 1000).toFixed(2)} N·m
            </div>
          </div>

          <div className="p-2 rounded bg-[#112240]/60 border border-[#1B3358]">
            <div className="text-[10px] text-[#BAE6FD]/70">Inertia (I)</div>
            <div className="font-mono font-semibold text-[#F0F9FF]">
              {result.secondMomentOfAreaMm4.toLocaleString(undefined, { maximumFractionDigits: 0 })}{' '}
              mm⁴
            </div>
          </div>

          <div className="p-2 rounded bg-[#112240]/60 border border-[#1B3358]">
            <div className="text-[10px] text-[#BAE6FD]/70">Bending Stress (σ_b)</div>
            <div className="font-mono font-semibold text-[#F0F9FF]">
              {result.bendingStressMPa.toFixed(2)} MPa
            </div>
          </div>

          <div className="p-2 rounded bg-[#112240]/60 border border-[#1B3358]">
            <div className="text-[10px] text-[#BAE6FD]/70">Shear Stress (τ)</div>
            <div className="font-mono font-semibold text-[#F0F9FF]">
              {result.shearStressMPa.toFixed(2)} MPa
            </div>
          </div>
        </div>

        {/* Key Design Criteria Readouts */}
        <div className="pt-1 space-y-2">
          <div className="flex items-center justify-between p-2 rounded bg-[#112240] border border-[#233554]">
            <span className="text-xs text-[#BAE6FD] flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-[#00B4D8]" />
              Von Mises (σ_vm)
            </span>
            <span className="font-mono text-sm font-bold text-[#F0F9FF]">
              {result.vonMisesStressMPa.toFixed(2)} MPa
            </span>
          </div>

          <div className="flex items-center justify-between p-2 rounded bg-[#112240] border border-[#233554]">
            <span className="text-xs text-[#BAE6FD]">Tip Deflection (δ ≤ 1.0 mm)</span>
            <span
              className={`font-mono text-sm font-bold ${
                result.tipDeflectionMm > 1.0 ? 'text-[#EF233C]' : 'text-emerald-400'
              }`}
            >
              {result.tipDeflectionMm.toFixed(3)} mm
            </span>
          </div>

          <div className="flex items-center justify-between p-2 rounded bg-[#112240] border border-[#233554]">
            <span className="text-xs text-[#BAE6FD] flex items-center gap-1.5">
              {result.factorOfSafety < 2.0 ? (
                <ShieldAlert className="w-3.5 h-3.5 text-[#EF233C]" />
              ) : (
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              )}
              Factor of Safety (FoS ≥ 2.0)
            </span>
            <span
              className={`font-mono text-sm font-bold ${
                result.factorOfSafety < 2.0 ? 'text-[#EF233C]' : 'text-emerald-400'
              }`}
            >
              {result.factorOfSafety >= 999 ? '∞' : result.factorOfSafety.toFixed(2)}
            </span>
          </div>
        </div>
      </div>
    </aside>
  );
};
