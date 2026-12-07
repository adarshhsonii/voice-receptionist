import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { addService, saveSettingsAction, toggleService } from "../actions";

const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default async function Settings({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  await requireUser();
  const { error } = await searchParams;
  const [s, services] = await Promise.all([getSettings(), db.service.findMany({ orderBy: { name: "asc" } })]);
  return (
    <div className="space-y-6">
      <form action={saveSettingsAction} className="card space-y-3 p-4">
        <h1 className="text-3xl font-extrabold">AI settings</h1>
        {error && <p className="text-sm text-red-600">Not saved: check the values (closing time must be after opening time).</p>}
        <p className="text-sm text-muted-foreground">Applies to the next call. Safety rules (no diagnosis, no promises, emergency guidance) are fixed in code and cannot be edited here.</p>
        <div><label className="label">Business name</label><input className="input" name="clinicName" defaultValue={s.clinicName} required maxLength={100} /></div>
        <div><label className="label">Greeting (optional; the AI/recording notice is added automatically)</label><input className="input" name="greeting" defaultValue={s.greeting} maxLength={300} /></div>
        <div><label className="label">Business information the AI may state (address, departments, countries served, process…)</label><textarea className="input" name="instructions" rows={8} defaultValue={s.instructions} maxLength={4000} /></div>
        <div className="flex flex-wrap gap-3">
          <div><label className="label">Opens</label><input className="input" type="time" name="openTime" defaultValue={s.openTime} required /></div>
          <div><label className="label">Closes</label><input className="input" type="time" name="closeTime" defaultValue={s.closeTime} required /></div>
          <div><label className="label">Slot (min)</label><input className="input" type="number" name="slotMinutes" min={10} max={120} defaultValue={s.slotMinutes} /></div>
          <div><label className="label">Book up to (days)</label><input className="input" type="number" name="horizonDays" min={1} max={180} defaultValue={s.horizonDays} /></div>
          <div><label className="label">Min notice (min)</label><input className="input" type="number" name="minLeadMinutes" min={0} max={1440} defaultValue={s.minLeadMinutes} /></div>
        </div>
        <fieldset className="flex flex-wrap gap-3"><legend className="label">Working days</legend>
          {days.map((d, i) => <label key={d} className="flex items-center gap-1"><input type="checkbox" name="workingDays" value={i} defaultChecked={s.workingDays.includes(i)} />{d}</label>)}
        </fieldset>
        <label className="flex items-center gap-2"><input type="checkbox" name="transferEnabled" defaultChecked={s.transferEnabled} />Allow transfer to a human receptionist</label>
        <button className="btn">Save</button>
      </form>
      <div className="card space-y-3 p-4">
        <h2 className="text-2xl font-extrabold">Services</h2>
        <table className="table"><tbody>{services.map((v) => (
          <tr key={v.id} className={v.active ? "" : "opacity-50"}><td>{v.name}</td><td>{v.durationMin} min</td><td>{v.description}</td>
            <td><form action={toggleService}><input type="hidden" name="id" value={v.id} /><input type="hidden" name="active" value={String(!v.active)} /><button className="btn-ghost">{v.active ? "Disable" : "Enable"}</button></form></td></tr>))}</tbody></table>
        <form action={addService} className="flex flex-wrap gap-2">
          <input className="input w-auto" name="name" placeholder="Service name" required />
          <input className="input w-auto" name="description" placeholder="Description" />
          <input className="input w-24" name="durationMin" type="number" defaultValue={30} min={10} max={240} />
          <button className="btn">Add / update</button>
        </form>
      </div>
    </div>
  );
}
