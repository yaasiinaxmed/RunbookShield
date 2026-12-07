import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { c, font } from '../theme';
import { FPS, pop, prog, scene, sec, srcToScene } from '../lib';
import { Chapter, Fade, Lines, Paper, Screen, Sfx, Tag } from '../ui';

const CARD = { x: 900, y: 60, width: 900, height: 960 };
const ROVO_X = 1005;
const ROVO_W = 435;

/* ------------------------------------------------------------------ 06 rovo */

const TRACE = [
  { src: 7.0, text: 'Analyzing — reviewing your question' },
  { src: 8.5, text: 'Invoking tool — Read Skills for agents' },
  { src: 10.3, text: 'Invoking tool — Analyze issue risk context' },
];

export const Rovo: React.FC = () => {
  const frame = useCurrentFrame();
  const sc = scene('rovo');
  const s = sc.sentences.map((x) => x.start);
  const click = srcToScene(sc, '04-rovo', 5);
  const answer = srcToScene(sc, '04-rovo', 15.2);
  const verdict = pop(frame, answer + 0.2, FPS, 15);
  return (
    <Paper>
      <Chapter n="06" title="Or just ask Rovo" />
      <div style={{ position: 'absolute', left: 120, top: 200, width: 720 }}>
        <Lines at={s[0] - 0.05} out={s[2] - 0.5} size={96} lines={['Rather', <i key="a">just ask?</i>]} />
        <div style={{ position: 'absolute', top: 0 }}>
          <Lines at={s[2] - 0.1} size={96} lines={['“Is this safe', <i key="d">to deploy?”</i>]} />
        </div>
        <div style={{ marginTop: 90 }}>
          {TRACE.map((t, i) => {
            const at = srcToScene(sc, '04-rovo', t.src);
            const p = pop(frame, at, FPS, 16);
            const done = frame > sec(at + 0.6);
            return (
              <div key={t.text} style={{ display: 'flex', alignItems: 'center', gap: 18, padding: '12px 0', fontFamily: font.mono, fontSize: 22, opacity: p, transform: `translateX(${(1 - p) * -20}px)`, color: i === 2 ? c.ink : c.inkSoft, fontWeight: i === 2 ? 600 : 400 }}>
                <span style={{ width: 26, height: 26, borderRadius: 13, border: `2px solid ${done ? c.green : c.rule}`, background: done ? c.green : 'transparent', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 15 }}>
                  {done ? '✓' : ''}
                </span>
                {t.text}
              </div>
            );
          })}
        </div>
        <div style={{ marginTop: 40, padding: '30px 34px', borderRadius: 18, background: c.ink, color: c.paper, opacity: verdict, transform: `translateY(${(1 - verdict) * 30}px)` }}>
          <div style={{ fontFamily: font.serif, fontSize: 64, lineHeight: 1 }}>
            Not safe <i>to deploy.</i>
          </div>
          <div style={{ marginTop: 22, display: 'flex', gap: 14, alignItems: 'center' }}>
            <Tag tone="red" size={22}>84 / 100 · Critical</Tag>
            <span style={{ fontFamily: font.mono, fontSize: 19, color: '#B9B3A7', letterSpacing: 1 }}>same engine · same score as the panel</span>
          </div>
        </div>
      </div>
      <Screen
        sc={sc}
        {...CARD}
        cam={[
          { t: 0, r: { x: ROVO_X, y: 150, w: ROVO_W } },
          { t: click - 0.3, r: { x: ROVO_X, y: 150, w: ROVO_W } },
          { t: click + 0.5, r: { x: ROVO_X, y: 100, w: ROVO_W } },
          { t: answer, r: { x: ROVO_X, y: 100, w: ROVO_W } },
          { t: answer + 0.8, r: { x: ROVO_X, y: 240, w: ROVO_W } },
        ]}
        callouts={[
          { from: click - 1.0, to: click + 0.2, rect: { x: 1030, y: 408, w: 360, h: 40 }, label: 'Conversation starter', side: 'top', spotlight: false },
          { from: answer + 1.0, to: answer + 5.2, rect: { x: 1032, y: 284, w: 378, h: 134 }, label: 'Verdict', side: 'bottom' },
        ]}
      />
      <Sfx at={click - 0.05} name="tick" volume={0.5} />
      {TRACE.map((t) => (
        <Sfx key={t.src} at={srcToScene(sc, '04-rovo', t.src)} name="tick" volume={0.3} />
      ))}
      <Sfx at={answer + 0.2} name="pop" volume={0.45} />
    </Paper>
  );
};

/* ------------------------------------------------------------------ 07 confirm */

