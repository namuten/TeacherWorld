import { Suspense } from 'react';
import { useSearchParams } from 'react-router';
import { getCatalogForLab } from '@/content-loader';
import { WorkspaceDemo } from '@/scene';
import { Spinner, StateMessage, t } from '@/ui';
import { useContent } from '../shared/content';

/** Dev/QA route #/dev/workspace (?perf=60 → perf scene with FPS readout). A01's WorkspaceDemo. */
export default function WorkspaceDemoPage() {
  const index = useContent();
  const [params] = useSearchParams();
  const catalog = getCatalogForLab(index, 'making');
  const perf = Number(params.get('perf'));
  if (!catalog) return <StateMessage title={t('workspace.unavailable')} />;
  return (
    <div className="h-dvh">
      <Suspense fallback={<div className="grid h-full place-items-center"><Spinner label={t('workspace.loading')} /></div>}>
        <WorkspaceDemo catalog={catalog} {...(Number.isFinite(perf) && perf > 0 ? { perfParts: perf } : {})} />
      </Suspense>
    </div>
  );
}
