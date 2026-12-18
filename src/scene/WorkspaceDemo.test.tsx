// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import { Suspense } from 'react';
import { describe, expect, it, vi } from 'vitest';
import type { PartCatalog } from '@/contracts';
import catalogJson from '@content/catalogs/making-parts.json';
import WorkspaceDemo from './WorkspaceDemo';

describe('WorkspaceDemo ?quality= (QA S4 #4)', () => {
  it('re-reads the quality from the location when it changes', async () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null); // no WebGL in jsdom
    window.location.hash = '#/dev/workspace?quality=low';
    await act(async () => {
      render(
        <Suspense fallback={null}>
          <WorkspaceDemo catalog={catalogJson as unknown as PartCatalog} />
        </Suspense>,
      );
      await Promise.resolve();
    });
    const pressed = () => screen.getAllByRole('button').filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.textContent);
    expect(pressed()).toEqual(['low']);
    await act(async () => {
      window.location.hash = '#/dev/workspace?quality=high';
      window.dispatchEvent(new HashChangeEvent('hashchange'));
      await Promise.resolve();
    });
    expect(pressed()).toEqual(['high']);
    await act(async () => {
      window.location.hash = '#/dev/workspace';
      window.dispatchEvent(new HashChangeEvent('hashchange'));
      await Promise.resolve();
    });
    expect(pressed()).toEqual(['auto']);
  });
});

describe('WorkspaceDemo ?specimen= (QA S5)', () => {
  it('switches between the specimen demo and the assembly demo when the hash changes', async () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    window.location.hash = '#/dev/workspace?specimen=insect';
    await act(async () => {
      render(
        <Suspense fallback={null}>
          <WorkspaceDemo catalog={catalogJson as unknown as PartCatalog} />
        </Suspense>,
      );
      await Promise.resolve();
    });
    const has = (name: string) => screen.queryAllByRole('button').some((b) => b.textContent === name);
    expect(has('thorax')).toBe(true); // ant anchors
    const go = async (hash: string) =>
      act(async () => {
        window.location.hash = hash;
        window.dispatchEvent(new HashChangeEvent('hashchange'));
        await Promise.resolve();
      });
    await go('#/dev/workspace?specimen=spider');
    expect(has('cephalothorax')).toBe(true);
    expect(has('thorax')).toBe(false);
    await go('#/dev/workspace');
    expect(has('cephalothorax')).toBe(false);
    expect(has('run gear-train')).toBe(true); // back to the assembly demo
  });
});

describe('WorkspaceDemo ?assembly= (toy motorcycle dev route)', () => {
  const mount = async (hash: string) => {
    cleanup();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    window.location.hash = hash;
    await act(async () => {
      render(
        <Suspense fallback={null}>
          <WorkspaceDemo catalog={catalogJson as unknown as PartCatalog} />
        </Suspense>,
      );
      await Promise.resolve();
    });
    return screen.getByTestId('perf-fps').textContent ?? '';
  };

  it('preloads the toy-motorcycle fixture (15 instances: five body pieces, front axle, motor, switch, battery holder)', async () => {
    expect(await mount('#/dev/workspace?assembly=toy-motorcycle')).toMatch(/parts 15 /);
  });

  it('ignores an unknown assembly name (0 parts, no error)', async () => {
    expect(await mount('#/dev/workspace?assembly=nope')).toMatch(/parts 0 /);
  });
});
