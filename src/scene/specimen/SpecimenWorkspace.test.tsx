// @vitest-environment jsdom
import { act, render } from '@testing-library/react';
import { createRef, Suspense } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { SpecimenWorkspace, type SpecimenApi } from '../index';

describe('SpecimenWorkspace (jsdom, no WebGL)', () => {
  it('lazy-loads without the assembly engine, reports webglUnavailable and an unknown specimen', async () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    const onEvent = vi.fn();
    const ref = createRef<SpecimenApi>();
    let container!: HTMLElement;
    await act(async () => {
      ({ container } = render(
        <Suspense fallback={null}>
          <SpecimenWorkspace ref={ref} model={{ id: 'x', kind: 'model', src: 'procedural:snail' }} onEvent={onEvent} />
        </Suspense>,
      ));
      await Promise.resolve();
    });
    await vi.waitFor(() => expect(onEvent).toHaveBeenCalledWith({ type: 'webglUnavailable' }));
    expect(onEvent).toHaveBeenCalledWith({ type: 'loadError', message: 'unknown procedural specimen "snail"' });
    expect(container.querySelector('[data-testid="specimen-workspace"]')?.getAttribute('data-webgl')).toBe('unavailable');
  });
});
