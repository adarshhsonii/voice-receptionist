import { Wave } from "@/components/wave";
import { loginAction } from "./actions";

export default async function Login({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <main className="min-h-screen md:grid md:grid-cols-[1.1fr_1fr]">
      <section className="flex flex-col justify-between gap-10 bg-primary p-8 text-primary-foreground md:p-14" aria-hidden="true">
        <p className="font-display text-xl font-bold">Front desk console</p>
        <div className="space-y-3 overflow-hidden">
          {["a1", "b2", "c3", "d4", "e5"].map((id, i) => (
            <div key={id} style={{ marginLeft: `${i * 9}%` }} className="text-primary-foreground [&_span.bg-primary]:bg-primary-foreground"><Wave id={id} seconds={150 - i * 22} /></div>
          ))}
        </div>
        <p className="max-w-sm font-display text-3xl font-bold leading-tight">Every call answered, every callback kept.</p>
      </section>
      <section className="flex items-center p-8 md:p-14">
        <form action={loginAction} className="w-full max-w-sm space-y-5">
          <h1 className="text-3xl font-extrabold">Sign in</h1>
          {error && <p role="alert" className="border-l-4 border-signal pl-3 text-sm text-signal">That email and password did not match, or there were too many tries. Wait a few minutes and try again.</p>}
          <div><label className="label" htmlFor="email">Email</label><input className="input" id="email" name="email" type="email" required autoComplete="username" /></div>
          <div><label className="label" htmlFor="password">Password</label><input className="input" id="password" name="password" type="password" required autoComplete="current-password" /></div>
          <button className="btn w-full" type="submit">Sign in</button>
        </form>
      </section>
    </main>
  );
}
