import { CopyButton } from "./copy-button";
import { cx } from "./cx";

type CodeBlockProps = {
  id?: string;
  breakAt?: "anywhere" | "words";
  copyLabel?: string;
  children: string;
};

const BEFORE_URL = /(?=https?:)/;

const breakClasses = { anywhere: "font-mono break-all", words: "font-sans wrap-break-word" };

export function CodeBlock({ id, breakAt = "anywhere", copyLabel, children }: CodeBlockProps) {
  return (
    <div className="relative flex items-center rounded-box edge-thin bg-surface-muted pr-1">
      <pre
        id={id}
        tabIndex={0}
        className={cx("min-w-0 flex-1 overflow-x-auto whitespace-pre-wrap p-3 text-body sm:p-4", breakClasses[breakAt])}
      >
        {children.split(BEFORE_URL).map((part) => (
          <span key={part} className="inline-block max-w-full">
            {part}
          </span>
        ))}
      </pre>
      {copyLabel && <CopyButton text={children} label={copyLabel} />}
    </div>
  );
}
