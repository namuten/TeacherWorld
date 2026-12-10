import { useEffect } from 'react';
import { cn } from './cn';
import { useToastStore, type ToastItem } from './toast-store';

function ToastRow({ item }: { item: ToastItem }) {
  const dismiss = useToastStore((s) => s.dismiss);
  useEffect(() => {
    const h = setTimeout(() => dismiss(item.id), 3500);
    return () => clearTimeout(h);
  }, [item.id, dismiss]);
  return <div className="rounded-ui bg-neutral-900 px-5 py-3 text-lg font-semibold text-white present:text-2xl shadow-lg">{item.text}</div>;
}

/** Mount once in the app shell. */
export function ToastViewport({ className }: { className?: string }) {
  const items = useToastStore((s) => s.items);
  return (
    <div aria-live="polite" role="status" className={cn('pointer-events-none fixed inset-x-0 top-20 z-60 flex flex-col items-center gap-2', className)}>
      {items.map((i) => (
        <ToastRow key={i.id} item={i} />
      ))}
    </div>
  );
}
