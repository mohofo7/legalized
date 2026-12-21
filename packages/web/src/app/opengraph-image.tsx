import { ImageResponse } from 'next/og';

export const alt = 'legalized: which accessibility laws does your website breach?';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', width: '100%', height: '100%', padding: 72, background: '#f4f4f0', color: '#0b0b0f', border: '16px solid #0b0b0f' }}>
        <div style={{ fontSize: 40, fontWeight: 900 }}>legalized</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          <div style={{ fontSize: 84, fontWeight: 900, lineHeight: 1 }}>Which accessibility laws does your site breach?</div>
          <div style={{ fontSize: 32 }}>EAA · ADA · Section 508 · AODA · ACA · and more</div>
        </div>
        <div style={{ height: 24, background: '#0b6b3a' }} />
      </div>
    ),
    size,
  );
}
