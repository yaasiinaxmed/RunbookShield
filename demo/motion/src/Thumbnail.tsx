import React from 'react';
import { AbsoluteFill } from 'remotion';
import { c, font } from './theme';
import { Grain } from './ui';

/** Devpost project thumbnail, 3:2. Must read at ~320px wide, so few, large elements. */

const SHIELD_OUTER = 'M32 4 8 13v17c0 15.5 10.2 26.3 24 30 13.8-3.7 24-14.5 24-30V13L32 4z';
const SHIELD_INNER = 'M32 9.5 13 16.6V30c0 12.6 8 21.6 19 24.9V9.5z';

const Shield: React.FC<{ size: number }> = ({ size }) => (
  <svg width={size} height={size} viewBox="0 0 64 64">
    <path d={SHIELD_OUTER} fill="#0C66E4" />
    <path d={SHIELD_INNER} fill="#1D7AFC" />
    <rect x="21" y="20" width="22" height="24" rx="2.5" fill="#fff" />
    <rect x="25" y="25" width="14" height="2.4" rx="1.2" fill="#0C66E4" />
    <rect x="25" y="30" width="14" height="2.4" rx="1.2" fill="#0C66E4" />
    <path d="m25.5 37 3 3 6-6.5" fill="none" stroke="#22A06B" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const SIGNALS: [string, string][] = [
  ['9 similar incidents', '+24'],
  ['Billing schema change', '+12'],
  ['4 postmortems', '+8'],
  ['Runbook found', '−8'],
];

export const Thumbnail: React.FC = () => (
  <AbsoluteFill style={{ background: c.paper, color: c.ink, fontFamily: font.sans }}>
    {/* left: brand */}
    <div style={{ position: 'absolute', left: 96, top: 110, width: 760 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 22, fontFamily: font.mono, fontSize: 26, letterSpacing: 4, color: c.muted, textTransform: 'uppercase' }}>
        <span style={{ width: 14, height: 14, borderRadius: 7, background: c.red, display: 'inline-block' }} />
        Forge app · Jira + Confluence
      </div>
      <div style={{ marginTop: 52 }}>
        <Shield size={150} />
      </div>
      <div style={{ marginTop: 26, fontFamily: font.serif, fontSize: 150, lineHeight: 0.95, letterSpacing: -3 }}>
        Runbook
        <br />
        <i>Shield</i>
      </div>
      <div style={{ marginTop: 40, fontSize: 44, lineHeight: 1.22, fontWeight: 500, color: c.inkSoft }}>
        Know what broke last time —
        <br />
        <span style={{ color: c.red }}>before you ship.</span>
      </div>
    </div>

    {/* right: the risk card */}
    <div
      style={{
        position: 'absolute',
        right: 96,
        top: 150,
        width: 520,
        padding: '44px 48px 40px',
        borderRadius: 28,
        background: '#fff',
        border: `1.5px solid ${c.rule}`,
        boxShadow: '0 40px 80px -30px rgba(18,18,18,.35)',
        transform: 'rotate(1.5deg)',
      }}
    >
      <div style={{ fontFamily: font.mono, fontSize: 22, letterSpacing: 3, color: c.muted }}>DEPLOYMENT RISK</div>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 22, marginTop: 6 }}>
        <span style={{ fontFamily: font.serif, fontSize: 230, lineHeight: 1, color: c.red, letterSpacing: -6 }}>84</span>
        <span style={{ fontSize: 30, color: c.muted }}>/ 100</span>
      </div>
      <div style={{ display: 'inline-block', marginTop: 8, padding: '10px 20px', borderRadius: 10, background: c.red, color: '#fff', fontFamily: font.mono, fontSize: 28, fontWeight: 600, letterSpacing: 3 }}>
        CRITICAL
      </div>
      <div style={{ marginTop: 34, borderTop: `1.5px solid ${c.rule}` }}>
        {SIGNALS.map(([label, pts]) => (
          <div key={label} style={{ display: 'flex', justifyContent: 'space-between', padding: '16px 0', borderBottom: `1.5px solid ${c.rule}`, fontSize: 28 }}>
            <span>{label}</span>
            <span style={{ fontFamily: font.mono, fontWeight: 600, color: pts.startsWith('−') ? c.green : c.red }}>{pts}</span>
          </div>
        ))}
      </div>
    </div>

    {/* bottom strip */}
    <div style={{ position: 'absolute', left: 96, right: 96, bottom: 64, display: 'flex', gap: 18, fontFamily: font.mono, fontSize: 24, letterSpacing: 2.5 }}>
      {['ISSUE PANEL', 'ROVO AGENT', 'MCP SERVER'].map((t) => (
        <span key={t} style={{ padding: '10px 18px', borderRadius: 8, border: `1.5px solid ${c.ink}` }}>
          {t}
        </span>
      ))}
    </div>
    <Grain />
  </AbsoluteFill>
);
