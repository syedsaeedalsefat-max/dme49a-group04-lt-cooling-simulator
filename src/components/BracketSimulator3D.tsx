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
  computeDeflectionAtX,
  computeSlopeAtX,
  LOAD_PATCH_LENGTH_MM,
  LOAD_START_MM,
  STEEL_SPEC,
  VERTICAL_THICKNESS_MM,
} from '../analytical';
import { AnalyticalResult, CameraPreset, HorizontalThicknessMm } from '../types';

// 1 Three.js unit = 100 mm
const MM_TO_UNIT = 0.01;

interface BracketSimulator3DProps {
  horizontalThicknessMm: HorizontalThicknessMm;
  loadN: number;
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
  horizontalThicknessMm: HorizontalThicknessMm;
  loadN: number;
  result: AnalyticalResult;
  visualScale: number;
  showLabels: boolean;
  isCompact: boolean;
}

const BracketAssembly: React.FC<BracketAssemblyProps> = ({
  horizontalThicknessMm,
  loadN,
  result,
  visualScale,
  showLabels,
  isCompact,
}) => {
  const L = BRACKET_LENGTH_MM * MM_TO_UNIT; // 2.0 (x = 0 to 200 mm from front face)
  const H = BRACKET_HEIGHT_MM * MM_TO_UNIT; // 1.5 (150 mm)
  const B = BRACKET_WIDTH_MM * MM_TO_UNIT; // 1.2 (120 mm)
  const tv = VERTICAL_THICKNESS_MM * MM_TO_UNIT; // 0.10 (10 mm vertical plate)
  const th = horizontalThicknessMm * MM_TO_UNIT; // 0.10 or 0.12 (10 or 12 mm horizontal plate)
  const patchLen = LOAD_PATCH_LENGTH_MM * MM_TO_UNIT; // 0.5 (50 mm)

  const getDropUnits = (xMm: number) =>
    computeDeflectionAtX(xMm, loadN, horizontalThicknessMm) * MM_TO_UNIT * visualScale;

  const tipDrop = getDropUnits(BRACKET_LENGTH_MM);

  // Build one solid L-bracket BufferGeometry:
  // Vertical plate: x in [-tv, 0], y in [0, H], z in [-B/2, B/2]
  // Horizontal plate: x in [0, L], y in [0, th] deflected downward by v(x)
  const bracketGeometry = useMemo(() => {
    const segsX = 32;
    const halfB = B / 2;
    const positions: number[] = [];
    const indices: number[] = [];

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

    // 1. Vertical plate (x in [-tv, 0], y in [0, H])
    // Rear face (x = -tv)
    addQuad([-tv, 0, -halfB], [-tv, H, -halfB], [-tv, H, halfB], [-tv, 0, halfB]);
    // Front face above horizontal plate (x = 0, y in [th, H])
    addQuad([0, th, halfB], [0, H, halfB], [0, H, -halfB], [0, th, -halfB]);
    // Top cap (y = H)
    addQuad([-tv, H, halfB], [-tv, H, -halfB], [0, H, -halfB], [0, H, halfB]);
    // Left side (z = -halfB) above y = th
    addQuad([-tv, th, -halfB], [-tv, H, -halfB], [0, H, -halfB], [0, th, -halfB]);
    // Right side (z = halfB) above y = th
    addQuad([0, th, halfB], [0, H, halfB], [-tv, H, halfB], [-tv, th, halfB]);
    // Corner block sides (x in [-tv, 0], y in [0, th])
    addQuad([-tv, 0, -halfB], [-tv, th, -halfB], [0, th, -halfB], [0, 0, -halfB]);
    addQuad([0, 0, halfB], [0, th, halfB], [-tv, th, halfB], [-tv, 0, halfB]);
    // Bottom of corner block (y = 0, x in [-tv, 0])
    addQuad([-tv, 0, halfB], [0, 0, halfB], [0, 0, -halfB], [-tv, 0, -halfB]);

    // 2. Segmented Horizontal Plate (x from 0 to 200 mm)
    for (let i = 0; i < segsX; i++) {
      const x0Mm = (BRACKET_LENGTH_MM * i) / segsX;
      const x1Mm = (BRACKET_LENGTH_MM * (i + 1)) / segsX;
      const x0 = x0Mm * MM_TO_UNIT;
      const x1 = x1Mm * MM_TO_UNIT;
      const d0 = getDropUnits(x0Mm);
      const d1 = getDropUnits(x1Mm);

      // Top face (y = th - drop)
      addQuad([x0, th - d0, halfB], [x1, th - d1, halfB], [x1, th - d1, -halfB], [x0, th - d0, -halfB]);
      // Bottom face (y = -drop)
      addQuad([x0, -d0, -halfB], [x1, -d1, -halfB], [x1, -d1, halfB], [x0, -d0, halfB]);
      // Front side (z = halfB)
      addQuad([x0, -d0, halfB], [x1, -d1, halfB], [x1, th - d1, halfB], [x0, th - d0, halfB]);
      // Back side (z = -halfB)
      addQuad([x1, -d1, -halfB], [x0, -d0, -halfB], [x0, th - d0, -halfB], [x1, th - d1, -halfB]);
    }

    // Tip end cap (x = L)
    addQuad([L, -tipDrop, halfB], [L, -tipDrop, -halfB], [L, th - tipDrop, -halfB], [L, th - tipDrop, halfB]);

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geom.setIndex(indices);
    geom.computeVertexNormals();
    return geom;
  }, [L, H, B, tv, th, tipDrop, loadN, horizontalThicknessMm, visualScale]);

  // Load Patch Geometry (uniform from x = 150 mm to 200 mm, 120 mm wide)
  const loadPatchGeometry = useMemo(() => {
    const segs = 10;
    const halfB = B / 2 - 0.004;
    const positions: number[] = [];
    const indices: number[] = [];
    const lift = 0.008;

    for (let i = 0; i < segs; i++) {
      const x0Mm = LOAD_START_MM + (LOAD_PATCH_LENGTH_MM * i) / segs;
      const x1Mm = LOAD_START_MM + (LOAD_PATCH_LENGTH_MM * (i + 1)) / segs;
      const x0 = x0Mm * MM_TO_UNIT;
      const x1 = x1Mm * MM_TO_UNIT;
      const y0 = th - getDropUnits(x0Mm) + lift;
      const y1 = th - getDropUnits(x1Mm) + lift;
      const base = positions.length / 3;
      positions.push(x0, y0, halfB, x1, y1, halfB, x1, y1, -halfB, x0, y0, -halfB);
      indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geom.setIndex(indices);
    geom.computeVertexNormals();
    return geom;
  }, [B, th, loadN, horizontalThicknessMm, visualScale]);

  // Pump & Motor assembly centered at x = 160 mm on the horizontal plate
  const pumpXMm = 160;
  const pumpX = pumpXMm * MM_TO_UNIT;
  const pumpDrop = getDropUnits(pumpXMm);
  const pumpSlopeAngle = -Math.atan(computeSlopeAtX(pumpXMm, loadN, horizontalThicknessMm) * visualScale);

  const bracketColor = result.isFailed ? '#94A3B8' : STEEL_SPEC.colorHex;

  return (
    <group position={[-0.7, 0, 0]}>
      {/* FIXED REAR FACE Highlight: Entire rear face (x = -tv) in dark steel grey */}
      <mesh position={[-tv - 0.006, H / 2, 0]}>
        <boxGeometry args={[0.012, H, B]} />
        <meshStandardMaterial color="#334155" metalness={0.75} roughness={0.35} />
      </mesh>

      {/* Solid L-Bracket Body */}
      <mesh geometry={bracketGeometry} castShadow receiveShadow>
        <meshStandardMaterial
          color={bracketColor}
          metalness={0.65}
          roughness={0.32}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* LOAD PATCH: Uniform from x = 150 mm to 200 mm highlighted in coolant-blue */}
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
      <group position={[pumpX, th - pumpDrop, 0]} rotation={[0, 0, pumpSlopeAngle]}>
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
        <group position={[L - patchLen / 2, th - tipDrop + 0.72, 0]}>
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
          <Html position={[0.2, 0.28, 0]} center distanceFactor={isCompact ? 8.5 : 6.5}>
            <div className="pointer-events-none px-2 py-0.5 rounded bg-[#06101F]/90 border border-[#00B4D8]/60 text-[10px] sm:text-[11px] font-mono text-[#F0F9FF] whitespace-nowrap shadow-lg">
              P = {loadN.toLocaleString()} N
            </div>
          </Html>
        </group>
      )}

      {/* 3D Component Callout Labels — non-overlapping spacing on desktop & mobile */}
      {showLabels && (
        <>
          {/* Fixed Rear Face Label */}
          <Html position={[-tv, H + 0.18, 0]} center distanceFactor={isCompact ? 8.5 : 6.5}>
            <div className="pointer-events-none px-1.5 py-0.5 rounded bg-[#0F172A]/95 border border-slate-400/70 text-[9px] sm:text-[10px] font-mono text-slate-100 whitespace-nowrap shadow">
              Fixed Rear Face
            </div>
          </Html>

          {/* Horizontal Plate Label */}
          <Html
            position={[0.65, -0.22 - tipDrop * 0.25, B / 2 + 0.2]}
            center
            distanceFactor={isCompact ? 8.5 : 6.5}
          >
            <div className="pointer-events-none px-1.5 py-0.5 rounded bg-[#06101F]/95 border border-[#233554] text-[9px] sm:text-[10px] font-mono text-[#BAE6FD] whitespace-nowrap shadow">
              Horizontal Plate (200×120 mm, t={horizontalThicknessMm} mm)
            </div>
          </Html>

          {/* Load Patch Label */}
          <Html
            position={[L - patchLen / 2, -0.24 - tipDrop, -0.1]}
            center
            distanceFactor={isCompact ? 8.5 : 6.5}
          >
            <div className="pointer-events-none px-1.5 py-0.5 rounded bg-[#06101F]/95 border border-[#00B4D8]/80 text-[9px] sm:text-[10px] font-mono text-[#00B4D8] whitespace-nowrap shadow">
              Load Patch (150–200 mm)
            </div>
          </Html>

          {/* LT Cooling Pump & Motor Label */}
          <Html
            position={[pumpX, th - pumpDrop + 0.68, -0.36]}
            center
            distanceFactor={isCompact ? 8.5 : 6.5}
          >
            <div className="pointer-events-none px-1.5 py-0.5 rounded bg-[#06101F]/95 border border-[#38BDF8]/80 text-[9px] sm:text-[10px] font-mono text-[#E0F2FE] whitespace-nowrap shadow">
              LT Cooling Pump &amp; Motor
            </div>
          </Html>

          {/* Extra section labels on wider screens to prevent mobile overlap */}
          {!isCompact && (
            <>
              <Html position={[-tv / 2, H * 0.55, -B / 2 - 0.24]} center distanceFactor={6.5}>
                <div className="pointer-events-none px-1.5 py-0.5 rounded bg-[#06101F]/95 border border-[#233554] text-[10px] font-mono text-[#BAE6FD] whitespace-nowrap shadow">
                  Vertical Plate (150 mm, t=10 mm)
                </div>
              </Html>

              <Html
                position={[pumpX + 0.08, th - pumpDrop + 0.42, 0.38]}
                center
                distanceFactor={6.5}
              >
                <div className="pointer-events-none px-1.5 py-0.5 rounded bg-[#06101F]/95 border border-[#00B4D8]/70 text-[10px] font-mono text-[#BAE6FD] whitespace-nowrap shadow">
                  Coupling Guard
                </div>
              </Html>
            </>
          )}
        </>
      )}
    </group>
  );
};

