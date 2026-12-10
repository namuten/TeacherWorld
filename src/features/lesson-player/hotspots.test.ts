import { describe, expect, it } from 'vitest';
import { anchorArea, placeMarkers, type Callout, type Rect } from './hotspots';

const m = 56;
const bounds: Rect = { left: 320, top: 90, right: 1910, bottom: 830 };
const overlaps = (a: Rect, b: Rect) => Math.min(a.right, b.right) > Math.max(a.left, b.left) && Math.min(a.bottom, b.bottom) > Math.max(a.top, b.top);
const inside = (r: Rect, b: Rect) => r.left >= b.left && r.right <= b.right && r.top >= b.top && r.bottom <= b.bottom;

// Ant at 100% in presentation (QA #2 case): head, thorax, abdomen, antennae, eyes, legs.
const ant = [
  { ax: 1260, ay: 470, w: m + 120 },
  { ax: 1140, ay: 480, w: m + 120 },
  { ax: 920, ay: 470, w: m + 90 },
  { ax: 1380, ay: 330, w: m + 150 },
  { ax: 1290, ay: 480, w: m + 120 },
  { ax: 1125, ay: 515, w: m + 120 },
];

describe('placeMarkers (callouts)', () => {
  const out = placeMarkers(ant, { m, bounds, avoid: anchorArea(ant, m * 0.6), dot: 10 }) as Callout[];

  it('keeps every button inside the safe area and off every other button and anchor dot', () => {
    for (const [i, c] of out.entries()) {
      expect(inside(c.box, bounds)).toBe(true);
      for (const [j, d] of out.entries()) if (i !== j) expect(overlaps(c.box, d.box)).toBe(false);
      for (const a of ant) expect(overlaps(c.box, { left: a.ax - 10, top: a.ay - 10, right: a.ax + 10, bottom: a.ay + 10 })).toBe(false);
    }
  });

  it('gives every displaced button a leader line that ends exactly at its anchor', () => {
    for (const [i, c] of out.entries()) {
      const a = ant[i]!;
      const dist = Math.hypot(c.cx - a.ax, c.cy - a.ay);
      if (dist > m / 2 + 10 + 4 + 2) {
        expect(c.leader).not.toBeNull();
        expect(c.leader!.x2).toBe(a.ax);
        expect(c.leader!.y2).toBe(a.ay);
        // The line starts on the circle's edge, pointing at the anchor.
        expect(Math.hypot(c.leader!.x1 - c.cx, c.leader!.y1 - c.cy)).toBeCloseTo(m / 2, 5);
      }
    }
  });

  it('no leader line runs under another button', () => {
    for (const [i, c] of out.entries()) {
      if (!c.leader) continue;
      for (const [j, d] of out.entries()) {
        if (i === j) continue;
        for (let k = 1; k < 24; k++) {
          const x = c.leader.x1 + ((c.leader.x2 - c.leader.x1) * k) / 24;
          const y = c.leader.y1 + ((c.leader.y2 - c.leader.y1) * k) / 24;
          expect(x > d.box.left && x < d.box.right && y > d.box.top && y < d.box.bottom).toBe(false);
        }
      }
    }
  });

  it('no leader passes within 30px of another part\'s dot (thorax leader vs the leg dot)', () => {
    for (const [i, c] of out.entries()) {
      if (!c.leader) continue;
      const own = ant[i]!;
      for (const o of ant) {
        if (o === own || Math.hypot(o.ax - own.ax, o.ay - own.ay) <= 24) continue;
        const { x1, y1, x2, y2 } = c.leader;
        const t = Math.max(0, Math.min(1, ((o.ax - x1) * (x2 - x1) + (o.ay - y1) * (y2 - y1)) / ((x2 - x1) ** 2 + (y2 - y1) ** 2)));
        expect(Math.hypot(o.ax - (x1 + t * (x2 - x1)), o.ay - (y1 + t * (y2 - y1)))).toBeGreaterThanOrEqual(30);
      }
    }
  });

  it('a leader never heads toward a neighbouring part (thorax leader vs the leg dot just below)', () => {
    const items = [
      { ax: 1135, ay: 478, w: m + 120 }, // thorax
      { ax: 1138, ay: 493, w: m + 120 }, // legs, on the leg base right under the thorax
    ];
    const [thorax, legs] = placeMarkers(items, { m, bounds, avoid: { left: 800, top: 300, right: 1460, bottom: 700 } }) as Callout[];
    const dir = (c: Callout, a: { ax: number; ay: number }, o: { ax: number; ay: number }) => {
      const len = Math.hypot(c.cx - a.ax, c.cy - a.ay) * Math.hypot(o.ax - a.ax, o.ay - a.ay);
      return ((c.cx - a.ax) * (o.ax - a.ax) + (c.cy - a.ay) * (o.ay - a.ay)) / len;
    };
    expect(dir(thorax!, items[0]!, items[1]!)).toBeLessThanOrEqual(Math.cos((50 * Math.PI) / 180));
    expect(dir(legs!, items[1]!, items[0]!)).toBeLessThanOrEqual(Math.cos((50 * Math.PI) / 180));
  });

  it('prefers slots off the specimen area when there is room', () => {
    expect(out.filter((c) => c.onSpecimen)).toHaveLength(0);
  });

  it('a button next to its dot has no leader; pills extend away from the anchor', () => {
    const [c] = placeMarkers([{ ax: 500, ay: 400, w: m }], { m, bounds, avoid: null }) as Callout[];
    expect(c!.leader).toBeNull();
    const [west] = placeMarkers([{ ax: 1890, ay: 400, w: m + 200 }], { m, bounds, avoid: null }) as Callout[];
    expect(west!.side).toBe('left');
    expect(west!.box.right).toBeLessThanOrEqual(1890);
  });

  it('passes hidden anchors through and is deterministic (orbit back → same layout)', () => {
    const items = [null, ...ant];
    const a = placeMarkers(items, { m, bounds, avoid: anchorArea(items, 30) });
    const b = placeMarkers(items, { m, bounds, avoid: anchorArea(items, 30) });
    expect(a[0]).toBeNull();
    expect(a).toEqual(b);
  });

  it('never leaves the safe area, even when the anchor is under the caption', () => {
    const [c] = placeMarkers([{ ax: 1000, ay: 1000, w: m + 100 }], { m, bounds, avoid: null }) as Callout[];
    expect(inside(c!.box, bounds)).toBe(true);
    expect(c!.leader).not.toBeNull();
    expect([c!.leader!.x2, c!.leader!.y2]).toEqual([1000, 1000]);
  });
});

