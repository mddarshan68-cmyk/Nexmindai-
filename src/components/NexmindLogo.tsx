import React from 'react';

interface NexmindLogoProps {
  size?: number;
  showWordmark?: boolean;
  className?: string;
}

export const NexmindLogo: React.FC<NexmindLogoProps> = ({
  size = 32,
  showWordmark = true,
  className = '',
}) => {
  return (
    <span className={`inline-flex items-center gap-2.5 shrink-0 ${className}`}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0 drop-shadow-[0_0_10px_rgba(249,115,22,0.45)]"
      >
        <defs>
          <linearGradient id="nexRibbon" x1="6" y1="6" x2="34" y2="34" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FDBA74" />
            <stop offset="45%" stopColor="#F97316" />
            <stop offset="100%" stopColor="#EA580C" />
          </linearGradient>
        </defs>
        <path
          d="M9.5 31.5V10.5C9.5 8.5 11.9 7.6 13.3 9L26.7 31C28.1 32.4 30.5 31.5 30.5 29.5V8.5"
          stroke="url(#nexRibbon)"
          strokeWidth="6.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M9.5 31.5V10.5C9.5 8.5 11.9 7.6 13.3 9L26.7 31C28.1 32.4 30.5 31.5 30.5 29.5V8.5"
          stroke="#FED7AA"
          strokeWidth="1.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity="0.55"
        />
      </svg>
      {showWordmark && (
        <span className="font-display text-[18px] font-semibold tracking-[0.04em] whitespace-nowrap text-[#FAF4EC]">
          NEXMIND AI
        </span>
      )}
    </span>
  );
};
