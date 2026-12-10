import type { StringKey } from '@/ui';

/** Shortcut reference (ui-design-guide §4) — shown by the `?` overlay and in Settings. */
export const SHORTCUTS: ReadonlyArray<readonly [readonly string[], StringKey]> = [
  [['→', 'PageDown', 'Space', 'N'], 'help.next'],
  [['←', 'PageUp', 'P'], 'help.prev'],
  [['Home', 'End'], 'help.home'],
  [['1 … 7'], 'help.phase'],
  [['H'], 'help.hint'],
  [['S', 'Enter'], 'help.solution'],
  [['V'], 'help.hotspotNext'],
  [['Shift+V'], 'help.hotspotHide'],
  [['R'], 'help.reset'],
  [['Ctrl+Z', 'Ctrl+Shift+Z'], 'help.undo'],
  [['L'], 'help.lock'],
  [['T'], 'help.timer'],
  [['Shift+T'], 'help.timerStart'],
  [['Z'], 'help.spotlight'],
  [['B', '.'], 'help.blank'],
  [['F', 'F5', 'Shift+F5'], 'help.present'],
  [['Esc'], 'help.exit'],
  [['Q', 'E'], 'help.camera'],
  [['+', '-'], 'help.zoom'],
  [['0', 'C'], 'help.cameraReset'],
  [['[', ']'], 'help.rotatePart'],
  [['Delete'], 'help.deletePart'],
  [['\\'], 'help.panel'],
  [['?'], 'help.help'],
];
