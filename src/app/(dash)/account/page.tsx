import { requireUser } from "@/lib/auth";
import { changePassword } from "../actions";

export default async function Account({ searchParams }: { searchParams: Promise<{ error?: string; done?: string }> }) {
  const user = await requireUser();
  const { error, done } = await searchParams;
  return (
    <div className="max-w-md space-y-4">
      <h1 className="text-3xl font-extrabold">Account</h1>
      <p className="text-muted-foreground">Signed in as {user.email}.</p>
      <form action={changePassword} className="card space-y-4">
        <h2 className="text-xl font-bold">Change password</h2>
        {done && <p role="status" className="border-l-4 border-primary pl-3 text-sm">Password changed. Other devices were signed out.</p>}
        {error === "current" && <p role="alert" className="border-l-4 border-signal pl-3 text-sm text-signal">The current password is not correct.</p>}
        {error === "locked" && <p role="alert" className="border-l-4 border-signal pl-3 text-sm text-signal">Too many wrong attempts. Wait 15 minutes and try again.</p>}
        {error === "short" && <p role="alert" className="border-l-4 border-signal pl-3 text-sm text-signal">The new password needs at least 12 characters.</p>}
        <div><label className="label" htmlFor="current">Current password</label><input className="input" id="current" name="current" type="password" required autoComplete="current-password" /></div>
        <div><label className="label" htmlFor="next">New password (12 or more characters)</label><input className="input" id="next" name="next" type="password" required minLength={12} autoComplete="new-password" /></div>
        <button className="btn">Save new password</button>
      </form>
    </div>
  );
}
