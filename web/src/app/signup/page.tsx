"use client";

import { useState } from "react";
import { createClient } from "@supabase/supabase-js";

const db = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
);

const box = { display: "block", width: "100%", padding: 10, margin: "6px 0 12px", font: "inherit" };

export default function Signup() {
  const [salonName, setSalonName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function signUp() {
    if (!salonName.trim()) return setMessage("Enter your salon name.");
    setBusy(true);
    setMessage("");

    let { data, error } = await db.auth.signUp({ email, password });
    if (error?.code === "user_already_exists") {
      ({ data, error } = await db.auth.signInWithPassword({ email, password }));
    }
    if (error || !data.session) {
      setBusy(false);
      return setMessage(error?.message ?? "Check your email to confirm your account.");
    }

    const { data: member, error: lookup } = await db
      .from("salon_members").select("salon_id").limit(1).maybeSingle();
    const failed = lookup ?? (member ? null : (await db.rpc("create_salon", { salon_name: salonName.trim() })).error);
    if (failed) {
      setBusy(false);
      return setMessage(failed.message);
    }
    window.location.href = "/dashboard";
  }

  return (
    <main style={{ maxWidth: 360, margin: "60px auto", padding: 16 }}>
      <h1>Create your salon page</h1>
      <label>Salon name<input style={box} value={salonName} onChange={(e) => setSalonName(e.target.value)} /></label>
      <label>Email<input style={box} type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
      <label>Password<input style={box} type="password" value={password} onChange={(e) => setPassword(e.target.value)} /></label>
      <button style={{ padding: "8px 14px", font: "inherit" }} disabled={busy} onClick={signUp}>Sign up</button>
      <p role="alert">{message}</p>
      <p>Already registered? <a href="/dashboard">Sign in</a></p>
    </main>
  );
}