describe('placeMarkers at 150% (Stage 5 recheck minor: crossings)', () => {
  const m150 = 84;
  const segsCross = (a: NonNullable<Callout['leader']>, b: NonNullable<Callout['leader']>) => {
    const o = (px: number, py: number, qx: number, qy: number, rx: number, ry: number) => (qx - px) * (ry - py) - (qy - py) * (rx - px);
    return (
      o(b.x1, b.y1, b.x2, b.y2, a.x1, a.y1) * o(b.x1, b.y1, b.x2, b.y2, a.x2, a.y2) < 0 &&
      o(a.x1, a.y1, a.x2, a.y2, b.x1, b.y1) * o(a.x1, a.y1, a.x2, a.y2, b.x2, b.y2) < 0
    );
  };
  const distToLeader = (l: NonNullable<Callout['leader']>, px: number, py: number) => {
    const dx = l.x2 - l.x1;
    const dy = l.y2 - l.y1;
    const t = Math.max(0, Math.min(1, ((px - l.x1) * dx + (py - l.y1) * dy) / (dx * dx + dy * dy)));
    return Math.hypot(px - (l.x1 + t * dx), py - (l.y1 + t * dy));
  };
  // Ant at 150%, compact (number-only) buttons: abdomen, thorax, head, antennae, eyes, legs.
  const ant150 = [
    { ax: 1026, ay: 430, w: m150 },
    { ax: 1205, ay: 433, w: m150 },
    { ax: 1311, ay: 425, w: m150 },
    { ax: 1353, ay: 372, w: m150 },
    { ax: 1330, ay: 425, w: m150 },
    { ax: 1208, ay: 447, w: m150 },
  ];
  const avoid: Rect = { left: 930, top: 290, right: 1475, bottom: 610 };
  // Spider at 150% (side-right): abdomen, cephalothorax, legs, pedipalps.
  const spider150 = [
    { ax: 1300, ay: 398, w: m150 },
    { ax: 1130, ay: 414, w: m150 },
    { ax: 1105, ay: 412, w: m150 },
    { ax: 1055, ay: 432, w: m150 },
  ];
  const spiderAvoid: Rect = { left: 960, top: 300, right: 1480, bottom: 610 };

  it.each([
    ['ant, normal panel', ant150, avoid, 712],
    ['ant, tall detail panel', ant150, avoid, 631],
    ['spider, normal panel', spider150, spiderAvoid, 712],
    ['spider, tall detail panel', spider150, spiderAvoid, 631],
  ] as const)('%s: no two leaders cross', (_name, items, area, bottom) => {
    const out = placeMarkers(items, { m: m150, bounds: { left: 469, top: 126, right: 1904, bottom }, avoid: area, dot: 10 }) as Callout[];
    const leaders = out.map((c) => c.leader).filter((l): l is NonNullable<Callout['leader']> => !!l);
    for (let i = 0; i < leaders.length; i++) for (let j = i + 1; j < leaders.length; j++) expect(segsCross(leaders[i]!, leaders[j]!)).toBe(false);
  });

  it('with a tall detail panel, no leader runs over another part\'s dot (leg leader vs the thorax dot 14px above)', () => {
    const out = placeMarkers(ant150, { m: m150, bounds: { left: 469, top: 126, right: 1904, bottom: 631 }, avoid, dot: 10 }) as Callout[];
    for (const [i, c] of out.entries()) {
      if (!c.leader) continue;
      for (const [j, o] of ant150.entries()) {
        if (i === j || Math.hypot(o.ax - ant150[i]!.ax, o.ay - ant150[i]!.ay) < 12) continue;
        expect(distToLeader(c.leader, o.ax, o.ay)).toBeGreaterThanOrEqual(12);
      }
    }
  });

  it('stays deterministic with the crossing costs', () => {
    const opts = { m: m150, bounds: { left: 469, top: 126, right: 1904, bottom: 631 }, avoid, dot: 10 };
    expect(placeMarkers(ant150, opts)).toEqual(placeMarkers(ant150, opts));
  });
});

