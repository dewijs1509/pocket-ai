import {useId} from 'react';

import {cx} from '../lib/cx';

export function LogoMark({
  size = 36,
  className,
}: {
  size?: number;
  className?: string;
}) {
  const gradientId = useId().replace(/:/g, '');
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true">
      <defs>
        <linearGradient
          id={gradientId}
          x1="4"
          y1="2"
          x2="60"
          y2="62"
          gradientUnits="userSpaceOnUse">
          <stop stopColor="#B49CFF" />
          <stop offset="0.48" stopColor="#7C5CF5" />
          <stop offset="1" stopColor="#4F7DF7" />
        </linearGradient>
      </defs>
      <rect x="1" y="1" width="62" height="62" rx="18" fill={`url(#${gradientId})`} />
      <rect
        x="1.5"
        y="1.5"
        width="61"
        height="61"
        rx="17.5"
        stroke="white"
        strokeOpacity="0.28"
      />
      <path
        d="M0 18C0 8.05887 8.05887 0 18 0H40C44 0 46 2 46 2L14 62C6.5 61 0 55 0 46V18Z"
        fill="white"
        fillOpacity="0.08"
      />
      <g transform="translate(13.5 13.5) scale(0.77)">
        <path
          d="M10 12a4 4 0 0 1 4-4h20a4 4 0 0 1 4 4v11a13 13 0 0 1-26 0V12Z"
          stroke="white"
          strokeWidth="3.2"
          strokeLinejoin="round"
        />
        <path
          d="M24 31.5v7.5M15.5 41h17"
          stroke="white"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        <path
          d="M24 15.5l1.9 4.8 4.8 1.9-4.8 1.9-1.9 4.8-1.9-4.8-4.8-1.9 4.8-1.9 1.9-4.8Z"
          fill="white"
        />
      </g>
    </svg>
  );
}

export function Brand({
  size = 34,
  className,
  withWordmark = true,
}: {
  size?: number;
  className?: string;
  withWordmark?: boolean;
}) {
  return (
    <span className={cx('brand', className)}>
      <LogoMark size={size} />
      {withWordmark ? (
        <span className="brand-word">
          POCKET <span className="ai">AI</span>
        </span>
      ) : null}
    </span>
  );
}
