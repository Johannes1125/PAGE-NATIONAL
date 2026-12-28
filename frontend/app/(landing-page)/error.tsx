"use client";

import Link from "next/link";

export default function PageError({ unstable_retry }: { unstable_retry: () => void }) {
  return (
    <section className="mx-auto max-w-xl px-6 py-16 text-center">
      <h1 className="text-2xl font-bold">We couldn’t load this page.</h1>
      <p className="my-4" role="alert">Try again or choose another page from the menu.</p>
      <button type="button" className="min-h-11 rounded-lg bg-[#143152] px-5 text-white" onClick={() => unstable_retry()}>
        Try again
      </button>
      <Link href="/" className="ml-4 inline-flex min-h-11 items-center underline">Go to home page</Link>
    </section>
  );
}
