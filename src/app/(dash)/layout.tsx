import { Nav } from "@/components/nav";
import { requireUser } from "@/lib/auth";
import { logout } from "./actions";

const nav: [string, string][] = [["/", "Today"], ["/calls", "Calls"], ["/leads", "Leads"], ["/appointments", "Appointments"], ["/faqs", "FAQs"], ["/settings", "AI settings"], ["/account", "Account"]];

export default async function Layout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  return (
    <div className="min-h-screen md:grid md:grid-cols-[230px_1fr]">
      <aside className="flex flex-col gap-4 bg-primary p-4 text-primary-foreground md:sticky md:top-0 md:h-screen md:p-5">
        <div className="font-display text-xl font-bold leading-tight">Front desk<br className="hidden md:block" /> console</div>
        <Nav items={nav} />
        <div className="mt-auto hidden text-sm md:block">
          <p className="break-all text-primary-foreground/70">{user.email}</p>
          <form action={logout}><button className="mt-1 underline underline-offset-4 hover:text-white">Sign out</button></form>
        </div>
        <form action={logout} className="md:hidden"><button className="text-sm underline underline-offset-4">Sign out</button></form>
      </aside>
      <main className="min-w-0 p-4 md:p-8">{children}</main>
    </div>
  );
}
