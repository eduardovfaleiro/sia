export function SketchFilter({ id, seed }: { id: string; seed: number }) {
  return (
    <filter id={id} x="-8%" y="-8%" width="116%" height="116%">
      <feTurbulence type="fractalNoise" baseFrequency="0.022" numOctaves="2" seed={seed} />
      <feDisplacementMap in="SourceGraphic" scale="11" />
    </filter>
  );
}
