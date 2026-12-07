import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { logout } from "./actions";

const nav = [["/", "Overview"], ["/calls", "Calls"], ["/leads", "Leads"], ["/appointments", "Appointments"], ["/faqs", "FAQs"], ["/settings", "AI settings"]];

export default async function Layout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  return (
    <div className="mx-auto max-w-6xl p-4">
      <header className="mb-6 flex flex-wrap items-center gap-2">
        <nav className="flex flex-wrap gap-1">{nav.map(([href, label]) => <Link key={href} href={href} className="btn-ghost">{label}</Link>)}</nav>
        <span className="ml-auto text-sm text-muted-foreground">{user.email}</span>
        <form action={logout}><button className="btn-ghost">Sign out</button></form>
      </header>
      {children}
    </div>
  );
}
