export function CodeBlock({ id, children }: { id?: string; children: string }) {
  return (
    <pre
      id={id}
      tabIndex={0}
      className="overflow-x-auto whitespace-pre-wrap break-all rounded-box edge-thin bg-surface-muted p-3 font-mono text-body sm:p-4"
    >
      {children}
    </pre>
  );
}
