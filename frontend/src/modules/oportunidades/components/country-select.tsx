"use client";

import { useRouter } from "next/navigation";

export type CountryOption = { value: string; label: string; href: string };

type CountrySelectProps = {
  id: string;
  options: CountryOption[];
  value: string;
};

export function CountrySelect({ id, options, value }: CountrySelectProps) {
  const router = useRouter();

  function navigate(selected: string) {
    const option = options.find((candidate) => candidate.value === selected);
    if (option) router.push(option.href, { scroll: false });
  }

  return (
    <div className="relative">
      <select
        id={id}
        key={value}
        defaultValue={value}
        onChange={(event) => navigate(event.target.value)}
        className="min-h-11 w-full cursor-pointer appearance-none rounded-control edge-strong bg-surface pr-10 pl-3 font-bold text-ink shadow-raised-sm"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <span aria-hidden="true" className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2">
        ▾
      </span>
    </div>
  );
}
