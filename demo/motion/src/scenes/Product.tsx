import React from 'react';
import { interpolate, useCurrentFrame } from 'remotion';
import { c, font } from '../theme';
import { FPS, pop, prog, scene, sec, srcToScene } from '../lib';
import { Chapter, Fade, Lines, Paper, Screen, Sfx, Tag, useCount } from '../ui';

/* Card layout: copy on the left, recording on the right (aspect 0.9375). */
const CARD = { x: 900, y: 60, width: 900, height: 960 };

const Fact: React.FC<{ at: number; big: React.ReactNode; label: React.ReactNode; tone?: string }> = ({ at, big, label, tone }) => (
  <Fade at={at} style={{ display: 'flex', alignItems: 'baseline', gap: 22, padding: '18px 0', borderTop: `1.5px solid ${c.rule}` }}>
    <span style={{ fontFamily: font.serif, fontSize: 70, lineHeight: 1, minWidth: 120, color: tone ?? c.ink }}>{big}</span>
    <span style={{ fontSize: 28, lineHeight: 1.3, color: c.inkSoft }}>{label}</span>
  </Fade>
);

/* ------------------------------------------------------------------ 01 panel */

export const Panel: React.FC = () => {
  const sc = scene('panel');
  const arrive = srcToScene(sc, '01-panel', 52.6);
  return (
    <Paper>
      <Chapter n="01" title="Inside every Jira work item" x={200} y={44} />
      <Screen
        sc={sc}
        x={200}
        y={100}
        width={1520}
        height={950}
        cam={[
          { t: 0, r: { x: 0, y: 0, w: 1440 } },
          { t: 4.8, r: { x: 0, y: 0, w: 1440 } },
          { t: 7.2, r: { x: 300, y: 50, w: 760 } },
          { t: arrive - 0.6, r: { x: 300, y: 50, w: 760 } },
          { t: arrive + 0.6, r: { x: 322, y: 70, w: 660 } },
        ]}
        callouts={[{ from: arrive + 0.15, to: 99, rect: { x: 352, y: 98, w: 640, h: 134 }, label: 'Risk score — computed live' }]}
      />
      <Sfx at={arrive + 0.2} name="pop" volume={0.4} />
    </Paper>
  );
};

/* ------------------------------------------------------------------ 02 score */

type Row = { label: string; v: number; tone?: 'base' | 'good' | 'total' };
const ROWS: Row[] = [
  { label: 'Baseline', v: 10, tone: 'base' },
  { label: '9 related incidents & bugs in history', v: 24 },
  { label: 'Data / schema change', v: 12 },
  { label: 'Security / auth / money', v: 12 },
  { label: 'Change record (System Change)', v: 8 },
  { label: '4 related postmortems in Confluence', v: 8 },
  { label: '2 open high-priority defects', v: 8 },
  { label: 'Priority: Medium', v: 5 },
  { label: 'Late-week change (Fri–Sun, UTC)', v: 5 },
  { label: 'Runbook coverage found', v: -8, tone: 'good' },
];