export const BracketSimulator3D: React.FC<BracketSimulator3DProps> = ({
  horizontalThicknessMm,
  loadN,
  result,
}) => {
  const [preset, setPreset] = useState<CameraPreset>('iso');
  const [presetTrigger, setPresetTrigger] = useState(0);
  const [visualScale, setVisualScale] = useState<number>(25);
  const [showLabels, setShowLabels] = useState<boolean>(true);
  const [isCompact, setIsCompact] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );

  useEffect(() => {
    const onResize = () => setIsCompact(window.innerWidth < 640);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const handlePreset = (next: CameraPreset) => {
    setPreset(next);
    setPresetTrigger((c) => c + 1);
  };

  const isExaggerated = visualScale === 25 || visualScale === 60;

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
            200×150×120 mm · t={horizontalThicknessMm} mm
          </span>
        </div>

        {/* Camera Preset & Label Toggle Buttons */}
        <div className="flex flex-wrap items-center gap-1.5">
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
            horizontalThicknessMm={horizontalThicknessMm}
            loadN={loadN}
            result={result}
            visualScale={visualScale}
            showLabels={showLabels}
            isCompact={isCompact}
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

        {/* Exaggerated Deformation Notice at 25x and 60x */}
        {isExaggerated && (
          <div className="absolute top-3 left-3 px-2.5 py-1 rounded-md bg-amber-500/15 border border-amber-400/60 text-[11px] font-mono text-amber-200 backdrop-blur">
            Deformation exaggerated - illustration only
          </div>
        )}

        {/* Live Deflection Badge */}
        <div className="absolute top-3 right-3 px-3 py-1.5 rounded-lg bg-[#0A192F]/90 border border-[#1B3358] backdrop-blur flex items-center gap-2">
          <Maximize2 className="w-3.5 h-3.5 text-[#00B4D8]" />
          <div className="text-right">
            <div className="text-[10px] uppercase tracking-wider text-[#BAE6FD]/70">
              Tip Deflection v(200)
            </div>
            <div
              className={`text-sm font-mono font-bold ${
                result.deflectionFails ? 'text-[#EF233C]' : 'text-emerald-400'
              }`}
            >
              {result.tipDeflectionMm.toFixed(2)} mm
            </div>
          </div>
        </div>

        {/* Legend & Deflection Scale Overlay */}
        <div className="absolute bottom-3 left-3 right-3 flex flex-wrap items-end justify-between gap-2 pointer-events-none">
          <div className="flex flex-wrap items-center gap-3 px-3 py-1.5 rounded-lg bg-[#0A192F]/85 backdrop-blur border border-[#1B3358] text-[11px] pointer-events-auto">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#334155] border border-slate-400/50" />
              Fixed Rear Face
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#00B4D8]" />
              Load Patch (150–200 mm)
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
      </div>
    </div>
  );
};
