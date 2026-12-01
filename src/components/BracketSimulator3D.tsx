import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { Grid, Html, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { Box, Eye, Maximize2, RotateCcw, Tag } from 'lucide-react';
import {
  BRACKET_HEIGHT_MM,
  BRACKET_LENGTH_MM,
  BRACKET_WIDTH_MM,
  LOAD_PATCH_LENGTH_MM,
  MATERIALS,
} from '../analytical';
import { AnalyticalResult, CameraPreset, MaterialId } from '../types';

// 1 Three.js unit = 100 mm
const MM_TO_UNIT = 0.01;

interface BracketSimulator3DProps {
  materialId: MaterialId;
  thicknessMm: number;
  loadN: number;
  hasGusset: boolean;
  result: AnalyticalResult;
}

const CAMERA_PRESETS: Record<
  CameraPreset,
  { pos: [number, number, number]; target: [number, number, number]; label: string }
> = {
  iso: { pos: [2.8, 2.2, 2.8], target: [0.9, 0.55, 0], label: 'Iso' },
  front: { pos: [1.0, 0.75, 3.4], target: [1.0, 0.65, 0], label: 'Front' },
  side: { pos: [3.6, 0.75, 0], target: [0.8, 0.65, 0], label: 'Side' },
  top: { pos: [1.0, 3.6, 0.01], target: [1.0, 0.3, 0], label: 'Top' },
};

/**
 * Cantilever deflection shape function normalized at x_norm in [0, 1]:
 * v(u) = 0.5 * u^2 * (3 - u) so v(0)=0, v'(0)=0, v(1)=1.
 */
function beamShape(u: number): number {
  const clamped = Math.max(0, Math.min(1, u));
  return 0.5 * clamped * clamped * (3 - clamped);
}

function beamSlope(u: number): number {
  const clamped = Math.max(0, Math.min(1, u));
  return 1.5 * clamped * (2 - clamped);
}

interface CameraControllerProps {
  preset: CameraPreset;
  presetTrigger: number;
}

const CameraController: React.FC<CameraControllerProps> = ({ preset, presetTrigger }) => {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const { camera } = useThree();

  useEffect(() => {
    const cfg = CAMERA_PRESETS[preset];
    camera.position.set(...cfg.pos);
    if (controlsRef.current) {
      controlsRef.current.target.set(...cfg.target);
      controlsRef.current.update();
    }
  }, [preset, presetTrigger, camera]);

  return (
    <OrbitControls
      ref={controlsRef}
      enableDamping
      dampingFactor={0.08}
      minDistance={1.4}
      maxDistance={7.5}
    />
  );
};

interface BracketAssemblyProps {
  materialId: MaterialId;
  thicknessMm: number;
  loadN: number;
  hasGusset: boolean;
  result: AnalyticalResult;
  visualScale: number;
  showLabels: boolean;
}

const BracketAssembly: React.FC<BracketAssemblyProps> = ({
  materialId,
  thicknessMm,
  loadN,
  hasGusset,
  result,
  visualScale,
  showLabels,
}) => {
  const mat = MATERIALS[materialId];

  const L = BRACKET_LENGTH_MM * MM_TO_UNIT; // 2.0
  const H = BRACKET_HEIGHT_MM * MM_TO_UNIT; // 1.5
  const B = BRACKET_WIDTH_MM * MM_TO_UNIT; // 1.2
  const t = thicknessMm * MM_TO_UNIT; // 0.05 - 0.20
  const patchLen = LOAD_PATCH_LENGTH_MM * MM_TO_UNIT; // 0.5

  // Visual deflection in Three.js units (capped to avoid absurd clipping)
  const rawDeflectionUnits = result.tipDeflectionMm * MM_TO_UNIT * visualScale;
  const tipDrop = Math.min(0.65, rawDeflectionUnits);

  // Build one solid L-bracket BufferGeometry with segmented horizontal leg for smooth bending
  const bracketGeometry = useMemo(() => {
    const segsX = 24;
    const halfB = B / 2;
    const positions: number[] = [];
    const indices: number[] = [];

    // Helper to add a quad (two triangles)
    const addQuad = (
      a: [number, number, number],
      b: [number, number, number],
      c: [number, number, number],
      d: [number, number, number]
    ) => {
      const base = positions.length / 3;
      positions.push(...a, ...b, ...c, ...d);
      indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    };

    // 1. Vertical leg (x in [0, t], y in [0, H], z in [-halfB, halfB])
    // Rear face (x = 0)
    addQuad([0, 0, -halfB], [0, H, -halfB], [0, H, halfB], [0, 0, halfB]);
    // Front face of vertical leg above horizontal plate (x = t, y in [t, H])
    addQuad([t, t, halfB], [t, H, halfB], [t, H, -halfB], [t, t, -halfB]);
    // Top cap of vertical leg (y = H)
    addQuad([0, H, halfB], [0, H, -halfB], [t, H, -halfB], [t, H, halfB]);
    // Left side (z = -halfB) of vertical leg above y=t
    addQuad([0, t, -halfB], [0, H, -halfB], [t, H, -halfB], [t, t, -halfB]);
    // Right side (z = halfB) of vertical leg above y=t
    addQuad([t, t, halfB], [t, H, halfB], [0, H, halfB], [0, t, halfB]);
    // Left & right side of corner block (x in [0, t], y in [0, t])
    addQuad([0, 0, -halfB], [0, t, -halfB], [t, t, -halfB], [t, 0, -halfB]);
    addQuad([t, 0, halfB], [t, t, halfB], [0, t, halfB], [0, 0, halfB]);
    // Bottom of corner block (y = 0, x in [0, t])
    addQuad([0, 0, halfB], [t, 0, halfB], [t, 0, -halfB], [0, 0, -halfB]);

    // 2. Segmented Horizontal Leg (x from t to L, y from 0 to t, deformed downward)
    const span = L - t;
    const effectiveStart = hasGusset ? Math.min(t + 0.55, L - 0.3) : t;
    const bendSpan = Math.max(0.2, L - effectiveStart);

    const getDrop = (x: number) => {
      if (x <= effectiveStart) return 0;
      const u = (x - effectiveStart) / bendSpan;
      return tipDrop * beamShape(u);
    };

    for (let i = 0; i < segsX; i++) {
      const x0 = t + (span * i) / segsX;
      const x1 = t + (span * (i + 1)) / segsX;
      const d0 = getDrop(x0);
      const d1 = getDrop(x1);

      // Top face (y = t - drop)
      addQuad(
        [x0, t - d0, halfB],
        [x1, t - d1, halfB],
        [x1, t - d1, -halfB],
        [x0, t - d0, -halfB]
      );
      // Bottom face (y = 0 - drop)
      addQuad(
        [x0, -d0, -halfB],
        [x1, -d1, -halfB],
        [x1, -d1, halfB],
        [x0, -d0, halfB]
      );
      // Front side (z = halfB)
      addQuad(
        [x0, -d0, halfB],
        [x1, -d1, halfB],
        [x1, t - d1, halfB],
        [x0, t - d0, halfB]
      );
      // Back side (z = -halfB)
      addQuad(
        [x1, -d1, -halfB],
        [x0, -d0, -halfB],
        [x0, t - d0, -halfB],
        [x1, t - d1, -halfB]
      );
    }

    // Tip end cap (x = L)
    const dTip = getDrop(L);
    addQuad(
      [L, -dTip, halfB],
      [L, -dTip, -halfB],
      [L, t - dTip, -halfB],
      [L, t - dTip, halfB]
    );

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geom.setIndex(indices);
    geom.computeVertexNormals();
    return geom;
  }, [L, H, B, t, tipDrop, hasGusset]);

  // Load Patch Geometry (last 50 x 120 mm on top surface, following beam curve)
  const loadPatchGeometry = useMemo(() => {
    const segs = 8;
    const xStart = L - patchLen;
    const halfB = B / 2 - 0.004;
    const effectiveStart = hasGusset ? Math.min(t + 0.55, L - 0.3) : t;
    const bendSpan = Math.max(0.2, L - effectiveStart);
    const getDrop = (x: number) => {
      if (x <= effectiveStart) return 0;
      const u = (x - effectiveStart) / bendSpan;
      return tipDrop * beamShape(u);
    };

    const positions: number[] = [];
    const indices: number[] = [];
    const lift = 0.008;

    for (let i = 0; i < segs; i++) {
      const x0 = xStart + (patchLen * i) / segs;
      const x1 = xStart + (patchLen * (i + 1)) / segs;
      const y0 = t - getDrop(x0) + lift;
      const y1 = t - getDrop(x1) + lift;
      const base = positions.length / 3;
      positions.push(
        x0, y0, halfB,
        x1, y1, halfB,
        x1, y1, -halfB,
        x0, y0, -halfB
      );
      indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geom.setIndex(indices);
    geom.computeVertexNormals();
    return geom;
  }, [L, B, t, patchLen, tipDrop, hasGusset]);

  // Gusset Geometry (60x60mm triangular rib centered at z = 0)
  const gussetGeometry = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(0.6, 0);
    shape.lineTo(0, 0.6);
    shape.closePath();

    const extrudeSettings = {
      depth: t,
      bevelEnabled: false,
    };
    const geom = new THREE.ExtrudeGeometry(shape, extrudeSettings);
    geom.translate(t, t, -t / 2);
    return geom;
  }, [t]);

  // Pump & Motor assembly position and tilt on the horizontal plate
  const pumpX = L - patchLen * 0.85; // ~157.5 mm from wall
  const effectiveStart = hasGusset ? Math.min(t + 0.55, L - 0.3) : t;
  const bendSpan = Math.max(0.2, L - effectiveStart);
  const uPump = Math.max(0, Math.min(1, (pumpX - effectiveStart) / bendSpan));
  const pumpDrop = pumpX > effectiveStart ? tipDrop * beamShape(uPump) : 0;
  const pumpSlopeAngle =
    pumpX > effectiveStart ? -Math.atan((tipDrop / bendSpan) * beamSlope(uPump)) : 0;

  // Color of bracket shifts slightly toward stress tint on failure
  const bracketColor = result.isFailed ? '#94A3B8' : mat.colorHex;

  return (
    <group position={[-0.7, 0, 0]}>
      {/* Bulkhead Mounting Wall (subtle reference behind fixed face) */}
      <mesh position={[-0.06, H / 2, 0]} receiveShadow>
        <boxGeometry args={[0.1, H + 0.4, B + 0.5]} />
        <meshStandardMaterial color="#0F172A" metalness={0.5} roughness={0.8} />
      </mesh>

      {/* FIXED FACE Highlight: Entire rear face in dark steel grey */}
      <mesh position={[-0.004, H / 2, 0]}>
        <boxGeometry args={[0.012, H, B]} />
        <meshStandardMaterial color="#334155" metalness={0.75} roughness={0.35} />
      </mesh>
      {/* Mounting Bolts on Fixed Face */}
      {[-0.38, 0.38].map((zOff) =>
        [0.32, 1.18].map((yOff) => (
          <mesh key={`${zOff}-${yOff}`} position={[-0.015, yOff, zOff]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.035, 0.035, 0.04, 6]} />
            <meshStandardMaterial color="#475569" metalness={0.85} roughness={0.3} />
          </mesh>
        ))
      )}

      {/* Solid L-Bracket Body */}
      <mesh geometry={bracketGeometry} castShadow receiveShadow>
        <meshStandardMaterial
          color={bracketColor}
          metalness={0.65}
          roughness={0.32}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Triangular Gusset Support */}
      {hasGusset && (
        <mesh geometry={gussetGeometry} castShadow receiveShadow>
          <meshStandardMaterial color={mat.colorHex} metalness={0.7} roughness={0.28} />
        </mesh>
      )}

      {/* LOAD PATCH: Last 50x120mm highlighted in coolant-blue */}
      <mesh geometry={loadPatchGeometry}>
        <meshStandardMaterial
          color="#00B4D8"
          emissive="#0077B6"
          emissiveIntensity={0.45}
          metalness={0.3}
          roughness={0.4}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* LT Cooling Pump & Motor Silhouette (Frost-Blue Tint) */}
      <group position={[pumpX, t - pumpDrop, 0]} rotation={[0, 0, pumpSlopeAngle]}>
        {/* Pump Baseplate */}
        <mesh position={[0, 0.025, 0]} castShadow>
          <boxGeometry args={[0.68, 0.05, 0.56]} />
          <meshStandardMaterial color="#7DD3FC" metalness={0.55} roughness={0.35} />
        </mesh>

        {/* Electric Motor Housing (Frost-Blue) */}
        <mesh position={[-0.14, 0.22, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.16, 0.16, 0.34, 24]} />
          <meshStandardMaterial
            color="#BAE6FD"
            emissive="#0284C7"
            emissiveIntensity={0.18}
            metalness={0.5}
            roughness={0.3}
          />
        </mesh>
        {/* Motor Cooling Fins */}
        {[-0.24, -0.18, -0.12, -0.06].map((xFin) => (
          <mesh key={xFin} position={[xFin, 0.22, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.172, 0.172, 0.015, 24]} />
            <meshStandardMaterial color="#38BDF8" metalness={0.6} roughness={0.35} />
          </mesh>
        ))}

        {/* Shaft & Coupling Guard */}
        <mesh position={[0.07, 0.22, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.065, 0.065, 0.12, 16]} />
          <meshStandardMaterial
            color={result.isFailed ? '#EF233C' : '#00B4D8'}
            emissive={result.isFailed ? '#EF233C' : '#000000'}
            emissiveIntensity={result.isFailed ? 0.6 : 0}
            metalness={0.6}
            roughness={0.3}
          />
        </mesh>

        {/* Centrifugal Pump Volute */}
        <mesh position={[0.21, 0.22, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.18, 0.18, 0.14, 24]} />
          <meshStandardMaterial
            color="#E0F2FE"
            emissive="#0EA5E9"
            emissiveIntensity={0.22}
            metalness={0.55}
            roughness={0.28}
          />
        </mesh>

        {/* Discharge Nozzle (Top) */}
        <mesh position={[0.21, 0.44, 0]}>
          <cylinderGeometry args={[0.055, 0.055, 0.14, 16]} />
          <meshStandardMaterial color="#7DD3FC" metalness={0.6} roughness={0.3} />
        </mesh>
        <mesh position={[0.21, 0.51, 0]}>
          <cylinderGeometry args={[0.09, 0.09, 0.025, 16]} />
          <meshStandardMaterial color="#38BDF8" metalness={0.7} roughness={0.3} />
        </mesh>

        {/* Suction Nozzle (Front) */}
        <mesh position={[0.31, 0.22, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.06, 0.06, 0.1, 16]} />
          <meshStandardMaterial color="#7DD3FC" metalness={0.6} roughness={0.3} />
        </mesh>
      </group>

      {/* Downward Load Vector Arrow */}
      {loadN > 0 && (
        <group position={[L - patchLen / 2, t - tipDrop + 0.72, 0]}>
          <mesh position={[0, 0.18, 0]}>
            <cylinderGeometry args={[0.022, 0.022, 0.34, 12]} />
            <meshStandardMaterial
              color={result.isFailed ? '#EF233C' : '#00B4D8'}
              emissive={result.isFailed ? '#EF233C' : '#00B4D8'}
              emissiveIntensity={0.6}
            />
          </mesh>
          <mesh position={[0, -0.02, 0]} rotation={[Math.PI, 0, 0]}>
            <coneGeometry args={[0.065, 0.14, 16]} />
            <meshStandardMaterial
              color={result.isFailed ? '#EF233C' : '#00B4D8'}
              emissive={result.isFailed ? '#EF233C' : '#00B4D8'}
              emissiveIntensity={0.6}
            />
          </mesh>
          <Html position={[0.15, 0.25, 0]} center distanceFactor={6}>
            <div className="px-2 py-0.5 rounded bg-[#06101F]/90 border border-[#00B4D8]/60 text-[11px] font-mono text-[#F0F9FF] whitespace-nowrap shadow-lg">
              P = {loadN.toLocaleString()} N
            </div>
          </Html>
        </group>
      )}

      {/* 3D Component Callout Labels */}
      {showLabels && (
        <>
          {/* Fixed Rear Face & Bulkhead Label */}
          <Html position={[-0.08, H + 0.14, 0]} center distanceFactor={6.5}>
            <div className="pointer-events-none px-2 py-0.5 rounded bg-[#0F172A]/95 border border-slate-400/70 text-[10px] font-mono text-slate-100 whitespace-nowrap shadow">
              Fixed Rear Face (Bulkhead &amp; Bolts)
            </div>
          </Html>

          {/* Vertical Leg Label */}
          <Html position={[t / 2, H * 0.58, -B / 2 - 0.12]} center distanceFactor={6.5}>
            <div className="pointer-events-none px-2 py-0.5 rounded bg-[#06101F]/95 border border-[#233554] text-[10px] font-mono text-[#BAE6FD] whitespace-nowrap shadow">
              Vertical Leg (150 mm)
            </div>
          </Html>

          {/* Horizontal Plate Label */}
          <Html position={[0.75, -0.16 - tipDrop * 0.25, B / 2 + 0.14]} center distanceFactor={6.5}>
            <div className="pointer-events-none px-2 py-0.5 rounded bg-[#06101F]/95 border border-[#233554] text-[10px] font-mono text-[#BAE6FD] whitespace-nowrap shadow">
              Horizontal Plate (200×120 mm, t={thicknessMm} mm)
            </div>
          </Html>

          {/* Load Patch Label */}
          <Html position={[L - patchLen / 2, -0.16 - tipDrop, 0]} center distanceFactor={6.5}>
            <div className="pointer-events-none px-2 py-0.5 rounded bg-[#06101F]/95 border border-[#00B4D8]/80 text-[10px] font-mono text-[#00B4D8] whitespace-nowrap shadow">
              Load Patch (50×120 mm)
            </div>
          </Html>

          {/* Electric Motor Section Label */}
          <Html position={[pumpX - 0.22, t - pumpDrop + 0.56, -0.26]} center distanceFactor={6.5}>
            <div className="pointer-events-none px-2 py-0.5 rounded bg-[#06101F]/95 border border-[#7DD3FC]/70 text-[10px] font-mono text-[#E0F2FE] whitespace-nowrap shadow">
              Electric Motor
            </div>
          </Html>

          {/* Coupling Guard Section Label */}
          <Html position={[pumpX + 0.06, t - pumpDrop + 0.44, 0.28]} center distanceFactor={6.5}>
            <div
              className={`pointer-events-none px-2 py-0.5 rounded bg-[#06101F]/95 border text-[10px] font-mono whitespace-nowrap shadow ${
                result.isFailed
                  ? 'border-[#EF233C] text-[#EF233C]'
                  : 'border-[#00B4D8]/70 text-[#BAE6FD]'
              }`}
            >
              Coupling {result.isFailed ? '(MISALIGNED!)' : 'Guard'}
            </div>
          </Html>

          {/* Centrifugal Pump & Discharge Nozzle Label */}
          <Html position={[pumpX + 0.28, t - pumpDrop + 0.64, 0]} center distanceFactor={6.5}>
            <div className="pointer-events-none px-2 py-0.5 rounded bg-[#06101F]/95 border border-[#38BDF8]/80 text-[10px] font-mono text-[#E0F2FE] whitespace-nowrap shadow">
              LT Centrifugal Pump &amp; Discharge
            </div>
          </Html>

          {/* Triangular Gusset Label */}
          {hasGusset && (
            <Html position={[t + 0.32, t + 0.32, 0.16]} center distanceFactor={6.5}>
              <div className="pointer-events-none px-2 py-0.5 rounded bg-[#06101F]/95 border border-emerald-400/70 text-[10px] font-mono text-emerald-300 whitespace-nowrap shadow">
                Triangular Gusset (-60 mm L)
              </div>
            </Html>
          )}
        </>
      )}
    </group>
  );
};