export const Score: React.FC = () => {
  const frame = useCurrentFrame();
  const sc = scene('score');
  const s = sc.sentences.map((x) => x.start);
  const rowAt = [s[1] + 0.2, s[2] + 0.05, s[2] + 1.45, s[2] + 2.55, s[2] + 3.15, s[2] + 3.4, s[2] + 3.65, s[2] + 3.9, s[2] + 4.15, s[3] + 1.55];
  const totalAt = s[4] + 0.1;
  const n = useCount(0, 84, 0.5, s[0] + 1.3);
  const crit = pop(frame, s[0] + 1.25, FPS, 12);
  const TRACK_X = 1330;
  const TRACK_W = 380;
  const px = (v: number) => (v / 100) * TRACK_W;
  let cum = 0;
  const rows = ROWS.map((r, i) => {
    const start = r.v < 0 ? cum + r.v : cum;
    cum += r.v;
    return { ...r, start, at: rowAt[i] };
  });
  const shown = rows.filter((r) => frame >= sec(r.at));
  const running = shown.length ? shown.reduce((a, r) => a + r.v, 0) : 0;
  const marker = interpolate(frame, [sec(rowAt[0]), sec(rowAt[0] + 0.3)], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const totalP = pop(frame, totalAt, FPS, 14);
  const swap = prog(frame, s[4] - 0.3, s[4] + 0.3);

  return (
    <Paper>
      <Chapter n="02" title="The score, explained" />
      <div style={{ position: 'absolute', left: 120, top: 210 }}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 16 }}>
          <span style={{ fontFamily: font.serif, fontSize: 330, lineHeight: 0.85, letterSpacing: -10 }}>{n}</span>
          <span style={{ fontFamily: font.mono, fontSize: 44, color: c.muted }}>/100</span>
        </div>
        <div style={{ marginTop: 34, transform: `scale(${0.6 + 0.4 * crit})`, transformOrigin: 'left center', opacity: crit }}>
          <Tag tone="red" size={32}>Critical</Tag>
        </div>
        <div style={{ position: 'absolute', top: 470, width: 640 }}>
          <div style={{ opacity: 1 - swap }}>
            <Lines at={s[1] - 0.05} size={64} lines={['It shows', <i key="w">its work.</i>]} />
          </div>
          <div style={{ position: 'absolute', top: 0, opacity: swap }}>
            <Lines at={s[4] - 0.05} size={64} lines={['No black box.', <i key="a">Just arithmetic.</i>]} />
          </div>
        </div>
      </div>

      {/* waterfall */}
      <div style={{ position: 'absolute', left: 860, top: 150, width: 940 }}>
        <Fade at={rowAt[0] - 0.3} style={{ position: 'relative', height: 40, fontFamily: font.mono, fontSize: 16, letterSpacing: 1.5, color: c.muted }}>
          {[0, 25, 50, 75, 100].map((v) => (
            <span key={v} style={{ position: 'absolute', left: TRACK_X - 860 + px(v) - 10 }}>{v}</span>
          ))}
          {[
            ['LOW', 0],
            ['MED', 25],
            ['HIGH', 50],
            ['CRIT', 75],
          ].map(([l, v]) => (
            <span key={l as string} style={{ position: 'absolute', top: 22, left: TRACK_X - 860 + px(v as number) + 8, color: l === 'CRIT' ? c.red : c.muted }}>{l}</span>
          ))}
        </Fade>
        {rows.map((r, i) => {
          const p = pop(frame, r.at, FPS, 16);
          const grow = prog(frame, r.at + 0.05, r.at + 0.5);
          const color = r.tone === 'base' ? c.muted : r.tone === 'good' ? c.green : c.red;
          return (
            <div key={r.label} style={{ position: 'relative', height: 64, borderTop: `1.5px solid ${c.rule}`, opacity: p, transform: `translateX(${(1 - p) * 30}px)` }}>
              <span style={{ position: 'absolute', left: 0, top: 17, fontSize: 25, color: r.tone === 'good' ? c.green : c.inkSoft, width: 450, whiteSpace: 'nowrap' }}>{r.label}</span>
              <div style={{ position: 'absolute', left: TRACK_X - 860, top: 30, width: TRACK_W, height: 4, background: c.paperDeep }} />
              <div
                style={{
                  position: 'absolute',
                  left: TRACK_X - 860 + px(r.v < 0 ? r.start + Math.abs(r.v) * (1 - grow) : r.start),
                  top: 20,
                  width: px(Math.abs(r.v)) * grow,
                  height: 24,
                  borderRadius: 4,
                  background: r.v < 0 ? 'transparent' : color,
                  border: r.v < 0 ? `2px dashed ${c.green}` : 'none',
                }}
              />
              <span style={{ position: 'absolute', right: 0, top: 16, fontFamily: font.mono, fontSize: 26, fontWeight: 600, color }}>
                {r.tone === 'base' ? r.v : r.v > 0 ? `+${r.v}` : `−${Math.abs(r.v)}`}
              </span>
            </div>
          );
        })}
        {/* total */}
        <div style={{ position: 'relative', height: 80, borderTop: `3px solid ${c.ink}`, opacity: totalP, transform: `translateY(${(1 - totalP) * 16}px)` }}>
          <span style={{ position: 'absolute', left: 0, top: 18, fontFamily: font.serif, fontSize: 44 }}>
            Risk score
          </span>
          <div style={{ position: 'absolute', left: TRACK_X - 860, top: 30, width: px(84), height: 24, borderRadius: 4, background: c.ink }} />
          <span style={{ position: 'absolute', right: 0, top: 14, fontFamily: font.mono, fontSize: 40, fontWeight: 600, color: c.red }}>84</span>
        </div>
        {/* running marker */}
        <div
          style={{
            position: 'absolute',
            top: 40,
            left: TRACK_X - 860 + px(running) - 1,
            width: 2.5,
            height: 64 * rows.length,
            background: c.ink,
            opacity: marker * (1 - totalP),
          }}
        />
      </div>
      {rows.map((r) => (
        <Sfx key={r.label} at={r.at} name="tick" volume={0.35} />
      ))}
      <Sfx at={totalAt} name="pop" volume={0.45} />
    </Paper>
  );
};

