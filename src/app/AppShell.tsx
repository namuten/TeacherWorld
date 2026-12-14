import { Suspense } from 'react';
import { Outlet } from 'react-router';
import { LiveRegion, Spinner, ToastViewport, t } from '@/ui';
import { useDocumentPrefs } from '@/features';

export function PageFallback() {
  return (
    <div className="grid min-h-dvh place-items-center">
      <Spinner label={t('app.loading')} />
    </div>
  );
}

/** Root layout: prefs → <html> attributes, shared live region + toasts, small-screen notice. */
export function AppShell() {
  useDocumentPrefs();
  return (
    <>
      <div className="hidden min-h-dvh flex-col items-center justify-center gap-3 p-6 text-center max-md:flex">
        <p className="text-2xl font-bold">{t('small.title')}</p>
        <p className="text-ink-muted">{t('small.body')}</p>
      </div>
      <div className="max-md:hidden">
        <Suspense fallback={<PageFallback />}>
          <Outlet />
        </Suspense>
      </div>
      <LiveRegion />
      <ToastViewport />
    </>
  );
}

/**
 * Root for student pages opened at home on a phone (the review webtoon): same prefs, live region and
 * toasts as AppShell, but no small-screen notice — these pages are built mobile first.
 */
export function StudentShell() {
  useDocumentPrefs();
  return (
    <>
      <Suspense fallback={<PageFallback />}>
        <Outlet />
      </Suspense>
      <LiveRegion />
      <ToastViewport />
    </>
  );
}
