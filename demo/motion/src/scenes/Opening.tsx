import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { c, font } from '../theme';
import { FPS, easeOut, pop, prog, scene, sec } from '../lib';
import { Fade, Lines, Paper, Sfx } from '../ui';

/* Real items from the demo site's history (ITO project + Confluence). */
const TICKETS = [
  { key: 'ITO-9592', title: 'Billing system is sending duplicate bills to customers', status: 'Open', rot: -2.2 },
  { key: 'ITO-9590', title: 'Payments are getting rejected', status: 'Completed', rot: 1.6 },
  { key: 'ITO-9632', title: 'High CPU usage detected on payment-processing service in production', status: 'Open', rot: -0.8 },
];
const DOCS = [
  { title: 'billing system is slow — postmortem report', rot: 2.4 },
  { title: 'PIR — Billing Outage Postmortem', rot: -1.4 },
];

const Ticket: React.FC<{ t: (typeof TICKETS)[number]; at: number; i: number; dim: number }> = ({ t, at, i, dim }) => {
  const frame = useCurrentFrame();
  const p = pop(frame, at, FPS, 16);
  return (
    <div
      style={{
        position: 'absolute',
        left: 0,
        top: [0, 190, 340][i],
        width: 760,
        padding: '26px 30px',
        borderRadius: 16,
        background: '#1A1917',
        border: `1px solid ${c.nightRule}`,
        boxShadow: '0 30px 60px -20px rgba(0,0,0,.7)',
        transform: `translateX(${(1 - p) * 520}px) rotate(${t.rot * p}deg)`,
        opacity: Math.min(1, p * 1.3),
        filter: `blur(${dim * 5}px)`,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, fontFamily: font.mono, fontSize: 21, color: '#A9A398' }}>
        <span style={{ width: 18, height: 18, borderRadius: 4, background: c.red, display: 'inline-block' }} />
        {t.key}
        <span style={{ marginLeft: 'auto', fontSize: 17, letterSpacing: 1.5, textTransform: 'uppercase', padding: '4px 10px', borderRadius: 5, background: t.status === 'Open' ? '#3A2A22' : '#22302A', color: t.status === 'Open' ? '#F2A58F' : '#8FD0AE' }}>
          {t.status}
        </span>
      </div>
      <div style={{ marginTop: 12, fontSize: 31, lineHeight: 1.25, color: c.nightText, fontWeight: 500 }}>{t.title}</div>
    </div>
  );
};

const Doc: React.FC<{ d: (typeof DOCS)[number]; at: number; i: number; dim: number }> = ({ d, at, i, dim }) => {
  const frame = useCurrentFrame();
  const p = pop(frame, at, FPS, 16);
  return (
    <div
      style={{
        position: 'absolute',
        left: 120 + i * 60,
        top: 470 + i * 120,
        width: 640,
        padding: '22px 28px',
        borderRadius: 12,
        background: c.paper,
        color: c.ink,
        boxShadow: '0 30px 60px -20px rgba(0,0,0,.8)',
        transform: `translateY(${(1 - p) * 300}px) rotate(${d.rot * p}deg)`,
        opacity: Math.min(1, p * 1.3),
        filter: `blur(${dim * 5}px)`,
      }}
    >
      <div style={{ fontFamily: font.mono, fontSize: 17, letterSpacing: 1.6, color: c.muted }}>CONFLUENCE · POSTMORTEM</div>
      <div style={{ marginTop: 8, fontFamily: font.serif, fontSize: 38, lineHeight: 1.1 }}>{d.title}</div>
    </div>
  );
};

