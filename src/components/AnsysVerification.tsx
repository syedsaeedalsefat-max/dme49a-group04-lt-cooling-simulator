import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  FileDown,
  FileText,
  GitCompare,
  Printer,
  RotateCcw,
  Users,
} from 'lucide-react';
import { calculateBracketMechanics, MATERIALS } from '../analytical';
import { AnsysEvidenceState, AnalyticalResult, SimulationParams } from '../types';

const STORAGE_KEY = 'dme49a_g04_ansys_evidence';

const DEFAULT_EVIDENCE: AnsysEvidenceState = {
  meshRows: [
    { id: 'coarse', label: 'Coarse Mesh', elements: '', maxStressMPa: '', maxDeflectionMm: '' },
    { id: 'medium', label: 'Medium Mesh', elements: '', maxStressMPa: '', maxDeflectionMm: '' },
    { id: 'fine', label: 'Fine Mesh', elements: '', maxStressMPa: '', maxDeflectionMm: '' },
  ],
  reactionForceN: '1000',
  gussetAnsysStressMPa: '',
  gussetAnsysDeflectionMm: '',
  gussetNotes: '',
  contributions: {
    s1: 'CAD Geometry, Ansys Mesh Convergence & Analytical Verification',
    s2: 'Boundary Conditions, Reaction Check & Gusset Redesign Study',
    s3: 'LT Cooling Telemetry Integration, Report Compilation & QA',
  },
  reflections: {
    s1: '',
    s2: '',
    s3: '',
  },
  aiUseLog: '',
};

interface AnsysVerificationProps {
  params: SimulationParams;
  result: AnalyticalResult;
}

function calcPercentChange(prevVal: string, currVal: string): string {
  const prev = parseFloat(prevVal);
  const curr = parseFloat(currVal);
  if (Number.isNaN(prev) || Number.isNaN(curr) || prev === 0) return '—';
  const pct = ((curr - prev) / Math.abs(prev)) * 100;
  const sign = pct > 0 ? '+' : '';
  return `${sign}${pct.toFixed(2)}%`;
}

