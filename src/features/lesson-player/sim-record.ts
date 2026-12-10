import type { Variable } from '@/contracts';
import type { SimOutputs } from '@/engine';

type Raw = number | string | undefined;

function rawOutput(key: string, target: string | undefined, o: SimOutputs): Raw {
  if (o.scalars?.[key] !== undefined) return o.scalars[key];
  switch (key) {
    case 'ratio':
      return o.ratio;
    case 'linearSpeed':
      return o.vehicle?.linearSpeed;
    case 'distance':
      return o.vehicle?.distance;
    case 'rpm':
    case 'direction': {
      // content instanceId = engine InstanceId = binding name (architecture §4).
      const inst = target ? o.perInstance[target] : undefined;
      return inst ? inst[key] : undefined;
    }
    case 'turns':
      return target ? o.perGroup[target]?.turns : undefined;
    default:
      return undefined;
  }
}

/**
 * Record values keep 3 decimals (QA S3: 2 decimals turned forceRatio 0.125 into 0.13). Integers and
 * short decimals pass through unchanged; floating noise (0.30000000000000004) is trimmed. The record
 * inputs show the stored number as-is — no further rounding on display.
 */
export function roundRecord(n: number): number {
  return Math.round(n * 1000) / 1000;
}

/**
 * Value for a dependent variable from simulation outputs (record table "시뮬레이션 값 넣기").
 * Uses `variable.simOutput` (CR-6). Without it, falls back to `scalars[variable.id]`.
 */
export function valueFromOutputs(variable: Variable, outputs: SimOutputs | null): string | number | undefined {
  if (!outputs) return undefined;
  const map = variable.simOutput;
  const raw = map ? rawOutput(map.key, map.target, outputs) : outputs.scalars?.[variable.id];
  if (raw === undefined) return undefined;
  if (typeof raw === 'string') return raw;
  if (!Number.isFinite(raw)) return undefined;
  if (map?.transform === 'signToSameOpposite') return raw < 0 ? 'opposite' : 'same';
  if (map?.transform === 'abs') return roundRecord(Math.abs(raw));
  return roundRecord(raw);
}
