import { Suspense, useState } from 'react';
import { Outlet } from 'react-router';
import { LiveRegion, Spinner, ToastViewport, t } from '@/ui';
import { PhoneReviewHub, useDocumentPrefs, useIsPhone } from '@/features';

export function PageFallback() {
  return (
    <div className="grid min-h-dvh place-items-center">
      <Spinner label={t('app.loading')} />
    </div>
  );
}

/**
 * Root layout: prefs → <html> attributes, shared live region + toasts. A page opened on a phone-width
 * viewport never mounts the teacher screens (no player, no 3D); students get the review hub instead.
 * Once the teacher screens have mounted, a narrowing window only hides them, so a lesson in progress
 * (assembly, lock mode) survives Snap, zoom or split view and comes back as it was.
 */
export function AppShell() {
  useDocumentPrefs();
  const isPhone = useIsPhone();
  const [outletMounted, setOutletMounted] = useState(!isPhone);
  if (!isPhone && !outletMounted) setOutletMounted(true);
  return (
    <>
      {isPhone && <PhoneReviewHub />}
      {outletMounted && (
        <div hidden={isPhone}>
          <Suspense fallback={<PageFallback />}>
            <Outlet />
          </Suspense>
        </div>
      )}
      <LiveRegion />
      <ToastViewport />
    </>
  );
}

/**
 * Root for student pages opened at home on a phone (the review webtoon): same prefs, live region and
 * toasts as AppShell, but no phone switch — these pages are built mobile first.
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
