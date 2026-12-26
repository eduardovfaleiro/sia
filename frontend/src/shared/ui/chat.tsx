import type { ReactNode, Ref } from "react";
import { cx } from "./cx";
import { Text } from "./text";

type ChatWindowProps = { label: string; draft: string; messagesRef: Ref<HTMLDivElement>; children: ReactNode };

export function ChatWindow({ label, draft, messagesRef, children }: ChatWindowProps) {
  return (
    <div className="flex h-136 flex-col overflow-hidden rounded-box bg-surface edge-strong shadow-raised">
      <div
        ref={messagesRef}
        role="region"
        aria-label={label}
        tabIndex={0}
        className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4 sm:p-6"
      >
        {children}
      </div>
      <div aria-hidden="true" className="flex min-h-14 items-center bg-surface-muted px-4 py-3 edge-t-strong sm:px-6">
        {draft ? (
          <span className="text-body">
            {draft}
            <span className="chat-caret" />
          </span>
        ) : (
          <Text as="span" tone="muted">
            Pergunte do seu jeito…
          </Text>
        )}
      </div>
    </div>
  );
}

export function ChatQuestion({ children }: { children: ReactNode }) {
  return (
    <div className="chat-enter max-w-10/12 self-end rounded-box bg-accent px-4 py-3 text-accent-ink edge-thin">
      <Text>{children}</Text>
    </div>
  );
}

export function ChatToolCall({ name, label, result }: { name: string; label: string; result: string | null }) {
  return (
    <div className="chat-enter flex items-start gap-3 self-start rounded-control bg-surface-muted px-4 py-2 edge-thin">
      <span aria-hidden="true" className={cx("mt-0.5 size-4 shrink-0", result ? "chat-done" : "chat-spinner")} />
      <div>
        <Text size="caption" weight="bold">
          {label}
        </Text>
        <Text size="caption" font="mono" tone="muted">
          {result ?? `SIA · ${name}`}
        </Text>
      </div>
    </div>
  );
}

export function ChatAnswerLine({ item = false, children }: { item?: boolean; children: ReactNode }) {
  return (
    <div className={cx("chat-enter max-w-11/12", item && "flex gap-2 pl-2")}>
      {item && <span aria-hidden="true">•</span>}
      <Text>{children}</Text>
    </div>
  );
}

export function ChatActionCard({ title, detail, action }: { title: string; detail: string; action: string }) {
  return (
    <div className="chat-enter flex max-w-11/12 flex-col items-start gap-3 self-start rounded-box bg-surface p-4 edge-strong shadow-raised-sm">
      <div>
        <Text weight="bold">{title}</Text>
        <Text size="caption" tone="muted">
          {detail}
        </Text>
      </div>
      <span className="rounded-control bg-positive px-3 py-2 text-caption font-bold text-positive-ink label-case edge-thin">
        {action}
      </span>
    </div>
  );
}

export function ChatThinking() {
  return (
    <span aria-hidden="true" className="chat-thinking">
      <span />
      <span />
      <span />
    </span>
  );
}