describe('placeMarkers: own dot is a hard obstacle (Stage 6, Firefox 150%)', () => {
  it('never covers its own dot, even in a crowded cluster where every clean slot is costly', () => {
    const big = 84; // 150% presentation
    // Ten parts packed into ~280×130 px (found by search: the old layout put a button over its own dot here).
    const pts = [[435, 268], [483, 285], [655, 356], [698, 273], [666, 308], [574, 226], [592, 305], [448, 254], [423, 234], [515, 261]] as const;
    const items = pts.map(([ax, ay]) => ({ ax, ay, w: big }));
    const opts = { m: big, bounds: { left: 300, top: 90, right: 1340, bottom: 520 }, avoid: { left: 520, top: 200, right: 1000, bottom: 470 }, dot: 10 };
    const out = placeMarkers(items, opts) as Callout[];
    for (const [i, c] of out.entries()) {
      const a = items[i]!;
      expect(overlaps(c.box, { left: a.ax - 10, top: a.ay - 10, right: a.ax + 10, bottom: a.ay + 10 })).toBe(false);
    }
    expect(placeMarkers(items, opts)).toEqual(out);
  });
});

describe('placeMarkers hysteresis (prev)', () => {
  const m = 56;
  const bounds: Rect = { left: 0, top: 0, right: 1400, bottom: 800 };
  it('keeps the previous slot when a new one is only marginally better (no flip-flop while the camera settles)', () => {
    const first = placeMarkers([{ ax: 700, ay: 400, w: m }], { m, bounds, avoid: null }) as Callout[];
    // Nudge the anchor; without `prev` the best slot is the same ring/direction anyway, so force a near-tie:
    // a wall right of the first slot makes that slot slightly worse, but within the hold bonus.
    const wall = { left: first[0]!.box.right - 4, top: 0, right: first[0]!.box.right + 200, bottom: 800 };
    const free = placeMarkers([{ ax: 700, ay: 400, w: m }], { m, bounds, avoid: wall }) as Callout[];
    const held = placeMarkers([{ ax: 700, ay: 400, w: m }], { m, bounds, avoid: null, prev: first }) as Callout[];
    expect(held[0]!.slot).toEqual(first[0]!.slot);
    // …and a clearly better slot still wins over the held one (the wall costs far more than the bonus).
    const moved = placeMarkers([{ ax: 700, ay: 400, w: m }], { m, bounds, avoid: wall, prev: first }) as Callout[];
    expect(moved[0]!.slot).toEqual(free[0]!.slot);
    expect(moved[0]!.slot).not.toEqual(first[0]!.slot);
  });

  it('is deterministic for the same inputs including prev', () => {
    const items = [{ ax: 500, ay: 300, w: m + 100 }, { ax: 520, ay: 320, w: m + 80 }];
    const prev = placeMarkers(items, { m, bounds, avoid: null });
    expect(placeMarkers(items, { m, bounds, avoid: null, prev })).toEqual(placeMarkers(items, { m, bounds, avoid: null, prev }));
  });
});
