import Link from "next/link";

export default function HomePage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950 px-6 text-slate-100">
      <section className="w-full max-w-3xl rounded-3xl border border-cyan-300/20 bg-white/[0.06] p-8 text-center">
        <p className="text-sm uppercase tracking-[0.25em] text-cyan-200">Biosafety workflow</p>
        <h1 className="mt-3 text-4xl font-black">Guided multi-agent dashboard</h1>
        <p className="mt-4 text-slate-300">
          The guided implementation has been moved into a dedicated page with split API routes and separate agent calls.
        </p>
        <Link
          href="/guided"
          className="mt-8 inline-flex rounded-xl bg-cyan-300 px-5 py-3 font-bold text-slate-950 transition hover:bg-cyan-200"
        >
          Open guided workflow
        </Link>
      </section>
    </main>
  );
}