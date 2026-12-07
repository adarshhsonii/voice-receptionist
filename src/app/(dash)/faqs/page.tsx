import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { addFaq, deleteFaq, toggleFaq } from "../actions";

export default async function Faqs() {
  await requireUser();
  const faqs = await db.faq.findMany({ orderBy: [{ language: "asc" }, { question: "asc" }] });
  return (
    <div className="space-y-6">
      <form action={addFaq} className="card space-y-3 p-4">
        <h1 className="text-2xl font-extrabold">Add an FAQ</h1>
        <p className="text-sm text-muted-foreground">Answers are spoken to callers. Do not include diagnoses, guaranteed outcomes, or prices you have not confirmed.</p>
        <input className="input" name="question" placeholder="Question" required maxLength={500} />
        <textarea className="input" name="answer" placeholder="Answer" required maxLength={2000} rows={3} />
        <select className="input w-auto" name="language"><option value="en">English</option><option value="hi">Hindi</option></select>
        <button className="btn">Add</button>
      </form>
      <div className="card overflow-x-auto p-4">
        <table className="table">
          <thead><tr><th>Lang</th><th>Question</th><th>Answer</th><th /></tr></thead>
          <tbody>{faqs.map((f) => (
            <tr key={f.id} className={f.active ? "" : "opacity-50"}>
              <td>{f.language}</td><td>{f.question}</td><td className="max-w-md">{f.answer}</td>
              <td className="flex gap-1">
                <form action={toggleFaq}><input type="hidden" name="id" value={f.id} /><input type="hidden" name="active" value={String(!f.active)} /><button className="btn-ghost">{f.active ? "Disable" : "Enable"}</button></form>
                <form action={deleteFaq}><input type="hidden" name="id" value={f.id} /><button className="btn-ghost">Delete</button></form>
              </td>
            </tr>))}</tbody>
        </table>
      </div>
    </div>
  );
}
