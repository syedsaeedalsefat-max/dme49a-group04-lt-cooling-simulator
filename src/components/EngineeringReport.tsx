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
import { calculateBracketMechanics } from '../analytical';
import { AnalyticalResult, ReportingState, SimulationParams } from '../types';

const STORAGE_KEY = 'dme49a_g04_reporting';

const DEFAULT_REPORTING: ReportingState = {
  contributions: {
    s1: '',
    s2: '',
    s3: '',
  },
  reflections: {
    s1: '',
    s2: '',
    s3: '',
  },
  aiUseLog: '',
};

interface EngineeringReportProps {
  params: SimulationParams;
  result: AnalyticalResult;
}

export const EngineeringReport: React.FC<EngineeringReportProps> = ({ params, result }) => {
  const [reporting, setReporting] = useState<ReportingState>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        return { ...DEFAULT_REPORTING, ...JSON.parse(saved) };
      }
    } catch {
      // Ignore storage parse errors
    }
    return DEFAULT_REPORTING;
  });

  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(reporting));
      setSavedNotice(true);
      const timer = setTimeout(() => setSavedNotice(false), 1200);
      return () => clearTimeout(timer);
    } catch {
      return undefined;
    }
  }, [reporting]);

  const original10 = calculateBracketMechanics({ loadN: params.loadN, horizontalThicknessMm: 10 });
  const modified12 = calculateBracketMechanics({ loadN: params.loadN, horizontalThicknessMm: 12 });

  const handleReset = () => {
    setReporting(DEFAULT_REPORTING);
    localStorage.removeItem(STORAGE_KEY);
  };

  const buildReportHtml = () => {
    return `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>DME49A Group 04 — Analytical Calculation Report</title>
<style>
  body { font-family: Arial, sans-serif; color: #0f172a; margin: 32px; line-height: 1.45; }
  h1 { font-size: 20px; margin-bottom: 4px; color: #0a192f; }
  h2 { font-size: 14px; margin-top: 22px; border-bottom: 2px solid #00b4d8; padding-bottom: 4px; text-transform: uppercase; letter-spacing: 0.04em; }
  .meta { font-size: 12px; color: #475569; margin-bottom: 16px; }
  .note { font-size: 12px; background: #e0f2fe; border: 1px solid #0284c7; padding: 8px 10px; border-radius: 6px; margin-bottom: 16px; }
  table { width: 100%; border-collapse: collapse; margin-top: 8px; font-size: 12px; }
  th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; }
  th { background: #f1f5f9; }
  .box { border: 1px solid #cbd5e1; padding: 10px; border-radius: 6px; background: #f8fafc; font-size: 12px; }
  .status-pass { color: #047857; font-weight: bold; }
  .status-fail { color: #dc2626; font-weight: bold; }
  @media print { body { margin: 16px; } }
</style>
</head>
<body>
  <h1>DME49A Group 04 — Analytical Calculation Report</h1>
  <div class="meta">
    <strong>Title:</strong> Structural Integrity Review of a Low-Temperature (LT) Central Cooling-Water Pump Support Bracket<br/>
    <strong>Course:</strong> DME49A — Diploma in Marine Engineering | <strong>Equipment:</strong> LT Central Cooling-Water Pump<br/>
    <strong>Team:</strong> S1 Iftekhar Alam Ifti, S2 Izzat Mustaqim Bin Mohd Radhi, S3 Jeevathashan A/L Muralli<br/>
    <strong>Generated:</strong> ${new Date().toLocaleString()}
  </div>

  <div class="note"><strong>Note:</strong> Beam theory only. Not Ansys or FEA results.</div>

  <h2>1. Active Configuration (${params.horizontalThicknessMm} mm Horizontal Plate)</h2>
  <div class="box">
    Material: Steel (E = 200 GPa, Poisson = 0.30, Yield = 250 MPa, Density = 7850 kg/m³)<br/>
    Load: ${params.loadN} N downward, uniform from x = 150 mm to 200 mm (w = ${result.distributedLoadNPerMm.toFixed(0)} N/mm)<br/>
    Reaction Force (Fixed Rear Face): ${result.reactionForceN} N<br/>
    Tip Deflection v(200): ${result.tipDeflectionMm.toFixed(2)} mm | Bending Stress: ${result.bendingStressMPa.toFixed(1)} MPa | FoS: ${result.factorOfSafety.toFixed(2)}<br/>
    Status: <span class="${result.isFailed ? 'status-fail' : 'status-pass'}">${result.isFailed ? 'FAILS 1.0 mm' : 'PASSES'}</span>
  </div>

  <h2>2. Original (10 mm) vs Modified (12 mm) Comparison</h2>
  <table>
    <thead>
      <tr>
        <th>Configuration</th>
        <th>Deflection v(200)</th>
        <th>Bending Stress</th>
        <th>Factor of Safety</th>
        <th>Reaction Force</th>
        <th>Status</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td>Original (10 mm)</td>
        <td>${original10.tipDeflectionMm.toFixed(2)} mm</td>
        <td>${original10.bendingStressMPa.toFixed(1)} MPa</td>
        <td>${original10.factorOfSafety.toFixed(2)}</td>
        <td>${original10.reactionForceN} N</td>
        <td class="${original10.isFailed ? 'status-fail' : 'status-pass'}">${original10.isFailed ? 'FAILS 1.0 mm' : 'PASSES'}</td>
      </tr>
      <tr>
        <td>Modified (12 mm)</td>
        <td>${modified12.tipDeflectionMm.toFixed(2)} mm</td>
        <td>${modified12.bendingStressMPa.toFixed(1)} MPa</td>
        <td>${modified12.factorOfSafety.toFixed(2)}</td>
        <td>${modified12.reactionForceN} N</td>
        <td class="${modified12.isFailed ? 'status-fail' : 'status-pass'}">${modified12.isFailed ? 'FAILS 1.0 mm' : 'PASSES'}</td>
      </tr>
    </tbody>
  </table>

  <h2>3. Team Contribution Record</h2>
  <table>
    <thead><tr><th>Member</th><th>Contribution</th></tr></thead>
    <tbody>
      <tr><td>S1 Iftekhar Alam Ifti</td><td>${reporting.contributions.s1 || '—'}</td></tr>
      <tr><td>S2 Izzat Mustaqim Bin Mohd Radhi</td><td>${reporting.contributions.s2 || '—'}</td></tr>
      <tr><td>S3 Jeevathashan A/L Muralli</td><td>${reporting.contributions.s3 || '—'}</td></tr>
    </tbody>
  </table>

  <h2>4. Individual Reflections</h2>
  <div class="box" style="margin-bottom:8px;"><strong>S1 Iftekhar Alam Ifti:</strong> ${reporting.reflections.s1 || '—'}</div>
  <div class="box" style="margin-bottom:8px;"><strong>S2 Izzat Mustaqim Bin Mohd Radhi:</strong> ${reporting.reflections.s2 || '—'}</div>
  <div class="box"><strong>S3 Jeevathashan A/L Muralli:</strong> ${reporting.reflections.s3 || '—'}</div>

  <h2>5. AI Use Log</h2>
  <div class="box">${reporting.aiUseLog || '—'}</div>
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
    a.download = 'DME49A_Group04_Analytical_Calculation_Report.html';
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
              Analytical Comparison &amp; Engineering Reporting
            </h2>
            <p className="text-xs text-[#BAE6FD]/70">
              Beam theory only. Entries auto-save locally to browser storage.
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
            Clear Fields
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

      {/* Original (10 mm) vs Modified (12 mm) Analytical Comparison Table */}
      <div className="p-4 rounded-lg bg-[#06101F] border border-[#1B3358]">
        <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#00B4D8] mb-3">
          <GitCompare className="w-3.5 h-3.5" />
          Original (10 mm) vs Modified (12 mm Horizontal Plate) — Beam Theory Summary
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="border-b border-[#1B3358] text-[#BAE6FD]/70">
                <th className="py-2 pr-3 font-medium">Design Case</th>
                <th className="py-2 px-3 font-medium">Deflection v(200)</th>
                <th className="py-2 px-3 font-medium">Bending Stress</th>
                <th className="py-2 px-3 font-medium">Factor of Safety</th>
                <th className="py-2 px-3 font-medium">Reaction Force</th>
                <th className="py-2 pl-3 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1B3358]/60 font-mono">
              <tr>
                <td className="py-2.5 pr-3 font-sans font-medium text-[#F0F9FF]">
                  Original (10 mm)
                </td>
                <td className="py-2.5 px-3 text-[#EF233C]">
                  {original10.tipDeflectionMm.toFixed(2)} mm
                </td>
                <td className="py-2.5 px-3 text-[#F0F9FF]">
                  {original10.bendingStressMPa.toFixed(1)} MPa
                </td>
                <td className="py-2.5 px-3 text-[#F0F9FF]">
                  {original10.factorOfSafety.toFixed(2)}
                </td>
                <td className="py-2.5 px-3 text-[#F0F9FF]">
                  {original10.reactionForceN.toLocaleString()} N
                </td>
                <td className="py-2.5 pl-3 text-[#EF233C] font-semibold">
                  {original10.deflectionFails ? 'FAILS 1.0 mm' : 'PASSES'}
                </td>
              </tr>
              <tr>
                <td className="py-2.5 pr-3 font-sans font-medium text-[#F0F9FF]">
                  Modified (12 mm)
                </td>
                <td className="py-2.5 px-3 text-emerald-400">
                  {modified12.tipDeflectionMm.toFixed(2)} mm
                </td>
                <td className="py-2.5 px-3 text-[#F0F9FF]">
                  {modified12.bendingStressMPa.toFixed(1)} MPa
                </td>
                <td className="py-2.5 px-3 text-emerald-400">
                  {modified12.factorOfSafety.toFixed(2)}
                </td>
                <td className="py-2.5 px-3 text-[#F0F9FF]">
                  {modified12.reactionForceN.toLocaleString()} N
                </td>
                <td className="py-2.5 pl-3 text-emerald-400 font-semibold">
                  {modified12.isFailed ? 'FAILS' : 'PASSES'}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Contribution Record, Individual Reflections, AI Use Log (empty by default, no Ansys wording) */}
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
                placeholder="Enter contribution..."
                value={reporting.contributions[member.key]}
                onChange={(e) =>
                  setReporting((prev) => ({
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
                placeholder="Enter individual reflection..."
                value={reporting.reflections[member.key]}
                onChange={(e) =>
                  setReporting((prev) => ({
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
            Record AI tools, prompts, and verification steps.
          </p>
          <textarea
            rows={8}
            placeholder="Enter AI use log..."
            value={reporting.aiUseLog}
            onChange={(e) => setReporting((prev) => ({ ...prev, aiUseLog: e.target.value }))}
            className="flex-1 w-full px-2.5 py-2 rounded bg-[#112240] border border-[#233554] text-xs text-[#F0F9FF] focus:outline-none focus:border-[#00B4D8] resize-none"
          />
        </div>
      </div>
    </section>
  );
};
