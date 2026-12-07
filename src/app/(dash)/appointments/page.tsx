import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { patientView } from "@/lib/patients";
import { formatHuman } from "@/lib/time";
import { setAppointmentStatus } from "../actions";

export default async function Appointments() {
  await requireUser();
  const rows = await db.appointment.findMany({ orderBy: { startsAt: "desc" }, take: 200, include: { patient: true, service: true } });
  return (
    <div className="card overflow-x-auto p-4">
      <h1 className="mb-3 text-3xl font-extrabold">Appointments</h1>
      <table className="table">
        <thead><tr><th>When</th><th>Patient</th><th>Phone</th><th>Service</th><th>Status</th><th /></tr></thead>
        <tbody>{rows.map((a) => { const p = patientView(a.patient); return (
          <tr key={a.id}>
            <td>{formatHuman(a.startsAt)}</td><td>{p.name ?? "-"}</td><td>{p.phone}</td><td>{a.service.name}</td><td><span className="badge" data-s={a.status}>{a.status.replace("_"," ").toLowerCase()}</span></td>
            <td>{a.status === "BOOKED" && (
              <form action={setAppointmentStatus} className="flex gap-1"><input type="hidden" name="id" value={a.id} />
                {(["COMPLETED", "NO_SHOW", "CANCELLED"] as const).map((s) => <button key={s} name="status" value={s} className="btn-ghost">{s.replace("_", " ").toLowerCase()}</button>)}
              </form>)}</td>
          </tr>); })}</tbody>
      </table>
    </div>
  );
}
