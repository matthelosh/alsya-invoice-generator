import React from 'react';
import type { LogoType } from '../types';

interface AlsyaLogoProps {
  logoType?: LogoType;
  customLogoDataUrl?: string;
  size?: number;
  className?: string;
}

export const ALSYA_SVG_STRING = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 220" width="220" height="220">
  <rect x="0" y="0" width="220" height="220" fill="#008000"/>
  <rect x="13" y="13" width="194" height="194" fill="#ffffff"/>
  <polygon points="10,13 105,13 10,115" fill="#008000"/>
  <polygon points="13,115 105,13 160,13 13,168" fill="#008000"/>
  <g transform="translate(24, 90) rotate(-47)">
    <text x="0" y="0" font-family="Arial, Helvetica, sans-serif" font-weight="800" font-size="23" fill="#ffffff" letter-spacing="1">ALSYA</text>
  </g>
  <polygon points="22,190 22,175 130,68 140,78 36,184" fill="#008000"/>
  <polygon points="138,56 118,62 144,88" fill="#008000"/>
  <rect x="44" y="170" width="18" height="20" fill="#008000"/>
  <rect x="66" y="156" width="18" height="34" fill="#008000"/>
  <rect x="88" y="142" width="18" height="48" fill="#008000"/>
  <rect x="110" y="124" width="18" height="66" fill="#008000"/>
  <rect x="132" y="106" width="18" height="84" fill="#008000"/>
  <rect x="154" y="92" width="18" height="98" fill="#008000"/>
  <rect x="176" y="114" width="18" height="76" fill="#008000"/>
  <rect x="88" y="176" width="110" height="28" fill="#ffffff"/>
  <text x="90" y="196" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="21" fill="#008000">sederhana</text>
</svg>`;

export function AlsyaLogo({
  logoType = 'alsya',
  customLogoDataUrl = '',
  size = 96,
  className = '',
}: AlsyaLogoProps) {
  if (logoType === 'custom' && customLogoDataUrl) {
    return (
      <img
        src={customLogoDataUrl}
        alt="Logo Perusahaan"
        referrerPolicy="no-referrer"
        style={{ width: size, height: size }}
        className={`object-contain ${className}`}
      />
    );
  }

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 220 220"
      width={size}
      height={size}
      className={className}
      aria-label="Logo Alsya Sederhana"
    >
      <rect x="0" y="0" width="220" height="220" fill="#008000" />
      <rect x="13" y="13" width="194" height="194" fill="#ffffff" />
      <polygon points="10,13 105,13 10,115" fill="#008000" />
      <polygon points="13,115 105,13 160,13 13,168" fill="#008000" />
      <g transform="translate(24, 90) rotate(-47)">
        <text
          x="0"
          y="0"
          fontFamily="Arial, Helvetica, sans-serif"
          fontWeight="800"
          fontSize="23"
          fill="#ffffff"
          letterSpacing="1"
        >
          ALSYA
        </text>
      </g>
      <polygon points="22,190 22,175 130,68 140,78 36,184" fill="#008000" />
      <polygon points="138,56 118,62 144,88" fill="#008000" />
      <rect x="44" y="170" width="18" height="20" fill="#008000" />
      <rect x="66" y="156" width="18" height="34" fill="#008000" />
      <rect x="88" y="142" width="18" height="48" fill="#008000" />
      <rect x="110" y="124" width="18" height="66" fill="#008000" />
      <rect x="132" y="106" width="18" height="84" fill="#008000" />
      <rect x="154" y="92" width="18" height="98" fill="#008000" />
      <rect x="176" y="114" width="18" height="76" fill="#008000" />
      <rect x="88" y="176" width="110" height="28" fill="#ffffff" />
      <text
        x="90"
        y="196"
        fontFamily="Arial, Helvetica, sans-serif"
        fontWeight="700"
        fontSize="21"
        fill="#008000"
      >
        sederhana
      </text>
    </svg>
  );
}

export async function getLogoPngDataUrl(
  logoType: LogoType = 'alsya',
  customLogoDataUrl = ''
): Promise<string> {
  if (logoType === 'custom' && customLogoDataUrl) {
    if (customLogoDataUrl.startsWith('data:image/png') || customLogoDataUrl.startsWith('data:image/jpeg')) {
      return customLogoDataUrl;
    }
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const src =
      logoType === 'custom' && customLogoDataUrl
        ? customLogoDataUrl
        : `data:image/svg+xml;charset=utf-8,${encodeURIComponent(ALSYA_SVG_STRING)}`;

    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 440;
      canvas.height = 440;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, 440, 440);
        ctx.drawImage(img, 0, 0, 440, 440);
        resolve(canvas.toDataURL('image/png'));
      } else {
        resolve('');
      }
    };
    img.onerror = () => resolve('');
    img.src = src;
  });
}
