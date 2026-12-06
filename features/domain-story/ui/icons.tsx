import type { IconName } from "@/features/domain-story/domain/model";

const stroke = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2.2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

export function Glyph({ name, size = 56 }: { name: IconName; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      {paths(name)}
    </svg>
  );
}

function paths(name: IconName) {
  switch (name) {
    case "person":
      return (
        <>
          <circle cx="32" cy="14" r="7" {...stroke} />
          <path d="M32 21v16M20 28h24M22 54l10-17 10 17" {...stroke} />
        </>
      );
    case "system":
      return (
        <>
          <rect x="10" y="12" width="44" height="30" rx="3" {...stroke} />
          <path d="M24 52h16M32 42v10" {...stroke} />
        </>
      );
    case "speech":
      return <path d="M12 14h40v26H28l-10 10v-10h-6z" {...stroke} />;
    case "document":
      return (
        <>
          <path d="M16 10h22l10 10v34H16z" {...stroke} />
          <path d="M38 10v10h10M22 30h20M22 38h20M22 46h12" {...stroke} />
        </>
      );
    case "ticket":
      return (
        <>
          <path d="M10 20h44v8a6 6 0 0 0 0 8v8H10v-8a6 6 0 0 0 0-8z" {...stroke} />
          <path d="M28 20v24" {...stroke} strokeDasharray="3 4" />
        </>
      );
    case "seat":
      return (
        <>
          <path d="M14 30h36v12H14z" {...stroke} />
          <path d="M16 30V18h32v12M18 42v8M46 42v8" {...stroke} />
        </>
      );
    case "film":
      return (
        <>
          <rect x="14" y="12" width="36" height="40" rx="2" {...stroke} />
          <path d="M14 22h36M14 42h36M22 12v10M32 12v10M42 12v10M22 42v10M32 42v10M42 42v10" {...stroke} />
        </>
      );
    case "grid":
      return (
        <>
          <rect x="12" y="12" width="40" height="40" rx="2" {...stroke} />
          <path d="M12 25h40M12 39h40M25 12v40M39 12v40" {...stroke} />
        </>
      );
    case "money":
      return (
        <>
          <circle cx="32" cy="32" r="18" {...stroke} />
          <path d="M40 24H30M40 40H30M40 32H26M30 20c-8 2-12 8-12 12s4 10 12 12" {...stroke} />
        </>
      );
    case "car":
      return (
        <>
          <path d="M10 38h44l-4-12H22L14 38z" {...stroke} />
          <circle cx="20" cy="44" r="4" {...stroke} />
          <circle cx="46" cy="44" r="4" {...stroke} />
          <path d="M24 26l4-8h12l6 8" {...stroke} />
        </>
      );
    case "calendar":
      return (
        <>
          <rect x="12" y="16" width="40" height="36" rx="3" {...stroke} />
          <path d="M12 26h40M22 12v8M42 12v8" {...stroke} />
        </>
      );
    case "chart":
      return (
        <>
          <path d="M12 52h40M18 52V34M30 52V22M42 52V28" {...stroke} />
        </>
      );
    case "info":
      return (
        <>
          <circle cx="32" cy="32" r="18" {...stroke} />
          <path d="M32 28v16M32 20h.1" {...stroke} />
        </>
      );
    case "snacks":
      return (
        <>
          <path d="M18 26h12v24H18zM22 26c0-8 8-8 8 0" {...stroke} />
          <path d="M36 30h12l-2 20H38z" {...stroke} />
        </>
      );
    case "catalog":
      return (
        <>
          <path d="M14 14h16v36H14zM34 14h16v36H34z" {...stroke} />
          <path d="M18 22h8M18 28h8M38 22h8M38 28h8" {...stroke} />
        </>
      );
    case "shield":
      return <path d="M32 10l18 6v14c0 12-8 18-18 22C22 48 14 42 14 30V16z" {...stroke} />;
    case "vote":
      return (
        <>
          <path d="M14 18h22v16H22l-8 6z" {...stroke} />
          <path d="M30 30h20v16H38l-8 6z" {...stroke} />
        </>
      );
    default:
      return <circle cx="32" cy="32" r="16" {...stroke} />;
  }
}
