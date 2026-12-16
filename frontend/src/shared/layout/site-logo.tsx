const LETTER_BLOCKS = [
  [0, 0, 104, 38],
  [0, 0, 38, 94],
  [0, 75, 104, 38],
  [66, 75, 38, 113],
  [0, 150, 104, 38],
  [130, 0, 38, 188],
  [194, 0, 112, 38],
  [194, 0, 38, 188],
  [268, 0, 38, 188],
  [194, 92, 112, 38],
];

export function SiteLogo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 512 512" aria-hidden="true" focusable="false" className={className}>
      <rect x="48" y="48" width="440" height="440" className="fill-ink" />
      <rect x="24" y="24" width="440" height="440" strokeWidth="24" className="fill-accent stroke-ink" />
      <g transform="translate(244 244) scale(1.2) translate(-153 -94)" className="fill-ink">
        {LETTER_BLOCKS.map(([x, y, width, height]) => (
          <rect key={`${x}-${y}-${width}`} x={x} y={y} width={width} height={height} />
        ))}
      </g>
    </svg>
  );
}
