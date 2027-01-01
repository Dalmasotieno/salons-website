"use client";

import { useRef, useState } from "react";
import { createClient } from "@supabase/supabase-js";

type Service = { id: string; name: string; price: number };
type Staff = { id: string; name: string };

const db = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
);

export default function Booking({ slug, services, staff, whatsapp }: { slug: string; services: Service[]; staff: Staff[]; whatsapp: string | null }) {
  const [chosen, setChosen] = useState<string[]>([]);
  const [stylist, setStylist] = useState("");
  const [day, setDay] = useState("");
  const [times, setTimes] = useState<string[]>([]);
  const [time, setTime] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const latest = useRef(0);

  const total = services.filter((s) => chosen.includes(s.id)).reduce((sum, s) => sum + s.price, 0);

  async function loadTimes(ids: string[], who: string, date: string) {
    const request = ++latest.current;
    setTime("");
    setTimes([]);
    setMessage("");
    if (!ids.length || !date) return;
    const { data, error } = await db.rpc("free_slots", {
      p_slug: slug, p_day: date, p_services: ids, p_staff: who || null,
    });
    if (request !== latest.current) return;
    if (error) return setMessage("We could not load the free times. Please try again.");
    const rows = (data ?? []) as { slot: string }[];
    const free = [...new Set(rows.map((r) => r.slot.slice(0, 5)))];
    setTimes(free);
    if (!free.length) setMessage("No free times on that day. Please try another date.");
  }

  async function book() {
    if (!chosen.length || !day || !time) return setMessage("Choose a service, date and time.");
    setBusy(true);
    const { error } = await db.rpc("book_slot", {
      p_slug: slug, p_day: day, p_time: time, p_services: chosen,
      p_name: name, p_phone: phone, p_staff: stylist || null,
    });
    setBusy(false);
    if (error) return setMessage(error.message);
    setTimes([]);
    setTime("");
    setMessage(`✅ Request received for ${day} at ${time}. The salon will confirm it.`);
  }

  return (
    <section id="book" className="booking">
      <h2>Book your visit</h2>
      {services.map((s) => (
        <label className="service" key={s.id}>
          <input
            type="checkbox"
            checked={chosen.includes(s.id)}
            onChange={(e) => {
              const ids = e.target.checked ? [...chosen, s.id] : chosen.filter((id) => id !== s.id);
              setChosen(ids);
              loadTimes(ids, stylist, day);
            }}
          />
          <span>{s.name}</span>
          <strong>KSh {s.price.toLocaleString("en-KE")}</strong>
        </label>
      ))}
      <p id="total">{chosen.length ? `Total: KSh ${total.toLocaleString("en-KE")}` : "No services selected yet"}</p>

      <div className="fields">
        <label>Stylist
          <select value={stylist} onChange={(e) => { setStylist(e.target.value); loadTimes(chosen, e.target.value, day); }}>
            <option value="">Any available</option>
            {staff.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </label>
        <label>Date
          <input
            type="date"
            value={day}
            onFocus={(e) => (e.currentTarget.min = new Date().toLocaleDateString("en-CA"))}
            onChange={(e) => { setDay(e.target.value); loadTimes(chosen, stylist, e.target.value); }}
          />
        </label>
        <label>Time
          <select value={time} onChange={(e) => setTime(e.target.value)}>
            <option value="">Choose a time</option>
            {times.map((t) => <option key={t}>{t}</option>)}
          </select>
        </label>
        <label>Your name<input value={name} onChange={(e) => setName(e.target.value)} /></label>
        <label>Phone number<input type="tel" placeholder="07XX XXX XXX" value={phone} onChange={(e) => setPhone(e.target.value)} /></label>
      </div>

      <p id="error" role="alert">{message} {whatsapp && message.startsWith("✅") && <a href={`https://wa.me/${whatsapp}?text=${encodeURIComponent(`Hello, I am ${name}. I have just sent a booking request. Please confirm it.`)}`}>Tell us on WhatsApp</a>}</p>
      <button className="button" id="send" disabled={busy} onClick={book}>Book my space</button>
      <p>We only use your details for your booking. <a href="/privacy">Privacy notice</a></p>
    </section>
  );
}