import { CameraControls, Grid } from '@react-three/drei';
import type { Ref } from 'react';
import { CAMERA_LIMITS } from './camera-presets';

export interface WorkspaceSceneProps {
  readonly controlsRef?: Ref<CameraControls>;
  readonly controlsEnabled?: boolean;
  readonly contrast?: 'normal' | 'high';
  /** Quality profile: directional shadow on parts and the work plane. */
  readonly shadows?: boolean;
  readonly shadowMapSize?: number;
  /** Test hook: skip DOM-bound camera controls under @react-three/test-renderer. */
  readonly withControls?: boolean;
}

/** Matches the UI token --color-viewport-bg. */
const GROUND = '#e7ebf1';
/** Projector-tuned grid: 1 U cells, 4 U sections. */
const GRID = {
  normal: { cellColor: '#c3c9d2', sectionColor: '#9aa3b0', cellThickness: 1, sectionThickness: 2 },
  high: { cellColor: '#8a94a3', sectionColor: '#4b5563', cellThickness: 1.4, sectionThickness: 2.6 },
} as const;
const GROUND_SIZE = 400;
/** Half-size (U) of the shadow camera frustum: covers the build area at good texel density. */
const SHADOW_EXTENT = 20;

/** Static scene content: lights, work plane, hole-pitch grid, camera rig. Parts arrive in Stage 2. */
export function WorkspaceScene({ controlsRef, controlsEnabled = true, contrast = 'normal', withControls = true, shadows = false, shadowMapSize = 2048 }: WorkspaceSceneProps) {
  return (
    <>
      <color attach="background" args={[GROUND]} />
      {/* Far enough that a fitted 60-part perf scene (camera ≈ 70 U away) stays legible. */}
      <fog attach="fog" args={[GROUND, 70, 180]} />
      <hemisphereLight args={['#ffffff', '#b8c2cc', 1.6]} />
      <directionalLight
        name="key-light"
        position={[8, 14, 6]}
        intensity={1.4}
        castShadow={shadows}
        shadow-mapSize={[shadowMapSize, shadowMapSize]}
        shadow-bias={-0.0005}
        shadow-normalBias={0.02}
        shadow-camera-left={-SHADOW_EXTENT}
        shadow-camera-right={SHADOW_EXTENT}
        shadow-camera-top={SHADOW_EXTENT}
        shadow-camera-bottom={-SHADOW_EXTENT}
        shadow-camera-near={1}
        shadow-camera-far={60}
      />
      {/* Shadow catcher just above the plane (the plane itself is unlit). */}
      {shadows && (
        <mesh name="shadow-catcher" rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, 0]} receiveShadow raycast={() => null} renderOrder={1}>
          <planeGeometry args={[SHADOW_EXTENT * 3, SHADOW_EXTENT * 3]} />
          <shadowMaterial transparent opacity={0.18} />
        </mesh>
      )}
      <mesh name="work-plane" rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]}>
        <planeGeometry args={[GROUND_SIZE, GROUND_SIZE]} />
        <meshBasicMaterial color={GROUND} toneMapped={false} />
      </mesh>
      {/* Hole-pitch grid (1 U cells, 4 U sections) fading into the ground: no visible edge. */}
      <Grid
        name="work-grid"
        infiniteGrid
        cellSize={1}
        sectionSize={4}
        {...GRID[contrast]}
        fadeDistance={45}
        fadeStrength={1.5}
      />
      {withControls && (
        <CameraControls
          ref={controlsRef}
          makeDefault
          enabled={controlsEnabled}
          minPolarAngle={CAMERA_LIMITS.minPolarAngle}
          maxPolarAngle={CAMERA_LIMITS.maxPolarAngle}
          minDistance={CAMERA_LIMITS.minDistance}
          maxDistance={CAMERA_LIMITS.maxDistance}
        />
      )}
    </>
  );
}
