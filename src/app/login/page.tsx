import { loginAction } from "./actions";

export default async function Login({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <main className="mx-auto mt-24 max-w-sm px-4">
      <form action={loginAction} className="card space-y-4 p-6">
        <h1 className="text-xl font-semibold">Receptionist dashboard</h1>
        {error && <p className="text-sm text-red-600">Invalid email or password, or too many attempts. Try again later.</p>}
        <div><label className="label" htmlFor="email">Email</label><input className="input" id="email" name="email" type="email" required autoComplete="username" /></div>
        <div><label className="label" htmlFor="password">Password</label><input className="input" id="password" name="password" type="password" required autoComplete="current-password" /></div>
        <button className="btn w-full" type="submit">Sign in</button>
      </form>
    </main>
  );
}
