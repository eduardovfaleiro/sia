import { cx } from "./cx";

type CodeBlockProps = {
  id?: string;
  breakAt?: "anywhere" | "words";
  children: string;
};

const breakClasses = { anywhere: "break-all", words: "wrap-break-word" };

export function CodeBlock({ id, breakAt = "anywhere", children }: CodeBlockProps) {
  return (
    <pre
      id={id}
      tabIndex={0}
      className={cx(
        "overflow-x-auto whitespace-pre-wrap rounded-box edge-thin bg-surface-muted p-3 font-mono text-body sm:p-4",
        breakClasses[breakAt],
      )}
    >
      {children}
    </pre>
  );
}