export const BracketSimulator3D: React.FC<BracketSimulator3DProps> = ({
  materialId,
  thicknessMm,
  loadN,
  hasGusset,
  result,
}) => {
  const [preset, setPreset] = useState<CameraPreset>('iso');
  const [presetTrigger, setPresetTrigger] = useState(0);
  const [visualScale, setVisualScale] = useState<number>(25);
  const [showLabels, setShowLabels] = useState<boolean>(true);

  const handlePreset = (next: CameraPreset) => {
    setPreset(next);
    setPresetTrigger((c) => c + 1);
  };

  return (
    <div className="relative flex flex-col h-full min-h-[440px] lg:min-h-[540px] bg-[#06101F] rounded-xl border border-[#1B3358] overflow-hidden shadow-2xl">
      {/* Top Overlay Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-[#0A192F]/90 border-b border-[#1B3358] z-10">
        <div className="flex items-center gap-2">
          <Box className="w-4 h-4 text-[#00B4D8]" />
          <span className="text-xs font-semibold tracking-wider uppercase text-[#F0F9FF]">
            3D Bracket Simulator
          </span>
          <span className="hidden sm:inline-block text-[11px] font-mono text-[#BAE6FD]/70">
            200×150×120 mm · t={thicknessMm} mm
          </span>
        </div>

        {/* Camera Preset & Label Toggle Buttons */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowLabels((v) => !v)}
            title="Toggle 3D model labels"
            className={`flex items-center gap-1 px-2 py-1 text-[11px] font-mono rounded border transition-colors ${
              showLabels
                ? 'bg-[#00B4D8]/20 border-[#00B4D8] text-[#F0F9FF]'
                : 'bg-[#112240] border-[#233554] text-[#BAE6FD]/70 hover:text-white'
            }`}
          >
            <Tag className="w-3 h-3" />
            Labels
          </button>
          {(Object.keys(CAMERA_PRESETS) as CameraPreset[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => handlePreset(key)}
              className={`px-2.5 py-1 text-[11px] font-mono rounded border transition-colors ${
                preset === key
                  ? 'bg-[#00B4D8]/20 border-[#00B4D8] text-[#F0F9FF]'
                  : 'bg-[#112240] border-[#233554] text-[#BAE6FD]/80 hover:border-[#00B4D8]/60 hover:text-white'
              }`}
            >
              {CAMERA_PRESETS[key].label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => handlePreset(preset)}
            title="Reset camera view"
            className="p-1 rounded bg-[#112240] border border-[#233554] text-[#BAE6FD]/80 hover:text-white hover:border-[#00B4D8]/60"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* 3D Canvas */}
      <div className="relative flex-1 w-full">
        <Canvas
          shadows
          camera={{ position: CAMERA_PRESETS.iso.pos, fov: 42, near: 0.1, far: 50 }}
          gl={{ antialias: true }}
        >
          <color attach="background" args={['#06101F']} />
          <ambientLight intensity={0.65} />
          <directionalLight position={[4, 6, 4]} intensity={1.35} castShadow />
          <directionalLight position={[-3, 2, -4]} intensity={0.45} color="#38BDF8" />
          <pointLight position={[1.5, 1.8, 1.5]} intensity={0.4} color="#00B4D8" />

          <BracketAssembly
            materialId={materialId}
            thicknessMm={thicknessMm}
            loadN={loadN}
            hasGusset={hasGusset}
            result={result}
            visualScale={visualScale}
            showLabels={showLabels}
          />

          <Grid
            position={[0, -0.45, 0]}
            args={[10, 10]}
            cellSize={0.25}
            cellThickness={0.5}
            cellColor="#1B3358"
            sectionSize={1}
            sectionThickness={1}
            sectionColor="#00B4D8"
            fadeDistance={8}
            infiniteGrid
          />

          <CameraController preset={preset} presetTrigger={presetTrigger} />
        </Canvas>

        {/* Legend & Deflection Scale Overlay */}
        <div className="absolute bottom-3 left-3 right-3 flex flex-wrap items-end justify-between gap-2 pointer-events-none">
          <div className="flex flex-wrap items-center gap-3 px-3 py-1.5 rounded-lg bg-[#0A192F]/85 backdrop-blur border border-[#1B3358] text-[11px] pointer-events-auto">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#334155] border border-slate-400/50" />
              Fixed Rear Face
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#00B4D8]" />
              Load Patch (50×120mm)
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#BAE6FD]" />
              LT Cooling Pump
            </span>
          </div>

          <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[#0A192F]/85 backdrop-blur border border-[#1B3358] text-[11px] pointer-events-auto">
            <Eye className="w-3.5 h-3.5 text-[#00B4D8]" />
            <span className="text-[#BAE6FD]/80">Deform Scale:</span>
            {[1, 25, 60].map((scale) => (
              <button
                key={scale}
                type="button"
                onClick={() => setVisualScale(scale)}
                className={`px-1.5 py-0.5 rounded font-mono text-[10px] ${
                  visualScale === scale
                    ? 'bg-[#00B4D8] text-[#06101F] font-bold'
                    : 'bg-[#112240] text-[#BAE6FD] hover:bg-[#1B3358]'
                }`}
              >
                {scale}×
              </button>
            ))}
          </div>
        </div>

        {/* Live Deflection Badge */}
        <div className="absolute top-3 right-3 px-3 py-1.5 rounded-lg bg-[#0A192F]/90 border border-[#1B3358] backdrop-blur flex items-center gap-2">
          <Maximize2 className="w-3.5 h-3.5 text-[#00B4D8]" />
          <div className="text-right">
            <div className="text-[10px] uppercase tracking-wider text-[#BAE6FD]/70">
              Tip Deflection δ
            </div>
            <div
              className={`text-sm font-mono font-bold ${
                result.tipDeflectionMm > 1.0 ? 'text-[#EF233C]' : 'text-[#00B4D8]'
              }`}
            >
              {result.tipDeflectionMm.toFixed(3)} mm
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
