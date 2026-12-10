import { Crosshair, Video } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { CAMERA_PRESET_IDS } from '@/scene';
import { Button, cn, t, toast, type StringKey } from '@/ui';
import { workspaceBridge } from './workspace-bridge';

/**
 * ControlDock camera popover (A01-10): preset views and "이번 단계 부품 보기". Presets are buttons
 * only (no hotkeys); Q/E, +/-, 0/C stay scene keys. Targets ≥ 56 px (xl in presentation).
 */
export function CameraMenu({ floating }: { floating?: boolean }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const size = floating ? 'xl' : 'lg';
  const iconCls = floating ? 'size-8' : 'size-6';
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener('pointerdown', onDown);
    return () => window.removeEventListener('pointerdown', onDown);
  }, [open]);
  return (
    <div ref={ref} className="relative">
      <Button size={size} variant="ghost" aria-expanded={open} aria-haspopup="true" onClick={() => setOpen((o) => !o)} icon={<Video aria-hidden className={iconCls} />} data-testid="camera-menu-button">
        <span className={cn(floating && 'sr-only', 'max-xl:sr-only')}>{t('camera.menu')}</span>
      </Button>
      {open && (
        <div
          role="group"
          aria-label={t('camera.menu')}
          className="absolute bottom-full left-1/2 z-20 mb-3 flex w-max max-w-[min(90vw,40rem)] -translate-x-1/2 flex-col gap-3 rounded-card border border-border-strong bg-surface p-3 shadow-2xl"
          data-testid="camera-menu"
        >
          <div className="grid grid-cols-3 gap-3">
            {CAMERA_PRESET_IDS.map(({ id, labelKey }) => (
              <Button
                key={id}
                size={size}
                variant="secondary"
                onClick={() => {
                  workspaceBridge.current?.setPreset(id);
                  setOpen(false);
                }}
              >
                {t(labelKey as StringKey)}
              </Button>
            ))}
          </div>
          <Button
            size={size}
            variant="primary"
            icon={<Crosshair aria-hidden className={iconCls} />}
            onClick={() => {
              if (!workspaceBridge.current?.focusStep()) toast(t('camera.noFocus'));
              setOpen(false);
            }}
            data-testid="camera-focus-step"
          >
            {t('camera.focusStep')}
          </Button>
        </div>
      )}
    </div>
  );
}
