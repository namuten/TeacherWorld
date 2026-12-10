import { ExternalLink as ExternalLinkIcon } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { version } from '../../../package.json';
import { usePrefsStore, type Prefs } from '../shared/prefs-store';
import { Button, Card, ConfirmDialog, SegmentedControl, t, toast, type StringKey } from '@/ui';
import { clearAllData } from '../shared/clear-data';
import { useResolvedQuality } from '../shared/resolved-quality';
import { PageHeader } from '../shared/PageHeader';
import { ShortcutTable } from '../presentation/ShortcutTable';
import { ExternalLink } from '../shared/ExternalLink';
import { HELP_LINKS, type HelpLinkId } from '../shared/help-links';

const HELP_ITEMS: readonly { id: HelpLinkId; label: StringKey; desc: StringKey }[] = [
  { id: 'teacherGuide', label: 'settings.help.guide', desc: 'settings.help.guideDesc' },
  { id: 'authoringGuide', label: 'settings.help.authoring', desc: 'settings.help.authoringDesc' },
  { id: 'proposeLesson', label: 'settings.help.propose', desc: 'settings.help.proposeDesc' },
  { id: 'designExamples', label: 'settings.help.designs', desc: 'settings.help.designsDesc' },
];



export default function SettingsPage() {
  const prefs = usePrefsStore();
  const set = prefs.setPref;
  const [confirmClear, setConfirmClear] = useState(false);
  const resolved = useResolvedQuality((s) => s.resolved);
  const [pin, setPin] = useState(prefs.unlockPin ?? '');
  const onOff = [{ value: 'off', label: t('settings.off') }, { value: 'on', label: t('settings.on') }];
  return (
    <>
      <PageHeader title={t('settings.title')} backTo="/" backLabel={t('nav.home')} />
      <main className="mx-auto flex max-w-[56rem] flex-col gap-6 px-6 py-6">
        <Card className="flex flex-col gap-5 p-6">
          <h2 className="text-2xl">{t('settings.display')}</h2>
          <Row label={t('settings.fontScale')}>
            <SegmentedControl<Prefs['fontScale']>
              label={t('settings.fontScale')}
              value={prefs.fontScale}
              onChange={(v) => set('fontScale', v)}
              options={[100, 125, 150].map((v) => ({ value: v as Prefs['fontScale'], label: `${v}%` }))}
            />
          </Row>
          <Row label={t('settings.highContrast')}>
            <SegmentedControl
              label={t('settings.highContrast')}
              value={prefs.highContrast ? 'on' : 'off'}
              onChange={(v) => set('highContrast', v === 'on')}
              options={[{ value: 'off', label: t('settings.off') }, { value: 'on', label: t('settings.on') }]}
            />
          </Row>
          <Row label={t('settings.quality')}>
            <SegmentedControl<Prefs['quality']>
              label={t('settings.quality')}
              value={prefs.quality}
              onChange={(v) => set('quality', v)}
              options={(['auto', 'low', 'high'] as const).map((v) => ({ value: v, label: t(`settings.quality.${v}`) }))}
            />
          </Row>
          {resolved && resolved.setting === prefs.quality && (
            <p className="-mt-3 self-end text-base text-ink-muted" data-testid="quality-resolved">
              {t('settings.qualityNow', { setting: t(`settings.quality.${resolved.setting}`), q: t(`settings.quality.${resolved.quality}`) })}
            </p>
          )}
        </Card>
        <Card className="flex flex-col gap-5 p-6">
          <h2 className="text-2xl">{t('settings.motionSound')}</h2>
          <Row label={t('settings.motion')}>
            <SegmentedControl<Prefs['motion']>
              label={t('settings.motion')}
              value={prefs.motion}
              onChange={(v) => set('motion', v)}
              options={(['system', 'reduced', 'full'] as const).map((v) => ({ value: v, label: t(`settings.motion.${v}`) }))}
            />
          </Row>
          <Row label={t('settings.sound')}>
            <SegmentedControl label={t('settings.sound')} value={prefs.sound ? 'on' : 'off'} onChange={(v) => set('sound', v === 'on')} options={onOff} />
          </Row>
        </Card>
        <Card className="flex flex-col gap-5 p-6">
          <h2 className="text-2xl">{t('settings.studentMode')}</h2>
          <Row label={t('settings.unlock')}>
            <SegmentedControl<Prefs['unlockMethod']>
              label={t('settings.unlock')}
              value={prefs.unlockMethod}
              onChange={(v) => set('unlockMethod', v)}
              options={(['longPress', 'pin'] as const).map((v) => ({ value: v, label: t(`settings.unlock.${v}`) }))}
            />
          </Row>
          {prefs.unlockMethod === 'pin' && (
            <form
              className="flex flex-wrap items-end gap-3"
              onSubmit={(e) => {
                e.preventDefault();
                if (!/^\d{4}$/.test(pin)) return;
                set('unlockPin', pin);
                toast(t('settings.pinSaved'));
              }}
            >
              <label className="flex flex-col gap-1 text-lg font-semibold">
                {t('settings.pin')}
                <input
                  type="password"
                  inputMode="numeric"
                  autoComplete="off"
                  maxLength={4}
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  className="tabular min-h-12 w-40 rounded-ui border-2 border-border-strong px-3 text-center text-2xl tracking-[0.4em]"
                  data-testid="settings-pin"
                />
              </label>
              <Button type="submit" variant="primary" size="lg" disabled={pin.length !== 4}>
                {t('settings.pinSave')}
              </Button>
            </form>
          )}
          <p className="text-base text-ink-muted">{t('settings.pinNote')}</p>
        </Card>
        <Card className="flex flex-col gap-4 p-6" data-testid="settings-help">
          <h2 className="text-2xl">{t('settings.help')}</h2>
          <ul className="flex flex-col gap-3">
            {HELP_ITEMS.map((item) => (
              <li key={item.id} className="flex flex-col gap-1">
                <ExternalLink href={HELP_LINKS[item.id]} className="inline-flex min-h-12 items-center gap-2 self-start text-xl font-bold text-accent underline underline-offset-4">
                  {t(item.label)}
                  <ExternalLinkIcon aria-hidden className="size-5" />
                </ExternalLink>
                <span className="text-lg text-ink-muted">{t(item.desc)}</span>
              </li>
            ))}
          </ul>
        </Card>
        <Card className="flex flex-col gap-4 p-6">
          <h2 className="text-2xl">{t('settings.shortcuts')}</h2>
          <ShortcutTable />
        </Card>
        <Card className="flex flex-col gap-4 p-6">
          <h2 className="text-2xl">{t('settings.data')}</h2>
          <Button
            variant="danger"
            size="lg"
            className="self-start"
            onClick={() => setConfirmClear(true)}
          >
            {t('settings.clear')}
          </Button>
          <ConfirmDialog
            open={confirmClear}
            title={t('settings.clear')}
            body={t('settings.clearConfirm')}
            confirmLabel={t('common.confirm')}
            cancelLabel={t('common.cancel')}
            onConfirm={() => {
              clearAllData();
              setPin('');
              setConfirmClear(false);
              toast(t('settings.cleared'));
            }}
            onCancel={() => setConfirmClear(false)}
          />
        </Card>
        <Card className="flex flex-col gap-2 p-6">
          <h2 className="text-2xl">{t('settings.info')}</h2>
          <p className="tabular text-lg">{t('settings.version', { v: version })}</p>
          <h3 className="mt-2 text-xl">{t('settings.licenses')}</h3>
          <p className="text-lg">{t('settings.license.pretendard')}</p>
          <p className="text-lg">{t('settings.license.lucide')}</p>
        </Card>
      </main>
    </>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <span className="text-lg font-semibold">{label}</span>
      {children}
    </div>
  );
}
