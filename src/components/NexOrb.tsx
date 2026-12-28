import React from 'react';

interface NexOrbProps {
  size?: number;
  active?: boolean;
  className?: string;
}

export const NexOrb: React.FC<NexOrbProps> = ({
  size = 188,
  active = false,
  className = '',
}) => {
  return (
    <div
      className={`relative flex items-center justify-center select-none ${className}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      {/* Ambient warm radial halo */}
      <div
        className={`absolute inset-0 rounded-full blur-3xl transition-opacity duration-500 ${
          active ? 'opacity-90' : 'opacity-65'
        }`}
        style={{
          background:
            'radial-gradient(circle, rgba(251,146,60,0.48) 0%, rgba(234,88,12,0.28) 42%, rgba(120,40,5,0.08) 70%, transparent 100%)',
          transform: 'scale(1.22)',
        }}
      />

      <svg
        viewBox="0 0 260 220"
        className={`relative z-10 w-full h-full nex-orb-float ${active ? 'nex-orb-active' : ''}`}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <radialGradient id="orbShell" cx="50%" cy="28%" r="72%">
            <stop offset="0%" stopColor="#FDBA74" />
            <stop offset="28%" stopColor="#F97316" />
            <stop offset="58%" stopColor="#9A3412" />
            <stop offset="86%" stopColor="#3B1206" />
            <stop offset="100%" stopColor="#1C0903" />
          </radialGradient>
          <radialGradient id="orbCore" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#1A0802" stopOpacity="0.92" />
            <stop offset="65%" stopColor="#431407" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#EA580C" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="orbBottomGlow" cx="50%" cy="85%" r="55%">
            <stop offset="0%" stopColor="#FB923C" stopOpacity="0.9" />
            <stop offset="45%" stopColor="#EA580C" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#9A3412" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="orbWave" x1="48" y1="110" x2="212" y2="110" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FDBA74" stopOpacity="0.35" />
            <stop offset="35%" stopColor="#FFEDD5" stopOpacity="0.92" />
            <stop offset="65%" stopColor="#FED7AA" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#FB923C" stopOpacity="0.35" />
          </linearGradient>
          <linearGradient id="orbRing" x1="20" y1="160" x2="240" y2="60" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FB923C" stopOpacity="0.85" />
            <stop offset="50%" stopColor="#FDBA74" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#EA580C" stopOpacity="0.85" />
          </linearGradient>
          <clipPath id="orbClip">
            <circle cx="130" cy="110" r="76" />
          </clipPath>
        </defs>

        {/* Back half of orbital ring */}
        <ellipse
          cx="130"
          cy="110"
          rx="112"
          ry="34"
          transform="rotate(-21 130 110)"
          stroke="url(#orbRing)"
          strokeWidth="1.6"
          opacity="0.55"
        />

        {/* Sphere base */}
        <circle cx="130" cy="110" r="76" fill="url(#orbShell)" />

        {/* Inner depth and bottom amber bloom */}
        <circle cx="130" cy="110" r="76" fill="url(#orbCore)" />
        <circle cx="130" cy="110" r="76" fill="url(#orbBottomGlow)" />

        {/* Clipped flowing wave ribbon */}
        <g clipPath="url(#orbClip)">
          <path
            d="M42 108C76 92 102 126 130 112C158 98 184 114 218 98V122C184 134 156 108 130 120C104 132 76 112 42 124Z"
            fill="url(#orbWave)"
            opacity="0.55"
          />
          <path
            d="M44 113C78 100 104 118 130 110C156 102 184 116 216 106"
            stroke="#FFEDD5"
            strokeWidth="2.4"
            strokeLinecap="round"
            opacity="0.85"
          />
          <path
            d="M44 118C82 110 106 122 132 115C158 108 182 120 216 112"
            stroke="#FDBA74"
            strokeWidth="1.4"
            strokeLinecap="round"
            opacity="0.5"
          />
        </g>

        {/* Crisp luminous rim */}
        <circle
          cx="130"
          cy="110"
          r="75.2"
          stroke="#FDBA74"
          strokeWidth="1.5"
          opacity="0.72"
        />

        {/* Front arc of orbital ring */}
        <path
          d="M28 148C48 164 106 150 166 124C212 104 238 82 232 71"
          stroke="url(#orbRing)"
          strokeWidth="1.9"
          strokeLinecap="round"
          opacity="0.95"
        />
      </svg>
    </div>
  );
};
