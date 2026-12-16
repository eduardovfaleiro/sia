export function QrCode({ svg, label }: { svg: string; label: string }) {
  return (
    <div role="img" aria-label={label} className="size-40 shrink-0 [&>svg]:size-full" dangerouslySetInnerHTML={{ __html: svg }} />
  );
}