export const AnsysVerification: React.FC<AnsysVerificationProps> = ({ params, result }) => {
  const [evidence, setEvidence] = useState<AnsysEvidenceState>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        return { ...DEFAULT_EVIDENCE, ...JSON.parse(saved) };
      }
    } catch {
      // Ignore storage parse errors
    }
    return DEFAULT_EVIDENCE;
  });

  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(evidence));
      setSavedNotice(true);
      const timer = setTimeout(() => setSavedNotice(false), 1200);
      return () => clearTimeout(timer);
    } catch {
      return undefined;
    }
  }, [evidence]);

  // Analytical comparison: Base (no gusset) vs Modified (with gusset)
  const baseAnalytical = calculateBracketMechanics({ ...params, hasGusset: false });
  const gussetAnalytical = calculateBracketMechanics({ ...params, hasGusset: true });

  const reactionNum = parseFloat(evidence.reactionForceN);
  const reactionErrorPct =
    !Number.isNaN(reactionNum) && reactionNum >= 0
      ? ((reactionNum - 1000) / 1000) * 100
      : null;

  const updateMeshField = (
    idx: number,
    field: 'elements' | 'maxStressMPa' | 'maxDeflectionMm',
    value: string
  ) => {
    setEvidence((prev) => {
      const nextRows = [...prev.meshRows];
      nextRows[idx] = { ...nextRows[idx], [field]: value };
      return { ...prev, meshRows: nextRows };
    });
  };

  const handleReset = () => {
    setEvidence(DEFAULT_EVIDENCE);
    localStorage.removeItem(STORAGE_KEY);
  };

  const buildReportHtml = () => {
    const material = MATERIALS[params.materialId];
    const stressPct1 = calcPercentChange(
      evidence.meshRows[0].maxStressMPa,
      evidence.meshRows[1].maxStressMPa
    );
    const stressPct2 = calcPercentChange(
      evidence.meshRows[1].maxStressMPa,
      evidence.meshRows[2].maxStressMPa
    );
    const deflPct1 = calcPercentChange(
      evidence.meshRows[0].maxDeflectionMm,
      evidence.meshRows[1].maxDeflectionMm
    );
    const deflPct2 = calcPercentChange(
      evidence.meshRows[1].maxDeflectionMm,
      evidence.meshRows[2].maxDeflectionMm
    );

    return `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>DME49A Group 04 — Structural Integrity Report</title>
<style>
  body { font-family: Arial, sans-serif; color: #0f172a; margin: 32px; line-height: 1.45; }
  h1 { font-size: 20px; margin-bottom: 4px; color: #0a192f; }
  h2 { font-size: 14px; margin-top: 22px; border-bottom: 2px solid #00b4d8; padding-bottom: 4px; text-transform: uppercase; letter-spacing: 0.04em; }
  .meta { font-size: 12px; color: #475569; margin-bottom: 16px; }
  table { width: 100%; border-collapse: collapse; margin-top: 8px; font-size: 12px; }
  th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; }
  th { background: #f1f5f9; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; font-size: 12px; }
  .box { border: 1px solid #cbd5e1; padding: 10px; border-radius: 6px; background: #f8fafc; }
  .status-pass { color: #047857; font-weight: bold; }
  .status-fail { color: #dc2626; font-weight: bold; }
  @media print { body { margin: 16px; } }
</style>
</head>
<body>
  <h1>DME49A Group 04 — Structural Integrity Review Report</h1>
  <div class="meta">
    <strong>Title:</strong> Structural Integrity Review of a Low-Temperature (LT) Central Cooling-Water Pump Support Bracket<br/>
    <strong>Course:</strong> DME49A — Diploma in Marine Engineering | <strong>Equipment:</strong> LT Central Cooling-Water Pump<br/>
    <strong>Team:</strong> S1 Iftekhar Alam Ifti, S2 Izzat Mustaqim Bin Mohd Radhi, S3 Jeevathashan A/L Muralli<br/>
    <strong>Generated:</strong> ${new Date().toLocaleString()}
  </div>

  <h2>1. Analytical Simulation Snapshot</h2>
  <div class="grid">
    <div class="box">
      <strong>Input Parameters</strong><br/>
      Load (P): ${params.loadN} N<br/>
      Plate Thickness (t): ${params.thicknessMm} mm<br/>
      Material: ${material.name} (E = ${material.youngsModulusMPa} MPa, σ_y = ${material.yieldStrengthMPa} MPa)<br/>
      Gusset Support: ${params.hasGusset ? 'Enabled (L = ' + result.effectiveSpanMm + ' mm)' : 'Disabled (L = ' + result.effectiveSpanMm + ' mm)'}
    </div>
    <div class="box">
      <strong>Analytical Results</strong><br/>
      Von Mises Stress (σ_vm): ${result.vonMisesStressMPa.toFixed(2)} MPa<br/>
      Tip Deflection (δ): ${result.tipDeflectionMm.toFixed(3)} mm<br/>
      Factor of Safety (FoS): ${result.factorOfSafety >= 999 ? '∞' : result.factorOfSafety.toFixed(2)}<br/>
      HVAC Status: <span class="${result.isFailed ? 'status-fail' : 'status-pass'}">${result.isFailed ? 'FAILED' : 'NOMINAL'}</span>
    </div>
  </div>

  <h2>2. Ansys Mesh Convergence Study</h2>
  <table>
    <thead>
      <tr>
        <th>Mesh Density</th>
        <th>Elements</th>
        <th>Max Stress (MPa)</th>
        <th>Stress Δ%</th>
        <th>Max Deflection (mm)</th>
        <th>Deflection Δ%</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td>Coarse</td>
        <td>${evidence.meshRows[0].elements || '—'}</td>
        <td>${evidence.meshRows[0].maxStressMPa || '—'}</td>
        <td>—</td>
        <td>${evidence.meshRows[0].maxDeflectionMm || '—'}</td>
        <td>—</td>
      </tr>
      <tr>
        <td>Medium</td>
        <td>${evidence.meshRows[1].elements || '—'}</td>
        <td>${evidence.meshRows[1].maxStressMPa || '—'}</td>
        <td>${stressPct1}</td>
        <td>${evidence.meshRows[1].maxDeflectionMm || '—'}</td>
        <td>${deflPct1}</td>
      </tr>
      <tr>
        <td>Fine</td>
        <td>${evidence.meshRows[2].elements || '—'}</td>
        <td>${evidence.meshRows[2].maxStressMPa || '—'}</td>
        <td>${stressPct2}</td>
        <td>${evidence.meshRows[2].maxDeflectionMm || '—'}</td>
        <td>${deflPct2}</td>
      </tr>
    </tbody>
  </table>

  <h2>3. Equilibrium Reaction Check &amp; Gusset Comparison</h2>
  <div class="grid">
    <div class="box">
      <strong>Vertical Reaction Check (Target: 1,000 N)</strong><br/>
      Ansys Vertical Reaction: ${evidence.reactionForceN || '—'} N<br/>
      Error vs 1,000 N: ${reactionErrorPct !== null ? reactionErrorPct.toFixed(3) + '%' : '—'}
    </div>
    <div class="box">
      <strong>Modified Design (With Triangular Gusset)</strong><br/>
      Analytical Base → Gusset Stress: ${baseAnalytical.vonMisesStressMPa.toFixed(2)} → ${gussetAnalytical.vonMisesStressMPa.toFixed(2)} MPa<br/>
      Analytical Base → Gusset Deflection: ${baseAnalytical.tipDeflectionMm.toFixed(3)} → ${gussetAnalytical.tipDeflectionMm.toFixed(3)} mm<br/>
      Ansys Gusset Max Stress: ${evidence.gussetAnsysStressMPa || '—'} MPa | Deflection: ${evidence.gussetAnsysDeflectionMm || '—'} mm<br/>
      Notes: ${evidence.gussetNotes || '—'}
    </div>
  </div>

  <h2>4. Team Contribution Record</h2>
  <table>
    <thead><tr><th>Member</th><th>Contribution</th></tr></thead>
    <tbody>
      <tr><td>S1 Iftekhar Alam Ifti</td><td>${evidence.contributions.s1 || '—'}</td></tr>
      <tr><td>S2 Izzat Mustaqim Bin Mohd Radhi</td><td>${evidence.contributions.s2 || '—'}</td></tr>
      <tr><td>S3 Jeevathashan A/L Muralli</td><td>${evidence.contributions.s3 || '—'}</td></tr>
    </tbody>
  </table>

  <h2>5. Individual Reflections</h2>
  <div class="box" style="margin-bottom:8px;"><strong>S1 Iftekhar Alam Ifti:</strong> ${evidence.reflections.s1 || '—'}</div>
  <div class="box" style="margin-bottom:8px;"><strong>S2 Izzat Mustaqim Bin Mohd Radhi:</strong> ${evidence.reflections.s2 || '—'}</div>
  <div class="box"><strong>S3 Jeevathashan A/L Muralli:</strong> ${evidence.reflections.s3 || '—'}</div>

  <h2>6. AI Use Log</h2>
  <div class="box">${evidence.aiUseLog || 'No AI use entries recorded.'}</div>
</body>
</html>`;
  };

  const handlePrintPdf = () => {
    const html = buildReportHtml();
    const win = window.open('', '_blank', 'width=900,height=750');
    if (win) {
      win.document.open();
      win.document.write(html);
      win.document.close();
      win.focus();
      setTimeout(() => win.print(), 250);
    }
  };

  const handleDownloadHtml = () => {
    const html = buildReportHtml();
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'DME49A_Group04_LT_Cooling_FEA_Report.html';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section className="p-5 rounded-xl bg-[#112240]/90 border border-[#1B3358] space-y-6">
      {/* Section Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1B3358] pb-4">
        <div className="flex items-center gap-2.5">
          <ClipboardCheck className="w-5 h-5 text-[#00B4D8]" />
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wider text-[#F0F9FF]">
              Ansys Verification Evidence &amp; Engineering Reporting
            </h2>
            <p className="text-xs text-[#BAE6FD]/70">
              All entries auto-save locally to browser storage (`dme49a_g04_*`).
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {savedNotice && (
            <span className="flex items-center gap-1 text-[11px] font-mono text-emerald-400 mr-1">
              <CheckCircle2 className="w-3.5 h-3.5" /> Saved
            </span>
          )}
          <button
            type="button"
            onClick={handleReset}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#06101F] border border-[#233554] text-xs text-[#BAE6FD] hover:border-[#EF233C]/60 hover:text-white transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Form
          </button>
          <button
            type="button"
            onClick={handleDownloadHtml}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#06101F] border border-[#00B4D8]/60 text-xs text-[#00B4D8] hover:bg-[#00B4D8]/10 transition-colors"
          >
            <FileDown className="w-3.5 h-3.5" />
            Export HTML
          </button>
          <button
            type="button"
            onClick={handlePrintPdf}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#00B4D8] text-[#06101F] font-semibold text-xs hover:bg-[#48CAE4] transition-colors shadow-lg shadow-[#00B4D8]/20"
          >
            <Printer className="w-3.5 h-3.5" />
            Print / Save PDF
          </button>
        </div>
      </div>

      {/* Top Row: Mesh Convergence + Reaction Check + Gusset Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Mesh Convergence Table */}
        <div className="lg:col-span-7 p-4 rounded-lg bg-[#06101F] border border-[#1B3358]">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#00B4D8] mb-3">
            1. Mesh Convergence Study (Ansys Mechanical)
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-[#1B3358] text-[#BAE6FD]/70">
                  <th className="py-2 pr-2 font-medium">Mesh</th>
                  <th className="py-2 px-2 font-medium">Elements</th>
                  <th className="py-2 px-2 font-medium">Max Stress (MPa)</th>
                  <th className="py-2 px-2 font-medium">Stress Δ%</th>
                  <th className="py-2 px-2 font-medium">Max Defl (mm)</th>
                  <th className="py-2 pl-2 font-medium">Defl Δ%</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1B3358]/60">
                {evidence.meshRows.map((row, idx) => {
                  const prevRow = idx > 0 ? evidence.meshRows[idx - 1] : null;
                  const stressDelta = prevRow
                    ? calcPercentChange(prevRow.maxStressMPa, row.maxStressMPa)
                    : '—';
                  const deflDelta = prevRow
                    ? calcPercentChange(prevRow.maxDeflectionMm, row.maxDeflectionMm)
                    : '—';

                  return (
                    <tr key={row.id}>
                      <td className="py-2 pr-2 font-medium text-[#F0F9FF] whitespace-nowrap">
                        {row.label}
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="number"
                          placeholder="e.g. 12500"
                          value={row.elements}
                          onChange={(e) => updateMeshField(idx, 'elements', e.target.value)}
                          className="w-24 px-2 py-1 rounded bg-[#112240] border border-[#233554] font-mono text-xs text-[#F0F9FF] focus:outline-none focus:border-[#00B4D8]"
                        />
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="number"
                          step="0.01"
                          placeholder="MPa"
                          value={row.maxStressMPa}
                          onChange={(e) => updateMeshField(idx, 'maxStressMPa', e.target.value)}
                          className="w-24 px-2 py-1 rounded bg-[#112240] border border-[#233554] font-mono text-xs text-[#F0F9FF] focus:outline-none focus:border-[#00B4D8]"
                        />
                      </td>
                      <td className="py-2 px-2 font-mono text-[#00B4D8]">{stressDelta}</td>
                      <td className="py-2 px-2">
                        <input
                          type="number"
                          step="0.001"
                          placeholder="mm"
                          value={row.maxDeflectionMm}
                          onChange={(e) => updateMeshField(idx, 'maxDeflectionMm', e.target.value)}
                          className="w-24 px-2 py-1 rounded bg-[#112240] border border-[#233554] font-mono text-xs text-[#F0F9FF] focus:outline-none focus:border-[#00B4D8]"
                        />
                      </td>
                      <td className="py-2 pl-2 font-mono text-[#00B4D8]">{deflDelta}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Reaction Check & Modified Design Comparison */}
        <div className="lg:col-span-5 space-y-4">
          {/* Reaction Check */}
          <div className="p-4 rounded-lg bg-[#06101F] border border-[#1B3358]">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#00B4D8] mb-2.5">
              2. Vertical Reaction Force Check (vs 1,000 N)
            </h3>
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex-1 min-w-[140px]">
                <label className="block text-[10px] text-[#BAE6FD]/70 mb-1">
                  Ansys Reaction F_y (N)
                </label>
                <input
                  type="number"
                  step="0.1"
                  value={evidence.reactionForceN}
                  onChange={(e) =>
                    setEvidence((prev) => ({ ...prev, reactionForceN: e.target.value }))
                  }
                  className="w-full px-2.5 py-1.5 rounded bg-[#112240] border border-[#233554] font-mono text-xs text-[#F0F9FF] focus:outline-none focus:border-[#00B4D8]"
                />
              </div>
              <div className="p-2.5 rounded bg-[#112240] border border-[#233554] min-w-[130px]">
                <div className="text-[10px] text-[#BAE6FD]/70">Error vs 1,000 N</div>
                <div
                  className={`text-sm font-mono font-bold ${
                    reactionErrorPct !== null && Math.abs(reactionErrorPct) <= 2
                      ? 'text-emerald-400'
                      : 'text-[#EF233C]'
                  }`}
                >
                  {reactionErrorPct !== null
                    ? `${reactionErrorPct >= 0 ? '+' : ''}${reactionErrorPct.toFixed(3)}%`
                    : '—'}
                </div>
              </div>
            </div>
          </div>

          {/* Modified Design Comparison */}
          <div className="p-4 rounded-lg bg-[#06101F] border border-[#1B3358]">
            <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#00B4D8] mb-2.5">
              <GitCompare className="w-3.5 h-3.5" />
              3. Modified Design (Gusset Comparison)
            </h3>
            <div className="grid grid-cols-2 gap-2 text-xs mb-3">
              <div className="p-2 rounded bg-[#112240]/70 border border-[#1B3358]">
                <div className="text-[10px] text-[#BAE6FD]/70">Base (No Gusset)</div>
                <div className="font-mono text-[#F0F9FF]">
                  {baseAnalytical.vonMisesStressMPa.toFixed(1)} MPa ·{' '}
                  {baseAnalytical.tipDeflectionMm.toFixed(3)} mm
                </div>
              </div>
              <div className="p-2 rounded bg-[#112240]/70 border border-[#00B4D8]/40">
                <div className="text-[10px] text-[#00B4D8]">With Gusset (-60mm L)</div>
                <div className="font-mono text-[#F0F9FF]">
                  {gussetAnalytical.vonMisesStressMPa.toFixed(1)} MPa ·{' '}
                  {gussetAnalytical.tipDeflectionMm.toFixed(3)} mm
                </div>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10px] text-[#BAE6FD]/70 mb-1">
                  Ansys Gusset Stress (MPa)
                </label>
                <input
                  type="number"
                  step="0.01"
                  placeholder="MPa"
                  value={evidence.gussetAnsysStressMPa}
                  onChange={(e) =>
                    setEvidence((prev) => ({ ...prev, gussetAnsysStressMPa: e.target.value }))
                  }
                  className="w-full px-2 py-1 rounded bg-[#112240] border border-[#233554] font-mono text-xs text-[#F0F9FF] focus:outline-none focus:border-[#00B4D8]"
                />
              </div>
              <div>
                <label className="block text-[10px] text-[#BAE6FD]/70 mb-1">
                  Ansys Gusset Defl (mm)
                </label>
                <input
                  type="number"
                  step="0.001"
                  placeholder="mm"
                  value={evidence.gussetAnsysDeflectionMm}
                  onChange={(e) =>
                    setEvidence((prev) => ({ ...prev, gussetAnsysDeflectionMm: e.target.value }))
                  }
                  className="w-full px-2 py-1 rounded bg-[#112240] border border-[#233554] font-mono text-xs text-[#F0F9FF] focus:outline-none focus:border-[#00B4D8]"
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Row: Contribution Record, Individual Reflections, AI Use Log */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Contribution Record */}
        <div className="p-4 rounded-lg bg-[#06101F] border border-[#1B3358] space-y-3">
          <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#00B4D8]">
            <Users className="w-3.5 h-3.5" />
            Contribution Record
          </h3>
          {(
            [
              { key: 's1', name: 'S1 Iftekhar Alam Ifti' },
              { key: 's2', name: 'S2 Izzat Mustaqim Bin Mohd Radhi' },
              { key: 's3', name: 'S3 Jeevathashan A/L Muralli' },
            ] as const
          ).map((member) => (
            <div key={member.key}>
              <label className="block text-[11px] font-medium text-[#BAE6FD] mb-1">
                {member.name}
              </label>
              <input
                type="text"
                value={evidence.contributions[member.key]}
                onChange={(e) =>
                  setEvidence((prev) => ({
                    ...prev,
                    contributions: { ...prev.contributions, [member.key]: e.target.value },
                  }))
                }
                className="w-full px-2.5 py-1.5 rounded bg-[#112240] border border-[#233554] text-xs text-[#F0F9FF] focus:outline-none focus:border-[#00B4D8]"
              />
            </div>
          ))}
        </div>

        {/* Individual Reflections */}
        <div className="p-4 rounded-lg bg-[#06101F] border border-[#1B3358] space-y-3">
          <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#00B4D8]">
            <FileText className="w-3.5 h-3.5" />
            Individual Reflections
          </h3>
          {(
            [
              { key: 's1', name: 'S1 Iftekhar Alam Ifti' },
              { key: 's2', name: 'S2 Izzat Mustaqim Bin Mohd Radhi' },
              { key: 's3', name: 'S3 Jeevathashan A/L Muralli' },
            ] as const
          ).map((member) => (
            <div key={member.key}>
              <label className="block text-[11px] font-medium text-[#BAE6FD] mb-1">
                {member.name}
              </label>
              <textarea
                rows={2}
                placeholder="Key engineering takeaway & verification reflection..."
                value={evidence.reflections[member.key]}
                onChange={(e) =>
                  setEvidence((prev) => ({
                    ...prev,
                    reflections: { ...prev.reflections, [member.key]: e.target.value },
                  }))
                }
                className="w-full px-2.5 py-1.5 rounded bg-[#112240] border border-[#233554] text-xs text-[#F0F9FF] focus:outline-none focus:border-[#00B4D8] resize-none"
              />
            </div>
          ))}
        </div>

        {/* AI Use Log */}
        <div className="p-4 rounded-lg bg-[#06101F] border border-[#1B3358] flex flex-col">
          <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#00B4D8] mb-2">
            <FileText className="w-3.5 h-3.5" />
            AI Use Log
          </h3>
          <p className="text-[11px] text-[#BAE6FD]/70 mb-2">
            Document prompts, tools, and verification steps taken for academic integrity.
          </p>
          <textarea
            rows={8}
            placeholder="e.g., Used AI to scaffold React/Three.js dashboard; verified all beam bending equations manually against DME49A lecture notes and Ansys Workbench results..."
            value={evidence.aiUseLog}
            onChange={(e) => setEvidence((prev) => ({ ...prev, aiUseLog: e.target.value }))}
            className="flex-1 w-full px-2.5 py-2 rounded bg-[#112240] border border-[#233554] text-xs text-[#F0F9FF] focus:outline-none focus:border-[#00B4D8] resize-none"
          />
        </div>
      </div>
    </section>
  );
};
