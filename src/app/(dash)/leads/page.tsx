import { formatHuman } from "@/lib/time";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { dec, patientView } from "@/lib/patients";
import { setLeadStatus } from "../actions";

export default async function Leads() {
  await requireUser();
  const leads = await db.lead.findMany({ orderBy: { createdAt: "desc" }, take: 200, include: { patient: true } });
  return (
    <div className="card overflow-x-auto p-4">
      <h1 className="mb-3 text-3xl font-extrabold">Leads</h1>
      <table className="table">
        <thead><tr><th>When</th><th>Name</th><th>Phone</th><th>Requirements</th><th>Status</th></tr></thead>
        <tbody>{leads.map((l) => { const p = patientView(l.patient); return (
          <tr key={l.id}>
            <td>{formatHuman(l.createdAt)}</td><td>{p.name ?? "-"}</td><td>{p.phone}</td><td className="max-w-md">{dec(l.requirementsEnc)}</td>
            <td><span className="badge mb-1" data-s={l.status}>{l.status.toLowerCase()}</span><form action={setLeadStatus} className="flex gap-1"><input type="hidden" name="id" value={l.id} />
              <select name="status" defaultValue={l.status} className="input w-auto">{["NEW", "CONTACTED", "CLOSED"].map((s) => <option key={s}>{s}</option>)}</select>
              <button className="btn-ghost">Save</button></form></td>
          </tr>); })}</tbody>
      </table>
    </div>
  );
}