/* ------------------------------------------------------------------ 03 evidence */

export const Evidence: React.FC = () => {
  const sc = scene('evidence');
  const s = sc.sentences.map((x) => x.start);
  return (
    <Paper>
      <Chapter n="03" title="Evidence, not vibes" />
      <div style={{ position: 'absolute', left: 120, top: 200, width: 700 }}>
        <Lines at={0.3} size={96} lines={['Every point', <i key="p">links to proof.</i>]} />
        <div style={{ marginTop: 60 }}>
          <Fact at={s[0] + 0.6} big="9" label="signals, each with its evidence" />
          <Fact at={s[1] + 0.1} big="10" label="related Jira tickets from this project" />
          <Fact at={s[1] + 1.6} big="8" label="runbooks & postmortems found in Confluence" />
          <Fact at={s[2] + 0.4} big="10" label={<>step mitigation checklist — <b>required items first</b></>} tone={c.red} />
        </div>
      </div>
      <Screen
        sc={sc}
        {...CARD}
        cam={[
          { t: 0, r: { x: 335, y: 80, w: 640 } },
          { t: 3.4, r: { x: 335, y: 80, w: 640 } },
          { t: 4.6, r: { x: 330, y: 60, w: 690 } },
        ]}
        callouts={[{ from: 0.6, to: 3.2, rect: { x: 392, y: 342, w: 520, h: 160 }, label: 'Linked incidents', side: 'bottom' }]}
      />
      <Sfx at={0.6} name="pop" volume={0.4} />
    </Paper>
  );
};

/* ------------------------------------------------------------------ 04 subtasks */

const KEYS = ['ITO-9643', 'ITO-9644', 'ITO-9645', 'ITO-9646', 'ITO-9647', 'ITO-9648', 'ITO-9649'];

export const Subtasks: React.FC = () => {
  const frame = useCurrentFrame();
  const sc = scene('subtasks');
  const created = srcToScene(sc, '02-actions', 15.2);
  const skipped = srcToScene(sc, '02-actions', 30.2);
  const count = useCount(0, 7, created, created + 1.0);
  return (
    <Paper>
      <Chapter n="04" title="Mitigate in one click" />
      <div style={{ position: 'absolute', left: 120, top: 200, width: 700 }}>
        <Lines at={0.3} size={96} lines={['One click.', <i key="s">Seven sub-tasks.</i>]} />
        <Fade at={created} style={{ marginTop: 70, display: 'flex', alignItems: 'center', gap: 30 }}>
          <span style={{ fontFamily: font.serif, fontSize: 200, lineHeight: 0.8 }}>{count}</span>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, width: 440 }}>
            {KEYS.map((k, i) => {
              const p = pop(frame, created + 0.15 * i, FPS, 16);
              return (
                <span key={k} style={{ opacity: p, transform: `translateY(${(1 - p) * 12}px)`, fontFamily: font.mono, fontSize: 20, padding: '6px 10px', borderRadius: 6, border: `1.5px solid ${c.ink}` }}>
                  {k}
                </span>
              );
            })}
          </div>
        </Fade>
        <Fade at={skipped + 0.2} style={{ marginTop: 50, display: 'flex', alignItems: 'baseline', gap: 22, paddingTop: 24, borderTop: `1.5px solid ${c.rule}` }}>
          <span style={{ fontFamily: font.serif, fontSize: 80, lineHeight: 1, color: c.green }}>0</span>
          <span style={{ fontSize: 28, color: c.inkSoft }}>duplicates on the second click — existing sub-tasks are detected and skipped</span>
        </Fade>
      </div>
      <Screen
        sc={sc}
        {...CARD}
        cam={[{ t: 0, r: { x: 340, y: 187, w: 668 } }]}
        callouts={[
          { from: 0.15, to: 1.5, rect: { x: 360, y: 399, w: 242, h: 20 }, label: 'Only required items', side: 'top' },
          { from: 1.45, to: 2.8, rect: { x: 356, y: 522, w: 313, h: 31 }, label: 'One click', side: 'top' },
          { from: created + 0.1, to: skipped - 0.6, rect: { x: 356, y: 563, w: 644, h: 295 }, tone: 'red' },
          { from: skipped + 0.1, to: 99, rect: { x: 356, y: 563, w: 644, h: 78 }, label: 'Nothing duplicated', side: 'bottom', tone: 'green' },
        ]}
      />
      <Sfx at={1.45} name="tick" volume={0.5} />
      <Sfx at={created + 0.1} name="pop" volume={0.45} />
      <Sfx at={skipped + 0.1} name="pop" volume={0.45} />
    </Paper>
  );
};

