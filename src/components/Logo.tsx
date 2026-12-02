// The Evergreen tree mark: three stacked tiers and a trunk.
// It uses the current text color, so set the color with a Tailwind text class.
export function LogoMark({ size = 26, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      viewBox="2 0 96 94"
      width={size}
      height={size}
      className={className}
      fill="currentColor"
      role="img"
      aria-label="Evergreen"
    >
      <polygon points="50,0 78,28 62,28 50,16 38,28 22,28" />
      <polygon points="50,18 88,56 68,56 50,38 32,56 12,56" />
      <polygon points="50,40 98,88 74,88 50,64 26,88 2,88" />
      <rect x="43" y="64" width="14" height="30" />
    </svg>
  )
}
