import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  BellOff,
  CheckCircle2,
  Droplets,
  Gauge,
  Thermometer,
  Volume2,
  Wind,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AnalyticalResult } from '../types';
import {
  playWarningBell,
  speakWarningInstruction,
  stopWarningVoice,
} from '../utils/warningAudio';

interface TelemetryPanelProps {
  result: AnalyticalResult;
}

interface TempPoint {
  time: string;
  temp: number;
}

const NOMINAL_TEMP_C = 12.0;
const CRITICAL_TEMP_C = 38.5;

export const TelemetryPanel: React.FC<TelemetryPanelProps> = ({ result }) => {
  const isFailed = result.isFailed;
  const [chilledTemp, setChilledTemp] = useState<number>(NOMINAL_TEMP_C);
  const [audioEnabled, setAudioEnabled] = useState<boolean>(true);
  const [alarmActive, setAlarmActive] = useState<boolean>(false);
  const prevFailedRef = useRef<boolean>(false);
  const lastAlarmTimeRef = useRef<number>(0);

  const [history, setHistory] = useState<TempPoint[]>(() =>
    Array.from({ length: 12 }, (_, idx) => ({
      time: `-${(11 - idx) * 2}s`,
      temp: NOMINAL_TEMP_C,
    }))
  );

  // Trigger Warning Bell + AI Voice with corrective instruction on danger state
  useEffect(() => {
    const triggerAlarm = () => {
      playWarningBell();
      setAlarmActive(true);

      const deflectionExceeded = result.tipDeflectionMm > 1.0;
      const fosLow = result.factorOfSafety < 2.0;

      let instruction =
        'Warning! Critical structural danger detected on the LT cooling pump support bracket. ';
      if (deflectionExceeded && fosLow) {
        instruction +=
          'Tip deflection exceeds 1.0 millimeter and factor of safety is below 2.0. Pump coupling misalignment and structural yield imminent. Reduce downward load, increase plate thickness, or enable the triangular gusset support immediately.';
      } else if (deflectionExceeded) {
        instruction +=
          'Tip deflection has exceeded the 1.0 millimeter alignment limit, risking LT cooling pump coupling failure and control room overheating. Reduce downward load, increase plate thickness, or enable the triangular gusset support immediately.';
      } else {
        instruction +=
          'Factor of safety has dropped below 2.0, risking structural yield. Reduce downward load, increase plate thickness, or enable the triangular gusset support immediately.';
      }

      speakWarningInstruction(instruction);
      lastAlarmTimeRef.current = Date.now();
    };

    if (isFailed && audioEnabled) {
      const now = Date.now();
      const transitionedToFail = !prevFailedRef.current;
      const cooldownElapsed = now - lastAlarmTimeRef.current > 9000;

      if (transitionedToFail || cooldownElapsed) {
        // Slight debounce so rapid slider dragging speaks once user settles or transitions
        const timer = setTimeout(() => {
          triggerAlarm();
        }, 250);
        prevFailedRef.current = isFailed;
        return () => clearTimeout(timer);
      }
    } else if (!isFailed) {
      setAlarmActive(false);
      stopWarningVoice();
    }

    prevFailedRef.current = isFailed;
    return undefined;
  }, [isFailed, audioEnabled, result.tipDeflectionMm, result.factorOfSafety]);

  // Simulate rapid temperature rise on failure and recovery when nominal
  useEffect(() => {
    const interval = setInterval(() => {
      setChilledTemp((prev) => {
        const target = isFailed
          ? CRITICAL_TEMP_C + Math.min(8, (result.tipDeflectionMm - 1) * 1.5)
          : NOMINAL_TEMP_C;
        const rate = isFailed ? 0.28 : 0.22;
        const next = prev + (target - prev) * rate;
        const rounded = Math.round(next * 10) / 10;

        setHistory((hist) => [
          ...hist.slice(1),
          {
            time: 'Now',
            temp: rounded,
          },
        ]);

        return rounded;
      });
    }, 600);

    return () => clearInterval(interval);
  }, [isFailed, result.tipDeflectionMm]);

  const tempPercent = Math.min(100, Math.max(0, ((chilledTemp - 5) / 45) * 100));
  const loopPressureBar = isFailed ? 0.4 : 4.2;
  const flowRateM3h = isFailed ? 14 : 185;

  return (
    <aside
      className={`flex flex-col gap-4 p-4 rounded-xl border transition-colors duration-300 ${
        isFailed
          ? 'bg-[#190A14]/90 border-[#EF233C]/70 shadow-[0_0_25px_rgba(239,35,60,0.2)]'
          : 'bg-[#112240]/90 border-[#1B3358]'
      }`}
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[#1B3358] pb-3 gap-2">
        <div className="flex items-center gap-2">
          <Thermometer
            className={`w-4 h-4 ${isFailed ? 'text-[#EF233C] animate-pulse' : 'text-[#00B4D8]'}`}
          />
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[#F0F9FF]">
            HVAC System Telemetry
          </h2>
        </div>
        <button
          type="button"
          onClick={() => {
            const next = !audioEnabled;
            setAudioEnabled(next);
            if (!next) {
              stopWarningVoice();
              setAlarmActive(false);
            }
          }}
          title={audioEnabled ? 'Mute Warning Bell & AI Voice' : 'Enable Warning Bell & AI Voice'}
          className={`flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded border transition-colors ${
            audioEnabled
              ? alarmActive && isFailed
                ? 'bg-[#EF233C]/25 border-[#EF233C] text-[#EF233C] animate-pulse'
                : 'bg-[#06101F] border-[#00B4D8]/60 text-[#00B4D8]'
              : 'bg-[#06101F] border-[#233554] text-[#BAE6FD]/50'
          }`}
        >
          {audioEnabled ? (
            <>
              <Bell className="w-3 h-3" />
              {alarmActive && isFailed ? 'ALARM ON' : 'VOICE ARMED'}
            </>
          ) : (
            <>
              <BellOff className="w-3 h-3" />
              MUTED
            </>
          )}
        </button>
      </div>

      {/* HVAC Status Indicator */}
      <div
        className={`p-3 rounded-lg border flex items-center justify-between ${
          isFailed
            ? 'bg-[#EF233C]/20 border-[#EF233C] animate-pulse'
            : 'bg-emerald-500/10 border-emerald-500/40'
        }`}
      >
        <div className="flex items-center gap-2.5">
          {isFailed ? (
            <AlertTriangle className="w-5 h-5 text-[#EF233C] shrink-0" />
          ) : (
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          )}
          <div>
            <div className="text-[10px] uppercase tracking-wider text-[#BAE6FD]/75">
              HVAC &amp; Accommodation Cooling
            </div>
            <div
              className={`text-sm font-bold tracking-wide ${
                isFailed ? 'text-[#EF233C]' : 'text-emerald-400'
              }`}
            >
              {isFailed ? 'FAILED — CRITICAL ALARM' : 'NOMINAL'}
            </div>
          </div>
        </div>
        <span
          className={`w-3 h-3 rounded-full ${
            isFailed
              ? 'bg-[#EF233C] shadow-[0_0_12px_#EF233C]'
              : 'bg-emerald-400 shadow-[0_0_10px_#34D399]'
          }`}
        />
      </div>

      {/* Chilled Water Supply Temp Gauge */}
      <div className="p-3.5 rounded-lg bg-[#06101F] border border-[#1B3358]">
        <div className="flex items-baseline justify-between mb-2">
          <span className="text-[11px] uppercase tracking-wider text-[#BAE6FD]/80 flex items-center gap-1.5">
            <Droplets className="w-3.5 h-3.5 text-[#00B4D8]" />
            Chilled Water Supply
          </span>
          <span className="text-[10px] font-mono text-[#BAE6FD]/60">Target: 12.0 °C</span>
        </div>

        <div className="flex items-end justify-between mb-2">
          <div
            className={`text-3xl font-mono font-bold ${
              chilledTemp > 20 ? 'text-[#EF233C]' : 'text-[#00B4D8]'
            }`}
          >
            {chilledTemp.toFixed(1)}
            <span className="text-base ml-1 font-normal text-[#BAE6FD]/70">°C</span>
          </div>
          <span
            className={`text-[11px] font-mono px-2 py-0.5 rounded ${
              chilledTemp > 35
                ? 'bg-[#EF233C]/20 text-[#EF233C] border border-[#EF233C]/50'
                : chilledTemp > 15
                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                : 'bg-[#00B4D8]/15 text-[#00B4D8] border border-[#00B4D8]/40'
            }`}
          >
            {chilledTemp > 35 ? '>35°C OVERHEAT' : chilledTemp > 15 ? 'RISING' : 'STABLE'}
          </span>
        </div>

        {/* Linear Gauge Bar */}
        <div className="w-full h-2.5 rounded-full bg-[#112240] overflow-hidden border border-[#233554]">
          <div
            className={`h-full transition-all duration-300 ${
              chilledTemp > 25
                ? 'bg-gradient-to-r from-amber-400 to-[#EF233C]'
                : 'bg-gradient-to-r from-[#0096C7] to-[#48CAE4]'
            }`}
            style={{ width: `${tempPercent}%` }}
          />
        </div>
        <div className="flex justify-between text-[10px] font-mono text-[#BAE6FD]/50 mt-1">
          <span>5°C</span>
          <span>12°C</span>
          <span>35°C+</span>
          <span>50°C</span>
        </div>
      </div>

      {/* Live Recharts Temperature Trend */}
      <div className="p-3 rounded-lg bg-[#06101F] border border-[#1B3358]">
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-[11px] uppercase tracking-wider text-[#BAE6FD]/80">
            Supply Temp Trend (°C)
          </span>
          <span className="text-[10px] font-mono text-[#BAE6FD]/60">Live Loop</span>
        </div>
        <div className="h-28 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={history} margin={{ top: 5, right: 5, left: -24, bottom: 0 }}>
              <defs>
                <linearGradient id="tempGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop
                    offset="5%"
                    stopColor={isFailed ? '#EF233C' : '#00B4D8'}
                    stopOpacity={0.5}
                  />
                  <stop
                    offset="95%"
                    stopColor={isFailed ? '#EF233C' : '#00B4D8'}
                    stopOpacity={0.02}
                  />
                </linearGradient>
              </defs>
              <XAxis dataKey="time" hide />
              <YAxis domain={[5, 50]} tick={{ fontSize: 10, fill: '#BAE6FD' }} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0A192F',
                  border: '1px solid #1B3358',
                  borderRadius: '6px',
                  fontSize: '11px',
                }}
              />
              <ReferenceLine y={35} stroke="#EF233C" strokeDasharray="3 3" />
              <Area
                type="monotone"
                dataKey="temp"
                stroke={isFailed ? '#EF233C' : '#00B4D8'}
                strokeWidth={2}
                fill="url(#tempGrad)"
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Pump & Loop Sub-metrics */}
      <div className="grid grid-cols-2 gap-2">
        <div className="p-2.5 rounded-lg bg-[#06101F] border border-[#1B3358]">
          <div className="flex items-center gap-1 text-[10px] uppercase text-[#BAE6FD]/70">
            <Gauge className="w-3 h-3 text-[#00B4D8]" />
            Loop Pressure
          </div>
          <div
            className={`text-sm font-mono font-bold mt-0.5 ${
              isFailed ? 'text-[#EF233C]' : 'text-[#F0F9FF]'
            }`}
          >
            {loopPressureBar.toFixed(1)} bar
          </div>
        </div>
        <div className="p-2.5 rounded-lg bg-[#06101F] border border-[#1B3358]">
          <div className="flex items-center gap-1 text-[10px] uppercase text-[#BAE6FD]/70">
            <Wind className="w-3 h-3 text-[#00B4D8]" />
            Coolant Flow
          </div>
          <div
            className={`text-sm font-mono font-bold mt-0.5 ${
              isFailed ? 'text-[#EF233C]' : 'text-[#F0F9FF]'
            }`}
          >
            {flowRateM3h} m³/h
          </div>
        </div>
      </div>

      {/* Consequence Engine Status Message */}
      <div
        className={`p-3 rounded-lg border text-xs leading-relaxed ${
          isFailed
            ? 'bg-[#EF233C]/15 border-[#EF233C]/60 text-red-100'
            : 'bg-[#06101F] border-[#1B3358] text-[#BAE6FD]'
        }`}
      >
        <div className="font-semibold uppercase text-[10px] tracking-wider mb-1 opacity-80">
          Consequence Engine Diagnostic
        </div>
        {isFailed ? (
          <p>
            CRITICAL FAILURE: Bracket deflection misaligned the LT pump coupling. Cooling loop
            pressure lost. Accommodation HVAC failing. Engine control room overheating.
          </p>
        ) : (
          <p>System nominal. Accommodation cooling and electronics cooling stable.</p>
        )}
        {isFailed && result.failureReasons.length > 0 && (
          <ul className="mt-2 pt-2 border-t border-[#EF233C]/30 space-y-0.5 text-[11px] font-mono text-red-200">
            {result.failureReasons.map((reason) => (
              <li key={reason}>• {reason}</li>
            ))}
          </ul>
        )}
        {isFailed && (
          <div className="mt-2 pt-2 border-t border-[#EF233C]/30 flex items-center justify-between gap-2 text-[10px] font-mono text-amber-200">
            <span className="flex items-center gap-1">
              <Volume2 className="w-3 h-3 text-[#EF233C]" />
              {audioEnabled
                ? 'AI Voice: Reduce load, thicken plate, or enable gusset.'
                : 'Audio muted — unmute to hear bell & AI voice.'}
            </span>
          </div>
        )}
      </div>
    </aside>
  );
};
