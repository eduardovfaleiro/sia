import type { ReactNode } from "react";

export type Field = {
  label: string;
  value: ReactNode;
};

export function FieldList({ fields }: { fields: Field[] }) {
  return (
    <dl className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-2 sm:gap-x-6">
      {fields.map((field) => (
        <div key={field.label} className="contents">
          <dt className="font-mono text-caption font-bold label-case text-ink-muted pt-0.5">{field.label}</dt>
          <dd className="min-w-0 text-body wrap-anywhere">{field.value}</dd>
        </div>
      ))}
    </dl>
  );
}