export const Confirm: React.FC = () => {
  const frame = useCurrentFrame();
  const sc = scene('confirm');
  const s = sc.sentences.map((x) => x.start);
  const dialog = srcToScene(sc, '04-rovo', 97.2);
  const clickAt = srcToScene(sc, '04-rovo', 120.8);
  const logged = srcToScene(sc, '04-rovo', 129.6);
  const steps = [
    { at: s[0], text: 'Rovo drafts the audit comment' },
    { at: s[1], text: 'You see exactly what it will write' },
    { at: s[2], text: 'Confirm — and it’s on the record' },
  ];
  const active = steps.reduce((a, st, i) => (frame >= sec(st.at) ? i : a), -1);
  return (
    <Paper>
      <Chapter n="07" title="Human in the loop" />
      <div style={{ position: 'absolute', left: 120, top: 200, width: 720 }}>
        <Lines at={0.2} size={96} lines={['It asks', <i key="w">before it writes.</i>]} />
        <div style={{ marginTop: 70 }}>
          {steps.map((st, i) => {
            const p = pop(frame, st.at, FPS, 16);
            const on = i === active;
            return (
              <div key={st.text} style={{ display: 'flex', alignItems: 'center', gap: 24, padding: '22px 0', borderTop: `1.5px solid ${c.rule}`, opacity: 0.2 + 0.8 * p * (on ? 1 : 0.55) }}>
                <span style={{ fontFamily: font.mono, fontSize: 24, color: on ? c.red : c.muted, width: 40 }}>0{i + 1}</span>
                <span style={{ fontSize: 34, fontWeight: on ? 600 : 400 }}>{st.text}</span>
              </div>
            );
          })}
        </div>
      </div>
      <Screen
        sc={sc}
        {...CARD}
        cam={[
          { t: 0, r: { x: ROVO_X, y: 100, w: ROVO_W } },
          { t: dialog - 0.4, r: { x: ROVO_X, y: 100, w: ROVO_W } },
          { t: dialog + 0.4, r: { x: ROVO_X, y: 230, w: ROVO_W } },
          { t: clickAt + 0.5, r: { x: ROVO_X, y: 230, w: ROVO_W } },
          { t: clickAt + 1.1, r: { x: ROVO_X, y: 60, w: ROVO_W } },
          { t: logged - 0.5, r: { x: ROVO_X, y: 60, w: ROVO_W } },
          { t: logged + 0.2, r: { x: ROVO_X, y: 175, w: ROVO_W } },
        ]}
        callouts={[
          { from: dialog + 0.5, to: clickAt - 1.6, rect: { x: 1043, y: 345, w: 356, h: 221 }, label: 'Exactly what it will write', side: 'top' },
          { from: clickAt - 1.5, to: clickAt + 0.5, rect: { x: 1182, y: 600, w: 138, h: 31 }, label: 'You decide', side: 'bottom', tone: 'ink' },
        ]}
      />
      <Sfx at={dialog + 0.5} name="pop" volume={0.4} />
      <Sfx at={clickAt} name="tick" volume={0.6} />
      <Sfx at={logged + 0.2} name="pop" volume={0.45} />
    </Paper>
  );
};

/* ------------------------------------------------------------------ 08 mcp */

const CMD = 'claude mcp add --transport http runbookshield \\\n    https://mcp.atlassian.com/forge/3dca390a-97ee-4177-af82-9fba296e2326';
const TOOLS = [
  { name: 'check_deploy_context', desc: 'Score, verdict and what must happen before deploy' },
  { name: 'search_service_runbooks', desc: 'Confluence runbooks & postmortems via live CQL' },
  { name: 'analyze-issue-context', desc: 'Every signal, with evidence links' },
];

