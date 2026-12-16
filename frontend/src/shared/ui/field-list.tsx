import type { ReactNode } from "react";

export type Field = {
  label: string;
  value: ReactNode;
};

export function FieldList({ fields }: { fields: Field[] }) {
  return (
    <dl className="grid grid-cols-1 gap-x-6 gap-y-1 sm:grid-cols-[max-content_1fr] sm:gap-y-2">
      {fields.map((field) => (
        <div key={field.label} className="contents">
          <dt className="font-mono text-caption font-bold label-case text-ink-muted sm:pt-0.5">{field.label}</dt>
          <dd className="mb-2 text-body sm:mb-0">{field.value}</dd>
        </div>
      ))}
    </dl>
  );
}
