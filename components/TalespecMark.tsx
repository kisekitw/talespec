export function TalespecMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect width="32" height="32" rx="8" fill="#128C86" />
      <path d="M4 14 10 8h18v18H4V14z" fill="#F4E6CC" />
      <path d="M4 14 10 8v6H4z" fill="#E4CFAE" />
      <path d="M10 8v6" stroke="#CDB88A" strokeWidth="1" />
      <path d="M6 21c2-6 8-6 11-4 2 3 1 7-2 9-4 2-8 1-9-5z" fill="#0F766F" />
      <path d="M14 11c3-1 5 1 5 3-2 1-4 1-5-1s0-2 0-2z" fill="#1AA39A" />
      <circle cx="9" cy="19" r="2" fill="#fff" />
      <circle cx="13" cy="21" r="2" fill="#fff" />
      <circle cx="16" cy="18" r="2" fill="#fff" />
      <path d="M20 16v8" stroke="#3A3128" strokeWidth="2" strokeLinecap="round" />
      <path fill="#1C1917" d="M20 8h4v4h-4z" />
      <path fill="#fff" d="M24 8h4v4h-4z" />
      <path fill="#fff" d="M20 12h4v4h-4z" />
      <path fill="#1C1917" d="M24 12h4v4h-4z" />
    </svg>
  );
}