export const Mcp: React.FC = () => {
  const frame = useCurrentFrame();
  const sc = scene('mcp');
  const s = sc.sentences.map((x) => x.start);
  const typed = Math.round(prog(frame, s[1] - 0.2, s[1] + 3.2, (x) => x) * CMD.length);
  const caret = Math.floor(frame / 15) % 2 === 0;
  const term = pop(frame, s[0] + 0.3, FPS, 18);
  return (
    <Paper>
      <Chapter n="08" title="MCP for coding agents" />
      <div style={{ position: 'absolute', left: 120, top: 250, width: 700 }}>
        <Lines at={s[0] - 0.05} size={96} lines={['Same tools.', <i key="e">Your editor.</i>]} />
        <Fade at={s[1] + 0.4} style={{ marginTop: 50, display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          {['Claude Code', 'Cursor', 'VS Code'].map((x) => (
            <Tag key={x} tone="line" size={22}>{x}</Tag>
          ))}
        </Fade>
        <Fade at={s[2] + 0.2} style={{ marginTop: 60, display: 'flex', alignItems: 'center', gap: 22, padding: '24px 26px', borderRadius: 16, border: `1.5px solid ${c.ink}` }}>
          <svg width="46" height="56" viewBox="0 0 46 56">
            <path d="M3 3h28l12 12v38H3z" fill={c.paper} stroke={c.ink} strokeWidth="2.5" />
            <path d="M31 3v12h12" fill="none" stroke={c.ink} strokeWidth="2.5" />
            <path d="M11 28h24M11 36h24M11 44h14" stroke={c.red} strokeWidth="2.5" />
          </svg>
          <div>
            <div style={{ fontFamily: font.mono, fontSize: 28, fontWeight: 600 }}>skill.md</div>
            <div style={{ fontSize: 24, color: c.inkSoft, marginTop: 4 }}>Open source · teaches any agent the change-review workflow</div>
          </div>
        </Fade>
      </div>
      <div style={{ position: 'absolute', left: 900, top: 250, width: 900, opacity: term, transform: `translateY(${(1 - term) * 40}px)` }}>
        <div style={{ background: c.night, borderRadius: 18, padding: '26px 32px 34px', boxShadow: '0 40px 80px -30px rgba(0,0,0,.5)' }}>
          <div style={{ fontFamily: font.mono, fontSize: 17, letterSpacing: 2, color: '#8D877B', marginBottom: 18 }}>TERMINAL</div>
          <pre style={{ margin: 0, fontFamily: font.mono, fontSize: 27, lineHeight: 1.55, color: c.nightText, whiteSpace: 'pre-wrap', minHeight: 126 }}>
            <span style={{ color: c.red }}>$ </span>
            {CMD.slice(0, typed)}
            <span style={{ opacity: caret ? 1 : 0, background: c.nightText, marginLeft: 2 }}>&nbsp;</span>
          </pre>
        </div>
        <div style={{ marginTop: 30, fontFamily: font.mono, fontSize: 18, letterSpacing: 2, color: c.muted }}>TOOLS EXPOSED BY THE FORGE MCP SERVER</div>
        {TOOLS.map((t, i) => {
          const p = pop(frame, s[1] + 3.0 + i * 0.35, FPS, 16);
          return (
            <div key={t.name} style={{ marginTop: 16, padding: '26px 28px', borderRadius: 14, background: '#fff', boxShadow: '0 0 0 1.5px rgba(18,18,18,.12)', display: 'flex', alignItems: 'baseline', gap: 26, opacity: p, transform: `translateX(${(1 - p) * 40}px)` }}>
              <span style={{ fontFamily: font.mono, fontSize: 26, fontWeight: 600, color: c.blue, minWidth: 380 }}>{t.name}</span>
              <span style={{ fontSize: 23, color: c.inkSoft }}>{t.desc}</span>
            </div>
          );
        })}
      </div>
      {TOOLS.map((t, i) => (
        <Sfx key={t.name} at={s[1] + 3.0 + i * 0.35} name="tick" volume={0.3} />
      ))}
    </Paper>
  );
};

/* ------------------------------------------------------------------ outro */

const SHIELD_OUTER = 'M32 4 8 13v17c0 15.5 10.2 26.3 24 30 13.8-3.7 24-14.5 24-30V13L32 4z';
const SHIELD_INNER = 'M32 9.5 13 16.6V30c0 12.6 8 21.6 19 24.9V9.5z';

export const Outro: React.FC = () => {
  const frame = useCurrentFrame();
  const sc = scene('outro');
  const s = sc.sentences.map((x) => x.start);
  const end = sc.frames / FPS;
  const lock = pop(frame, s[2] - 0.2, FPS, 16);
  const away = prog(frame, s[2] - 0.5, s[2] + 0.1);
  const black = prog(frame, end - 0.9, end);
  return (
    <Paper>
      <div style={{ position: 'absolute', left: 120, top: 330, width: 1680, opacity: 1 - away }}>
        <Lines at={s[0] - 0.05} stagger={0.9} size={120} lines={['No API keys.', 'No external services.']} />
        <div style={{ marginTop: 60, width: 1300 }}>
          <Lines at={s[1] - 0.05} size={64} color={c.inkSoft} lines={[<i key="h">Just your team’s own history — at the moment it matters.</i>]} />
        </div>
      </div>
      <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 30, opacity: lock, transform: `translateY(${(1 - lock) * 40}px)` }}>
        <svg width="150" height="150" viewBox="0 0 64 64">
          <path d={SHIELD_OUTER} fill="#0C66E4" />
          <path d={SHIELD_INNER} fill="#1D7AFC" />
          <rect x="21" y="20" width="22" height="24" rx="2.5" fill="#fff" />
          <rect x="25" y="25" width="14" height="2.4" rx="1.2" fill="#0C66E4" />
          <rect x="25" y="30" width="14" height="2.4" rx="1.2" fill="#0C66E4" />
          <path d="m25.5 37 3 3 6-6.5" fill="none" stroke="#22A06B" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <div style={{ fontFamily: font.serif, fontSize: 150, lineHeight: 1, letterSpacing: -3 }}>
          Runbook<i>Shield</i>
        </div>
        <div style={{ display: 'flex', gap: 14 }}>
          <Tag tone="line" size={20}>Jira issue panel</Tag>
          <Tag tone="line" size={20}>Rovo agent</Tag>
          <Tag tone="line" size={20}>Forge MCP</Tag>
        </div>
        <div style={{ marginTop: 26, fontFamily: font.mono, fontSize: 21, letterSpacing: 3, color: c.muted }}>
          BUILT ON ATLASSIAN FORGE · CODEGEIST 2026
        </div>
      </AbsoluteFill>
      <AbsoluteFill style={{ background: c.night, opacity: black }} />
    </Paper>
  );
};
