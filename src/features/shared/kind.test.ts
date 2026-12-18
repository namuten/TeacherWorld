import { describe, expect, it } from 'vitest';
import type { LessonStep } from '@/contracts';
import { hostsWorkspace, observeAssembly, showsWorkspace } from './kind';

const base = { id: 's', title: { all: { ko: '단계' } }, durationMin: 2 };
const observe = (subject: object) => ({ ...base, kind: 'observe', prompts: [], subject }) as unknown as LessonStep;
const assemble = { ...base, kind: 'assemble' } as unknown as LessonStep;
const experiment = { ...base, kind: 'experiment' } as unknown as LessonStep;
const intro = { ...base, kind: 'intro' } as unknown as LessonStep;

describe('showsWorkspace / observeAssembly (CR-12)', () => {
  it('hosts the 3D workspace for assemble, experiment and observe assembly steps', () => {
    expect(showsWorkspace(assemble)).toBe(true);
    expect(showsWorkspace(experiment)).toBe(true);
    expect(showsWorkspace(observe({ type: 'assembly' }))).toBe(true);
  });
  it('does not host it for observe media steps or intro', () => {
    expect(showsWorkspace(observe({ type: 'media', media: [] }))).toBe(false);
    expect(showsWorkspace(intro)).toBe(false);
  });
  it('returns the assembly subject or null', () => {
    const subject = { type: 'assembly', camera: 'side-left' };
    expect(observeAssembly(observe(subject))).toEqual(subject);
    expect(observeAssembly(observe({ type: 'media', media: [] }))).toBeNull();
    expect(observeAssembly(assemble)).toBeNull();
  });
  it('keeps hostsWorkspace(kind) for the instruction tab and teacher reset', () => {
    expect(hostsWorkspace('observe')).toBe(false);
    expect(hostsWorkspace('assemble')).toBe(true);
  });
});
