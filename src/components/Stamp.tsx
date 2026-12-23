import React from 'react';

interface StampProps {
  onClick: () => void;
  label?: string;
}

export const Stamp: React.FC<StampProps> = ({ onClick, label = 'SCROLL TO OPEN' }) => {
  return (
    <button
      type="button"
      className="stamp-btn hud-interactive"
      onClick={onClick}
      aria-label="Open next botanical letter"
      title={label}
    >
      <svg viewBox="0 0 120 120" width="100%" height="100%" fill="none" className="stamp-spin">
        <rect
          x="18"
          y="18"
          width="84"
          height="84"
          stroke="currentColor"
          strokeWidth="1.2"
          strokeDasharray="2 0"
          opacity="0.72"
        />
        <defs>
          <path
            id="envoi-stamp-circle"
            d="M60,60 m-32,0 a32,32 0 1,1 64,0 a32,32 0 1,1 -64,0"
          />
        </defs>
        <text
          fill="currentColor"
          fontSize="6.6"
          letterSpacing="2.4"
          opacity="0.78"
        >
          <textPath href="#envoi-stamp-circle" startOffset="4%">
            ENVOI · LETTERS IN FLOWERS · SCROLL ·
          </textPath>
        </text>
        {/* Minimal pressed botanical emblem */}
        <g stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" opacity="0.88">
          <path d="M60 72 V50" />
          <path d="M60 64 C52 60 49 54 51 49 C56 51 59 56 60 62" />
          <path d="M60 64 C68 60 71 54 69 49 C64 51 61 56 60 62" />
          <path d="M60 56 C55 52 54 48 56 46 C58 48 60 51 60 56" />
          <path d="M60 56 C65 52 66 48 64 46 C62 48 60 51 60 56" />
        </g>
      </svg>
    </button>
  );
};
