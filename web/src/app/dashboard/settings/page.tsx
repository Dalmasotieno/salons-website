"use client";

import { useEffect, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import HoursStaff from "./HoursStaff";
import TimeOff from "./TimeOff";

const db = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
);

type Salon = { id: string; slug: string; name: string; tagline: string | null; address: string | null; phone: string | null; whatsapp: string | null; published: boolean };
type Service = { id: string; name: string; price: number; duration_min: number };

const box = { display: "block", width: "100%", padding: 10, margin: "6px 0 12px", font: "inherit" };
const btn = { padding: "8px 14px", marginRight: 8, font: "inherit", cursor: "pointer" };
const fields = [["name", "Salon name"], ["tagline", "Tagline"], ["address", "Address"], ["phone", "Phone"], ["whatsapp", "WhatsApp number"]] as const;

export default function Settings() {
  const [salon, setSalon] = useState<Salon | null>(null);
  const [services, setServices] = useState<Service[]>([]);
  const [added, setAdded] = useState({ name: "", price: "", minutes: "60" });
  const [message, setMessage] = useState("Loading...");

  async function loadServices(id: string) {
    const { data, error } = await db.from("services").select("id,name,price,duration_min").eq("salon_id", id).order("name");
    if (error) return setMessage(error.message);
    setServices(data);
  }

  useEffect(() => {
    (async () => {
      const { data, error } = await db.from("salon_members").select("salons(*)").limit(1).maybeSingle();
      const mine = data?.salons as unknown as Salon | undefined;
      if (error || !mine) return setMessage("Please sign in from the dashboard first.");
      setSalon(mine);
      setMessage("");
      loadServices(mine.id);
    })();
  }, []);

  if (!salon) return <p style={{ padding: 24 }}>{message} <a href="/dashboard">Dashboard</a></p>;

  async function save(published: boolean) {
    if (!salon) return;
    if (!salon.name.trim()) return setMessage("Enter the salon name.");
    if (published && (!salon.address || !salon.phone || !services.length))
      return setMessage("Add an address, phone and at least one service before publishing.");
    const { name, tagline, address, phone } = salon;
    const whatsapp = (salon.whatsapp ?? "").replace(/\D/g, "").replace(/^0/, "254");
    const { error } = await db.from("salons").update({ name, tagline, address, phone, whatsapp, published }).eq("id", salon.id);
    if (error) return setMessage(error.message);
    setSalon({ ...salon, whatsapp, published });
    setMessage("Saved.");
  }

  async function addService() {
    if (!salon) return;
    const price = Number(added.price);
    const duration_min = Number(added.minutes);
    if (!added.name.trim() || added.price === "" || !Number.isInteger(price) || price < 0 || !Number.isInteger(duration_min) || duration_min < 5 || duration_min > 720)
      return setMessage("Enter a name, a whole-number price and 5 to 720 minutes.");
    const { error } = await db.from("services").insert({ salon_id: salon.id, name: added.name.trim(), price, duration_min });
    if (error) return setMessage(error.message);
    setAdded({ name: "", price: "", minutes: "60" });
    setMessage("Service added.");
    loadServices(salon.id);
  }

  async function remove(id: string) {
    if (!salon || !window.confirm("Delete this service?")) return;
    const { error } = await db.from("services").delete().eq("id", id);
    if (error) return setMessage(error.message);
    loadServices(salon.id);
  }

  return (
    <main style={{ maxWidth: 640, margin: "30px auto", padding: 16 }}>
      <a href="/dashboard">← Bookings</a>
      <h1>Settings</h1>
      {fields.map(([key, label]) => (
        <label key={key}>{label}
          <input style={box} value={salon[key] ?? ""} onChange={(e) => setSalon({ ...salon, [key]: e.target.value })} />
        </label>
      ))}
      <button style={btn} onClick={() => save(salon.published)}>Save details</button>

      <h2>Services</h2>
      {services.map((s) => (
        <p key={s.id}>{s.name}, KSh {s.price}, {s.duration_min} min <button style={btn} onClick={() => remove(s.id)}>Delete</button></p>
      ))}
      <label>Service name<input style={box} value={added.name} onChange={(e) => setAdded({ ...added, name: e.target.value })} /></label>
      <label>Price (KSh)<input style={box} type="number" value={added.price} onChange={(e) => setAdded({ ...added, price: e.target.value })} /></label>
      <label>Minutes<input style={box} type="number" value={added.minutes} onChange={(e) => setAdded({ ...added, minutes: e.target.value })} /></label>
      <button style={btn} onClick={addService}>Add service</button>

      <HoursStaff salonId={salon.id} />
      <TimeOff salonId={salon.id} />
      <h2>{salon.published ? "Your page is live" : "Your page is hidden"}</h2>
      <button style={btn} onClick={() => save(!salon.published)}>{salon.published ? "Unpublish" : "Publish"}</button>
      {salon.published && <a href={`/${salon.slug}`}>View /{salon.slug}</a>}
      <p role="alert">{message}</p>
    </main>
  );
}