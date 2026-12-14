// @vitest-environment jsdom
/** Webtoon layer popup: title + 닫기 header, the shared strip, zoom inside, Esc closes only the topmost layer. */
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import type { Lesson } from '@/contracts';
import { getLesson, loadBundledContent } from '@/content-loader';
import { WebtoonDialog } from './WebtoonDialog';

const index = loadBundledContent().index;
const gear = getLesson(index, 'making/gear-spinner-01') as Lesson;

function Harness({ lesson }: { lesson: Lesson }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        열기
      </button>
      <WebtoonDialog lesson={lesson} open={open} onClose={() => setOpen(false)} />
    </>
  );
}
const esc = (el: Element) => fireEvent(el, new Event('cancel', { cancelable: true }));
const popup = () => screen.getByRole('dialog', { name: '세 번째 톱니바퀴의 비밀' });
afterEach(cleanup);

describe('WebtoonDialog', () => {
  it('opens with the webtoon title, all pages and the credit, and closes on 닫기', () => {
    render(<Harness lesson={gear} />);
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '열기' }));
    const dialog = popup();
    expect(within(dialog).getByRole('heading', { name: '세 번째 톱니바퀴의 비밀' })).toBeInTheDocument();
    expect(within(dialog).getAllByRole('button', { name: /^\d+쪽$/ })).toHaveLength(5);
    expect(within(dialog).getByText('그림: AI 도구로 제작')).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: '닫기' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('closes on Escape', () => {
    render(<Harness lesson={gear} />);
    fireEvent.click(screen.getByRole('button', { name: '열기' }));
    esc(popup());
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('zooms a page inside the popup; Escape on the zoom closes only the zoom', () => {
    render(<Harness lesson={gear} />);
    fireEvent.click(screen.getByRole('button', { name: '열기' }));
    fireEvent.click(within(popup()).getByRole('button', { name: '3쪽' }));
    const zoom = screen.getByRole('dialog', { name: '3쪽' });
    expect(within(zoom).getByRole('img')).toHaveAttribute('alt', gear.webtoon?.pages[2]?.alt?.ko);
    esc(zoom);
    expect(screen.queryByRole('dialog', { name: '3쪽' })).toBeNull();
    expect(popup()).toBeInTheDocument();
    // Closing the zoom with its button also leaves the popup open.
    fireEvent.click(within(popup()).getByRole('button', { name: '1쪽' }));
    fireEvent.click(within(screen.getByRole('dialog', { name: '1쪽' })).getByRole('button', { name: '닫기' }));
    expect(screen.queryByRole('dialog', { name: '1쪽' })).toBeNull();
    expect(popup()).toBeInTheDocument();
  });
});