export const Cold: React.FC = () => {
  const frame = useCurrentFrame();
  const sc = scene('cold');
  const s = sc.sentences.map((x) => x.start);
  const end = sc.frames / FPS;
  const secs = Math.floor(frame / FPS);
  const clock = `16:${String(40 + Math.floor((secs + 12) / 60)).padStart(2, '0')}:${String((secs + 12) % 60).padStart(2, '0')}`;
  const dim = prog(frame, s[4] - 0.1, s[4] + 0.8);
  const headline = (i: number) => ({ at: s[i] - 0.05, out: i < 4 ? s[i + 1] - 0.45 : undefined });

  // Deploy button + cursor in the final beat.
  const btn = pop(frame, s[4] + 0.9, FPS, 15);
  const cursorP = prog(frame, s[4] + 1.3, end - 0.45);
  const press = interpolate(frame, [sec(end - 0.45), sec(end - 0.3), sec(end - 0.1)], [1, 0.94, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const flash = prog(frame, end - 0.25, end, easeOut);

  return (
    <Paper dark>
      <div style={{ position: 'absolute', left: 120, top: 80, fontFamily: font.mono, fontSize: 22, letterSpacing: 3, color: '#A9A398', display: 'flex', gap: 28 }}>
        <span style={{ color: c.red }}>●</span>
        <span>FRI</span>
        <span>{clock} UTC</span>
      </div>
      <Fade at={s[1] + 0.4} style={{ position: 'absolute', right: 120, top: 80, fontFamily: font.mono, fontSize: 20, letterSpacing: 2.5, color: '#A9A398' }}>
        CHANGE · BILLING DB SCHEMA MIGRATION
      </Fade>

      <div style={{ position: 'absolute', left: 120, top: 300, width: 1000 }}>
        <Lines {...headline(0)} lines={['Friday afternoon.']} size={150} color={c.nightText} />
      </div>
      <div style={{ position: 'absolute', left: 120, top: 300, width: 1500 }}>
        <Lines
          {...headline(1)}
          size={112}
          color={c.nightText}
          lines={[
            'Someone’s about to migrate',
            <span key="b">
              the{' '}
              <span style={{ position: 'relative', fontStyle: 'italic' }}>
                billing database
                <span style={{ position: 'absolute', left: 0, bottom: 6, height: 6, background: c.red, width: `${prog(frame, s[1] + 1.2, s[1] + 2.0) * 100}%` }} />
              </span>
              .
            </span>,
          ]}
        />
      </div>
      <div style={{ position: 'absolute', left: 120, top: 240, width: 820 }}>
        <Lines {...headline(2)} size={88} color={c.nightText} lines={['The last time', 'anyone touched', <i key="i">billing…</i>]} />
      </div>
      <div style={{ position: 'absolute', left: 120, top: 200, width: 820 }}>
        <Lines {...headline(3)} size={96} color={c.nightText} lines={['It’s all', <i key="i">written down.</i>]} />
      </div>
      <div style={{ position: 'absolute', left: 120, top: 230, width: 900, opacity: 1 - flash }}>
        <Lines at={s[4] - 0.05} size={104} color={c.nightText} lines={['Nobody reads it', <span key="d">before they hit <i style={{ color: c.red }}>deploy.</i></span>]} />
      </div>

      <div style={{ position: 'absolute', left: 1010, top: 250, opacity: interpolate(frame, [sec(s[4] + 1.0), sec(s[4] + 1.6)], [1, 0.25], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }) }}>
        {TICKETS.map((t, i) => (
          <Ticket key={t.key} t={t} i={i} at={s[2] + 2.0 + i * 1.35} dim={dim} />
        ))}
      </div>
      <div style={{ position: 'absolute', left: 860, top: 0, opacity: interpolate(frame, [sec(s[4] + 1.0), sec(s[4] + 1.6)], [1, 0.25], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }) }}>
        {DOCS.map((d, i) => (
          <Doc key={d.title} d={d} i={i} at={s[3] + 0.5 + i * 0.6} dim={dim} />
        ))}
      </div>

      {/* Deploy button */}
      <div style={{ position: 'absolute', left: 120, top: 620, opacity: btn, transform: `translateY(${(1 - btn) * 30}px) scale(${press})`, transformOrigin: 'left center' }}>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 16, padding: '22px 40px', borderRadius: 14, background: c.red, color: '#fff', fontSize: 34, fontWeight: 600, boxShadow: '0 20px 50px -10px rgba(225,64,31,.6)' }}>
          ▶ Deploy to production
        </div>
      </div>
      <svg
        width="44"
        height="44"
        viewBox="0 0 24 24"
        style={{ position: 'absolute', left: interpolate(cursorP, [0, 1], [760, 330]), top: interpolate(cursorP, [0, 1], [1000, 668]), opacity: btn, filter: 'drop-shadow(0 4px 8px rgba(0,0,0,.5))' }}
      >
        <path d="M4 2l16 9.5-7 1.6 3.8 7.4-3 1.5-3.8-7.4L4 19z" fill="#fff" stroke="#111" strokeWidth="1.2" />
      </svg>

      <AbsoluteFill style={{ background: c.paper, opacity: flash }} />

      <Sfx at={s[2] + 2.0} name="pop" volume={0.35} />
      <Sfx at={s[2] + 3.35} name="pop" volume={0.35} />
      <Sfx at={s[2] + 4.7} name="pop" volume={0.35} />
      <Sfx at={end - 0.42} name="tick" volume={0.6} />
    </Paper>
  );
};

/* ------------------------------------------------------------------ logo */

const SHIELD_OUTER = 'M32 4 8 13v17c0 15.5 10.2 26.3 24 30 13.8-3.7 24-14.5 24-30V13L32 4z';
const SHIELD_INNER = 'M32 9.5 13 16.6V30c0 12.6 8 21.6 19 24.9V9.5z';

export const Logo: React.FC = () => {
  const frame = useCurrentFrame();
  const draw = prog(frame, 0.1, 1.3);
  const fill = prog(frame, 1.0, 1.6);
  const doc = pop(frame, 1.25, FPS, 13);
  const check = prog(frame, 1.6, 2.1);
  const word = prog(frame, 1.1, 1.9);
  const tag = prog(frame, 1.9, 2.6);
  return (
    <Paper>
      <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 34 }}>
        <svg width="230" height="230" viewBox="0 0 64 64" style={{ overflow: 'visible' }}>
          <path d={SHIELD_OUTER} fill="#0C66E4" fillOpacity={fill} stroke={c.ink} strokeWidth={0.9 * (1 - fill)} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - draw} />
          <path d={SHIELD_INNER} fill="#1D7AFC" fillOpacity={fill} />
          <g style={{ transformOrigin: '32px 32px', transform: `scale(${doc})` }}>
            <rect x="21" y="20" width="22" height="24" rx="2.5" fill="#fff" />
            <rect x="25" y="25" width="14" height="2.4" rx="1.2" fill="#0C66E4" />
            <rect x="25" y="30" width="14" height="2.4" rx="1.2" fill="#0C66E4" />
          </g>
          <path d="m25.5 37 3 3 6-6.5" fill="none" stroke="#22A06B" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - check} />
        </svg>
        <div style={{ overflow: 'hidden', paddingBottom: 14 }}>
          <div style={{ fontFamily: font.serif, fontSize: 168, lineHeight: 1, letterSpacing: -3, transform: `translateY(${(1 - word) * 105}%)` }}>
            Runbook<i>Shield</i>
          </div>
        </div>
        <div style={{ fontFamily: font.mono, fontSize: 24, letterSpacing: 4, textTransform: 'uppercase', color: c.muted, opacity: tag, transform: `translateY(${(1 - tag) * 14}px)` }}>
          Deployment risk, explained — <span style={{ color: c.red }}>before you ship</span>
        </div>
      </AbsoluteFill>
    </Paper>
  );
};
