// @vitest-environment jsdom
import { act, render } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { useSpecimenScreenRect } from './use-specimen-screen-rect';
import { createAnchorStore, WorkspaceApiContext, type ScreenRect } from './workspace-context';

describe('useSpecimenScreenRect', () => {
  it('ref-counts the request and returns the projected rect from the store', () => {
    const anchors = createAnchorStore();
    const seen: (ScreenRect | null)[] = [];
    function Probe() {
      seen.push(useSpecimenScreenRect());
      return null;
    }
    let setShow: (v: boolean) => void = () => {};
    function Host() {
      const [show, s] = useState(true);
      setShow = s;
      return (
        <WorkspaceApiContext.Provider value={{ api: null, setApi: () => {}, anchors }}>
          {show && <Probe />}
          {show && <Probe />}
        </WorkspaceApiContext.Provider>
      );
    }
    render(<Host />);
    expect(anchors.getState().rectRequested).toBe(2);
    expect(seen.at(-1)).toBeNull();
    act(() => anchors.setState({ specimenRect: { left: 10, top: 20, right: 300, bottom: 200 } }));
    expect(seen.at(-1)).toEqual({ left: 10, top: 20, right: 300, bottom: 200 });
    act(() => setShow(false));
    expect(anchors.getState().rectRequested).toBe(0);
  });
});
