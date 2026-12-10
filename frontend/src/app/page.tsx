import Link from "next/link";

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-3xl p-8">
      <h1 className="mb-4 text-2xl font-bold">SIA</h1>
      <Link href="/oportunidades" className="underline">
        Ver oportunidades internacionais
      </Link>
    </main>
  );
}
