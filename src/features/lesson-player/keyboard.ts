/**
 * The single keyboard dispatcher (architecture §6). Teacher bindings win; the scene registers its
 * bindings through `registerSceneKeys` (passed to <Workspace> as `registerKeys`). Keys are derived
 * from `KeyboardEvent.code`, so shortcuts work with the Korean IME active and on any layout.
 */
export interface KeyBinding {
  /** Normalized key: 'a'..'z', '0'..'9', '[', ']', '.', '/', '-', '=', 'space', 'arrowleft', 'pagedown', 'f5', 'escape', 'delete', 'backspace', 'home', 'end'. */
  key: string;
  /** Must match exactly; undefined = false. */
  shift?: boolean;
  /** Ctrl or Cmd; must match exactly; undefined = false. */
  mod?: boolean;
  /** Allow auto-repeat (default false). */
  repeat?: boolean;
  run: (e: KeyboardEvent) => void;
}
export type KeyRegistrar = (bindings: readonly KeyBinding[]) => () => void;

const CODE_MAP: Record<string, string> = {
  Space: 'space',
  BracketLeft: '[',
  BracketRight: ']',
  Period: '.',
  Slash: '/',
  Minus: '-',
  Equal: '=',
  NumpadAdd: '=',
  NumpadSubtract: '-',
  Comma: ',',
};

export function normalizeKey(e: Pick<KeyboardEvent, 'code' | 'key'>): string {
  const { code, key } = e;
  if (code) {
    if (code.startsWith('Key') && code.length === 4) return code.slice(3).toLowerCase();
    if (code.startsWith('Digit')) return code.slice(5);
    if (code.startsWith('Numpad') && /^\d$/.test(code.slice(6))) return code.slice(6);
    const mapped = CODE_MAP[code];
    if (mapped) return mapped;
    return code.toLowerCase(); // ArrowLeft → arrowleft, PageDown, F5, Escape, Delete, Backspace, Home, End
  }
  if (key === ' ') return 'space';
  return key.toLowerCase();
}

const hasDom = typeof HTMLElement !== 'undefined';

function isEditable(target: EventTarget | null): boolean {
  if (!hasDom || !(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (tag === 'INPUT') {
    const type = (target as HTMLInputElement).type;
    return !['checkbox', 'radio', 'button', 'submit', 'range'].includes(type);
  }
  return false;
}

function matches(b: KeyBinding, key: string, e: KeyboardEvent): boolean {
  if (b.key !== key) return false;
  if ((b.shift ?? false) !== e.shiftKey) return false;
  if ((b.mod ?? false) !== (e.ctrlKey || e.metaKey)) return false;
  if (e.altKey) return false;
  if (e.repeat && !b.repeat) return false;
  return true;
}

export interface KeyboardDispatcher {
  setTeacherBindings: (bindings: readonly KeyBinding[]) => void;
  registerSceneKeys: KeyRegistrar;
  /** Scene keys are dropped while disabled (e.g. interaction 'locked' or an overlay is open). */
  setSceneEnabled: (enabled: boolean) => void;
  handle: (e: KeyboardEvent) => boolean;
}

export function createKeyboardDispatcher(): KeyboardDispatcher {
  let teacher: readonly KeyBinding[] = [];
  const scene = new Set<readonly KeyBinding[]>();
  let sceneEnabled = true;
  return {
    setTeacherBindings: (b) => {
      teacher = b;
    },
    registerSceneKeys: (b) => {
      scene.add(b);
      return () => {
        scene.delete(b);
      };
    },
    setSceneEnabled: (on) => {
      sceneEnabled = on;
    },
    handle: (e) => {
      if (e.defaultPrevented || isEditable(e.target)) return false;
      if (hasDom && e.target instanceof Element && e.target.closest('dialog[open]')) return false;
      const key = normalizeKey(e);
      const hit = teacher.find((b) => matches(b, key, e)) ?? (sceneEnabled ? [...scene].flat().find((b) => matches(b, key, e)) : undefined);
      if (!hit) return false;
      // Let Space/Enter activate a focused button natively instead of double-firing.
      if ((key === 'space' || key === 'enter' || key === 'numpadenter') && hasDom && e.target instanceof HTMLElement && e.target.closest('button, a, [role="button"]')) return false;
      e.preventDefault();
      hit.run(e);
      return true;
    },
  };
}
