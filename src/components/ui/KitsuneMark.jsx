/**
 * Original geometric Kitsune emblem — minimal linework representing curiosity,
 * adaptability, intelligence, and creative engineering.
 */
export default function KitsuneMark({ size = 40, className = '', strokeWidth = 1.6 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="kitsuneEdge" x1="10" y1="8" x2="54" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F5F5F7" stopOpacity="0.92" />
          <stop offset="52%" stopColor="#4169E1" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#E9A6C0" stopOpacity="0.88" />
        </linearGradient>
      </defs>
      {/* Outer diamond orbit */}
      <path
        d="M32 4 L58 32 L32 60 L6 32 Z"
        stroke="url(#kitsuneEdge)"
        strokeWidth="1"
        strokeOpacity="0.34"
      />
      {/* Abstract Kitsune ears & silhouette */}
      <path
        d="M17 16 L26 27 L32 23 L38 27 L47 16 L45 34 L32 49 L19 34 Z"
        stroke="url(#kitsuneEdge)"
        strokeWidth={strokeWidth}
        strokeLinejoin="round"
      />
      {/* Inner crest lines */}
      <path
        d="M25 32 L29 34 L32 40 L35 34 L39 32"
        stroke="#E9A6C0"
        strokeWidth={strokeWidth * 0.85}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeOpacity="0.85"
      />
      <circle cx="32" cy="14" r="1.6" fill="#B9A6E8" fillOpacity="0.9" />
    </svg>
  );
}
