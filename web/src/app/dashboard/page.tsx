"use client";

import { useEffect, useState } from "react";
import { createClient } from "@supabase/supabase-js";

const db = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
);

type Salon = { id: string; name: string; timezone: string };
type Booking = {
  id: string;
  customer_name: string;
  customer_phone: string;
  starts_at: string;
  status: string;
  staff: { name: string } | null;
  booking_services: { name: string; price: number }[];
};

const box = { display: "block", width: "100%", padding: 10, margin: "6px 0 12px", font: "inherit" };
const btn = { padding: "8px 14px", marginRight: 8, font: "inherit", cursor: "pointer" };

export default function Dashboard() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [signedIn, setSignedIn] = useState(false);
  const [salon, setSalon] = useState<Salon | null>(null);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [message, setMessage] = useState("");

  async function load() {
    const { data: auth } = await db.auth.getSession();
    setSignedIn(!!auth.session);
    if (!auth.session) return;

    const { data: member, error } = await db
      .from("salon_members").select("salons(id,name,timezone)").limit(1).maybeSingle();
    if (error) return setMessage(error.message);
    const mine = member?.salons as unknown as Salon | undefined;
    if (!mine) return setMessage("This account has no salon yet.");
    setSalon(mine);

    const { data, error: failed } = await db
      .from("bookings")
      .select("id,customer_name,customer_phone,starts_at,status,staff(name),booking_services(name,price)")
      .eq("salon_id", mine.id)
      .neq("status", "cancelled")
      .gte("ends_at", new Date().toISOString())
      .order("starts_at");
    if (failed) return setMessage(failed.message);
    setBookings(data as unknown as Booking[]);
  }

  useEffect(() => {
    load();
  }, []);

  async function signIn() {
    setMessage("");
    const { error } = await db.auth.signInWithPassword({ email, password });
    if (error) return setMessage(error.message);
    load();
  }

  async function signOut() {
    await db.auth.signOut();
    setSignedIn(false);
    setSalon(null);
    setBookings([]);
  }

  async function setStatus(id: string, status: string) {
    if (status === "cancelled" && !window.confirm("Cancel this booking?")) return;
    const { error } = await db.from("bookings").update({ status }).eq("id", id);
    if (error) return setMessage(error.message);
    load();
  }

  if (!signedIn) {
    return (
      <main style={{ maxWidth: 360, margin: "60px auto", padding: 16 }}>
        <h1>Salon owner login</h1>
        <label>Email<input style={box} type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label>Password<input style={box} type="password" value={password} onChange={(e) => setPassword(e.target.value)} /></label>
        <button style={btn} onClick={signIn}>Sign in</button>
        <p role="alert">{message}</p>
      </main>
    );
  }

  return (
    <main style={{ maxWidth: 640, margin: "30px auto", padding: 16 }}>
      <h1>{salon?.name}</h1>
      <a href="/dashboard/settings" style={{ marginRight: 12 }}>Settings</a>
      <button style={btn} onClick={load}>Refresh</button>
      <button style={btn} onClick={signOut}>Sign out</button>
      <p role="alert">{message}</p>
      <h2>Upcoming bookings</h2>
      {bookings.length === 0 && <p>No upcoming bookings.</p>}
      {bookings.map((b) => (
        <div key={b.id} style={{ border: "1px solid #999", borderRadius: 10, padding: 14, marginBottom: 12 }}>
          <strong>
            {new Date(b.starts_at).toLocaleString("en-KE", { timeZone: salon?.timezone, dateStyle: "medium", timeStyle: "short" })}
          </strong>{" "}
          ({b.status})
          <p>{b.customer_name}, {b.customer_phone}</p>
          <p>{b.booking_services.map((s) => s.name).join(", ")} with {b.staff?.name}</p>
          {b.status === "pending" && <button style={btn} onClick={() => setStatus(b.id, "confirmed")}>Confirm</button>}
          {b.status !== "cancelled" && <button style={btn} onClick={() => setStatus(b.id, "cancelled")}>Cancel</button>}
        </div>
      ))}
    </main>
  );
}