import { useAnnounceStore } from './announce-store';

/** Mount once in the app shell. */
export function LiveRegion() {
  const message = useAnnounceStore((s) => s.message);
  const nonce = useAnnounceStore((s) => s.nonce);
  return (
    <div aria-live="polite" aria-atomic="true" className="sr-only">
      <span key={nonce}>{message}</span>
    </div>
  );
}