/* ------------------------------------------------------------------ 05 audit */

const RECORDED = ['Score', 'Decision', 'Signals', 'Evidence links', 'Mitigation plan'];

export const Audit: React.FC = () => {
  const frame = useCurrentFrame();
  const sc = scene('audit');
  const s = sc.sentences.map((x) => x.start);
  const posted = srcToScene(sc, '03-comment', 14.6);
  const comment = srcToScene(sc, '03-comment', 31.3);
  const s1 = sc.sentences[1];
  return (
    <Paper>
      <Chapter n="05" title="Put the decision on record" />
      <div style={{ position: 'absolute', left: 120, top: 200, width: 700 }}>
        <Lines at={0.3} size={96} lines={['The decision,', <i key="r">on the record.</i>]} />
        <div style={{ marginTop: 60 }}>
          {RECORDED.map((label, i) => {
            const at = s1.start + 0.9 + (i * (s1.duration - 0.6)) / RECORDED.length;
            const p = pop(frame, at, FPS, 15);
            return (
              <div key={label} style={{ display: 'flex', alignItems: 'center', gap: 20, padding: '13px 0', borderTop: `1.5px solid ${c.rule}`, opacity: 0.25 + 0.75 * p }}>
                <span style={{ width: 34, height: 34, borderRadius: 8, background: p > 0.5 ? c.ink : 'transparent', border: `2px solid ${c.ink}`, color: c.paper, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22, transform: `scale(${0.8 + 0.2 * p})` }}>
                  {p > 0.5 ? '✓' : ''}
                </span>
                <span style={{ fontSize: 32 }}>{label}</span>
              </div>
            );
          })}
        </div>
        <Fade at={s[2] + 0.2} style={{ marginTop: 34, fontFamily: font.serif, fontSize: 44, lineHeight: 1.15, color: c.inkSoft }}>
          <i>Why it shipped — or why it didn’t.</i>
        </Fade>
      </div>
      <Screen
        sc={sc}
        {...CARD}
        cam={[
          { t: 0, r: { x: 340, y: 187, w: 668 } },
          { t: comment - 0.02, r: { x: 340, y: 187, w: 668 } },
          { t: comment, r: { x: 345, y: 90, w: 660 } },
        ]}
        callouts={[
          { from: 0.15, to: 2.55, rect: { x: 356, y: 460, w: 644, h: 53 }, label: 'Decision note', side: 'top' },
          { from: posted, to: comment - 0.4, rect: { x: 356, y: 563, w: 644, h: 78 }, label: 'Posted to ITO-9642', side: 'bottom', tone: 'green' },
        ]}
      />
      {RECORDED.map((label, i) => (
        <Sfx key={label} at={s1.start + 0.9 + (i * (s1.duration - 0.6)) / RECORDED.length} name="tick" volume={0.3} />
      ))}
      <Sfx at={posted} name="pop" volume={0.45} />
    </Paper>
  );
};
