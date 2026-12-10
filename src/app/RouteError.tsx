import { isRouteErrorResponse, Link, useRouteError } from 'react-router';
import { StateMessage, buttonClasses, t } from '@/ui';

export function RouteError() {
  const error = useRouteError();
  const notFound = isRouteErrorResponse(error) && error.status === 404;
  if (!notFound) console.error(error);
  return (
    <main className="grid min-h-dvh place-items-center">
      <StateMessage
        tone={notFound ? 'neutral' : 'danger'}
        title={notFound ? t('error.notFound') : t('error.title')}
        body={notFound ? t('error.notFoundBody') : t('error.body')}
        action={
          <Link to="/" className={buttonClasses('primary', 'lg')}>
            {t('nav.home')}
          </Link>
        }
      />
    </main>
  );
}

export function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center">
      <StateMessage
        title={t('error.notFound')}
        body={t('error.notFoundBody')}
        action={
          <Link to="/" className={buttonClasses('primary', 'lg')}>
            {t('nav.home')}
          </Link>
        }
      />
    </main>
  );
}
