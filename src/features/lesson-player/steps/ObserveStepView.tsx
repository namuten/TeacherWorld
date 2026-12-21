import type { ObserveStep } from '@/contracts';
import { getCatalogForLab, partName } from '@/content-loader';
import { RichText, t } from '@/ui';
import { Media } from '../../shared/Media';
import { usePlayer, useText } from '../player-context';
import { useTypeScale } from '../type-scale';
import { PredictionView } from './PredictionView';
import { HotspotDetail, HotspotList } from './HotspotPanel';
import { stepCookingModel, stepSpecimen } from '../hotspots';
import { Section, StepFrame } from './StepFrame';

export function ObserveStepView({ step }: { step: ObserveStep }) {
  const { index, labId, band } = usePlayer();
  const tx = useText();
  const ts = useTypeScale();
  const catalog = getCatalogForLab(index, labId);
  const subject = step.subject;
  return (
    <StepFrame>
      {subject.type === 'parts' && (
        <Section title={t('player.parts')}>
          <ul className="flex flex-wrap gap-3">
            {subject.partIds.map((id) => (
              <li key={id} className={`rounded-ui bg-surface px-5 py-3 font-bold shadow-sm ${ts.body}`}>
                {catalog ? partName(index, catalog.catalogId, id, band) : id}
              </li>
            ))}
          </ul>
        </Section>
      )}
      {subject.type === 'media' && subject.media.map((m) => <Media key={m.id} media={m} className="max-h-[45vh] w-auto rounded-card" />)}
      {subject.type === 'model' && (
        <>
          {/* A 3D specimen or cooking scene renders above this view (PlayerPage); other models stay a media card. */}
          {!stepSpecimen(step) && !stepCookingModel(step) && <Media media={subject.model} className="max-h-[45vh] w-auto rounded-card" />}
          <HotspotList />
          {!stepSpecimen(step) && !stepCookingModel(step) && <HotspotDetail />}
        </>
      )}
      {/* subject.type === 'assembly' (CR-12): the 3D workspace renders above this view (PlayerPage). */}
      {step.prompts.length > 0 && (
        <Section title={t('player.prompts')}>
          <ul className={`flex list-disc flex-col gap-2 pl-8 ${ts.body}`}>
            {step.prompts.map((p, i) => (
              <li key={i}>
                <RichText text={tx(p)} />
              </li>
            ))}
          </ul>
        </Section>
      )}
      {step.prediction && <PredictionView prediction={step.prediction} />}
    </StepFrame>
  );
}
