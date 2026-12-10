import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import type { Group } from 'three';
import type { Simulation } from '@/engine';
import { layoutVisuals, type Pool } from './sim-visuals-layout';

/**
 * Scenario-drawn extras (A01-9): rope and rubber band polylines and the hanging load cup, read from
 * `simulation.frame().visuals` every frame (assembly space — rendered inside the assembly root, so
 * they follow the root lift and the vehicle offset). Pooled meshes: no allocation per frame.
 */
export function SimVisuals({ simulation }: { readonly simulation?: Simulation }) {
  const group = useRef<Group>(null);
  const pool = useRef<Pool>({ segments: [], cups: [], plates: [] });

  useFrame(() => {
    if (group.current) layoutVisuals(simulation?.frame().visuals ?? [], pool.current, group.current);
  });

  return <group ref={group} name="sim-visuals" />;
}
