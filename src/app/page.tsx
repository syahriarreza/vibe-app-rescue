import Link from "next/link";

export default function Home() {
  return (
    <section className="py-16 text-center">
      <h1 className="text-4xl font-bold tracking-tight">Get paid faster.</h1>
      <p className="mx-auto mt-4 max-w-xl text-lg text-slate-600">
        Create professional invoices in seconds, send them to your clients and see
        the moment they are paid.
      </p>
      <div className="mt-8 flex justify-center gap-3">
        <Link
          href="/register"
          className="rounded-md bg-indigo-600 px-5 py-2.5 font-medium text-white hover:bg-indigo-500"
        >
          Start for free
        </Link>
        <Link href="/login" className="rounded-md border bg-white px-5 py-2.5 font-medium hover:bg-slate-50">
          Log in
        </Link>
      </div>
    </section>
  );
}
