import { useMemo, useState } from 'react';
import { Anchor, Snowflake } from 'lucide-react';
import { calculateBracketMechanics } from './analytical';
import { BracketSimulator3D } from './components/BracketSimulator3D';
import { EngineeringReport } from './components/EngineeringReport';
import { StructuralControls } from './components/StructuralControls';
import { SimulationParams } from './types';

export function App() {
  const [params, setParams] = useState<SimulationParams>({
    loadN: 1000,
    horizontalThicknessMm: 10,
  });

  const result = useMemo(() => calculateBracketMechanics(params), [params]);

  return (
    <div className="min-h-screen bg-[#0A192F] text-[#F0F9FF] flex flex-col">
      {/* Header */}
      <header className="border-b border-[#1B3358] bg-[#06101F]/95 backdrop-blur sticky top-0 z-30">
        <div className="max-w-[1600px] mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#00B4D8]/15 border border-[#00B4D8]/50 flex items-center justify-center shrink-0">
              <Snowflake className="w-5 h-5 text-[#00B4D8]" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-mono uppercase tracking-widest px-2 py-0.5 rounded bg-[#112240] border border-[#233554] text-[#00B4D8]">
                  DME49A · Group 04
                </span>
                <span className="text-xs text-[#BAE6FD]/75 flex items-center gap-1">
                  <Anchor className="w-3 h-3 text-[#00B4D8]" />
                  LT Central Cooling-Water Pump Support Bracket
                </span>
              </div>
              <h1 className="text-sm sm:text-base font-bold text-[#F0F9FF] mt-0.5">
                Structural Integrity Review — LT Cooling Simulator &amp; Analytical Calculation Dashboard
              </h1>
            </div>
          </div>

          <div className="text-right text-[11px] text-[#BAE6FD]/80">
            <div className="font-medium text-[#F0F9FF]">
              S1 Iftekhar Alam Ifti · S2 Izzat Mustaqim Bin Mohd Radhi · S3 Jeevathashan A/L Muralli
            </div>
            <div className="font-mono text-[#00B4D8]">
              Beam theory only. Not Ansys or FEA results. · Units: mm / N / MPa
            </div>
          </div>
        </div>
      </header>

      {/* Main Dashboard Grid */}
      <main className="flex-1 max-w-[1600px] w-full mx-auto p-4 space-y-4">
        {/* 2-Column Simulator Workspace (3D Simulator + Analytical Controls & Results) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          <div className="lg:col-span-8">
            <BracketSimulator3D
              horizontalThicknessMm={params.horizontalThicknessMm}
              loadN={params.loadN}
              result={result}
            />
          </div>
          <div className="lg:col-span-4">
            <StructuralControls params={params} onChange={setParams} result={result} />
          </div>
        </div>

        {/* Bottom Full-Width Analytical Comparison & Reporting */}
        <EngineeringReport params={params} result={result} />
      </main>
    </div>
  );
}

export default App;
