export function TalespecMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <rect width="64" height="64" rx="15" fill="#FFFFFF" />
      <path
        d="M11 19.5C11 15.9 13.9 13 17.5 13H33.5C37.1 13 40 15.9 40 19.5V27.5C40 31.1 37.1 34 33.5 34H21.5L14 39.5V34H17.5C13.9 34 11 31.1 11 27.5V19.5Z"
        fill="#E9EBFA"
        stroke="#10069F"
        strokeWidth="2.3"
        strokeLinejoin="round"
      />
      <circle cx="19.5" cy="23.5" r="1.8" fill="#10069F" />
      <circle cx="25.5" cy="23.5" r="1.8" fill="#1297E4" />
      <circle cx="31.5" cy="23.5" r="1.8" fill="#10069F" />
      <path d="M18.5 44C21.5 48.5 26 49.5 30.5 48" stroke="#1297E4" strokeWidth="2.3" strokeLinecap="round" />
      <path d="M27.8 45.3L31.4 47.8L28.8 51.3" stroke="#1297E4" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="33" y="25" width="21" height="26.5" rx="3.5" fill="#10069F" />
      <rect x="37.5" y="30.5" width="6.5" height="2.6" rx="1.3" fill="#1297E4" />
      <rect x="37.5" y="36" width="12" height="2.4" rx="1.2" fill="#FFFFFF" />
      <rect x="37.5" y="40.8" width="9" height="2.4" rx="1.2" fill="#FFFFFF" opacity="0.7" />
      <path d="M44.5 46.2L46.5 48.2L50.5 44" stroke="#1297E4" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
