// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { EnergyBar } from './EnergyBar';

describe('EnergyBar', () => {
  it('renders nothing for scenarios without energy outputs', () => {
    const { container } = render(<EnergyBar outputs={{ perGroup: {}, perInstance: {}, scalars: { tilt: 'level' } }} />);
    expect(container).toBeEmptyDOMElement();
  });
  it('shows the elastic / motion / heat split as percentages', () => {
    render(<EnergyBar outputs={{ perGroup: {}, perInstance: {}, scalars: { energyElastic: 0.5, energyMotion: 0.3, energyHeat: 0.2 } }} />);
    const bar = screen.getByTestId('energy-bar');
    expect(bar).toHaveTextContent('50%');
    expect(bar).toHaveTextContent('30%');
    expect(bar).toHaveTextContent('20%');
  });
});
