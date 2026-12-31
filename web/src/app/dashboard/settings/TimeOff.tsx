"use client";

import { useEffect, useState } from "react";
import { createClient } from "@supabase/supabase-js";

const db = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
);

const field = { padding: 8, marginRight: 8, font: "inherit" };
const show = (value: string | number) =>
  new Date(value).toLocaleDateString("en-KE", { timeZone: "Africa/Nairobi", dateStyle: "medium" });

type Block = { id: string; starts_at: string; ends_at: string };

export default function TimeOff({ salonId }: { salonId: string }) {
  const [blocks, setBlocks] = useState<Block[]>([]);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [message, setMessage] = useState("");

  async function load() {
    const { data, error } = await db.from("time_off").select("id,starts_at,ends_at")
      .eq("salon_id", salonId).is("staff_id", null)
      .gt("ends_at", new Date().toISOString()).order("starts_at");
    if (error) return setMessage(error.message);
    setBlocks(data);
  }

  useEffect(() => {
    load();
  }, [salonId]);

  async function block() {
    const last = to || from;
    if (!from || last < from) return setMessage("Choose the dates to close.");
    const starts_at = `${from}T00:00:00+03:00`;
    const ends_at = new Date(Date.parse(`${last}T00:00:00+03:00`) + 86400000).toISOString();
    const { error } = await db.from("time_off").insert({ salon_id: salonId, starts_at, ends_at });
    if (error) return setMessage(error.message);
    const { count } = await db.from("bookings").select("id", { count: "exact", head: true })
      .eq("salon_id", salonId).in("status", ["pending", "confirmed"])
      .lt("starts_at", ends_at).gt("ends_at", starts_at);
    setMessage(count ? `Blocked. ${count} existing booking(s) fall on these dates. Please contact those clients.` : "Blocked.");
    setFrom("");
    setTo("");
    load();
  }

  async function remove(id: string) {
    const { error } = await db.from("time_off").delete().eq("id", id);
    setMessage(error ? error.message : "Dates reopened.");
    load();
  }

  return (
    <section>
      <h2>Closed dates</h2>
      {blocks.map((b) => (
        <p key={b.id}>
          {show(b.starts_at)} to {show(Date.parse(b.ends_at) - 1)}{" "}
          <button style={field} onClick={() => remove(b.id)}>Remove</button>
        </p>
      ))}
      <label>From <input style={field} type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
      <label>To <input style={field} type="date" value={to} onChange={(e) => setTo(e.target.value)} /></label>
      <button style={field} onClick={block}>Block</button>
      <p role="alert">{message}</p>
    </section>
  );
}