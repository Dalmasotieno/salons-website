"use client";

import { useEffect, useState } from "react";
import { createClient } from "@supabase/supabase-js";

const db = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
);

const names = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const field = { padding: 8, marginRight: 8, font: "inherit" };

type Day = { open: boolean; opens: string; closes: string };
type Person = { id: string; name: string; active: boolean };

export default function HoursStaff({ salonId }: { salonId: string }) {
  const [days, setDays] = useState<Day[]>([]);
  const [staff, setStaff] = useState<Person[]>([]);
  const [newName, setNewName] = useState("");
  const [message, setMessage] = useState("");

  async function loadStaff() {
    const { data, error } = await db.from("staff").select("id,name,active").eq("salon_id", salonId).order("name");
    if (error) return setMessage(error.message);
    setStaff(data);
  }

  useEffect(() => {
    (async () => {
      const { data, error } = await db.from("opening_hours").select("*").eq("salon_id", salonId);
      if (error) return setMessage(error.message);
      setDays(names.map((_, weekday) => {
        const h = data.find((x) => x.weekday === weekday);
        return { open: !!h, opens: h?.opens.slice(0, 5) ?? "08:00", closes: h?.closes.slice(0, 5) ?? "19:00" };
      }));
      loadStaff();
    })();
  }, [salonId]);

  function change(i: number, part: Partial<Day>) {
    setDays(days.map((d, n) => (n === i ? { ...d, ...part } : d)));
  }

  async function saveHours() {
    if (days.some((d) => d.open && !(d.opens && d.closes && d.closes > d.opens)))
      return setMessage("Closing time must be after opening time.");
    const open = days.flatMap((d, weekday) => (d.open ? [{ salon_id: salonId, weekday, opens: d.opens, closes: d.closes }] : []));
    const closed = days.flatMap((d, weekday) => (d.open ? [] : [weekday]));
    if (open.length) {
      const { error } = await db.from("opening_hours").upsert(open);
      if (error) return setMessage(error.message);
    }
    if (closed.length) {
      const { error } = await db.from("opening_hours").delete().eq("salon_id", salonId).in("weekday", closed);
      if (error) return setMessage(error.message);
    }
    setMessage("Hours saved.");
  }

  async function addPerson() {
    if (!newName.trim()) return setMessage("Enter the stylist's name.");
    const { error } = await db.from("staff").insert({ salon_id: salonId, name: newName.trim() });
    if (error) return setMessage(error.message);
    setNewName("");
    setMessage("Stylist added.");
    loadStaff();
  }

  async function update(id: string, part: Partial<Person>) {
    const { error } = await db.from("staff").update(part).eq("id", id);
    setMessage(error ? error.message : "Stylist saved.");
    loadStaff();
  }

  return (
    <section>
      <h2>Opening hours</h2>
      {days.map((d, i) => (
        <p key={names[i]}>
          <label style={{ display: "inline-block", width: 130 }}>
            <input type="checkbox" checked={d.open} onChange={(e) => change(i, { open: e.target.checked })} /> {names[i]}
          </label>
          {d.open ? (
            <>
              <input style={field} type="time" value={d.opens} onChange={(e) => change(i, { opens: e.target.value })} />
              <input style={field} type="time" value={d.closes} onChange={(e) => change(i, { closes: e.target.value })} />
            </>
          ) : "Closed"}
        </p>
      ))}
      <button style={field} onClick={saveHours}>Save hours</button>

      <h2>Stylists</h2>
      {staff.map((p) => (
        <p key={p.id}>
          <input style={field} defaultValue={p.name} onBlur={(e) => {
            const name = e.target.value.trim();
            if (name && name !== p.name) update(p.id, { name });
          }} />
          <button style={field} onClick={() => update(p.id, { active: !p.active })}>
            {p.active ? "Deactivate" : "Activate"}
          </button>
        </p>
      ))}
      <input style={field} placeholder="New stylist name" value={newName} onChange={(e) => setNewName(e.target.value)} />
      <button style={field} onClick={addPerson}>Add stylist</button>
      <p role="alert">{message}</p>
    </section>
  );
}