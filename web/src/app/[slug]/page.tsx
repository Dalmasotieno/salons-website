import { Suspense } from "react";
import { notFound } from "next/navigation";
import { createClient } from "@supabase/supabase-js";
import "./salon.css";
import Booking from "./Booking";

type Props = { params: Promise<{ slug: string }> };
type Perk = { icon: string; title: string; text: string };

export default function Page({ params }: Props) {
  return (
    <Suspense fallback={<p style={{ padding: 24 }}>Loading...</p>}>
      <Salon params={params} />
    </Suspense>
  );
}

async function Salon({ params }: Props) {
  const { slug } = await params;
  const db = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
  );

  const { data: salon, error } = await db
    .from("salons").select("*").eq("slug", slug).maybeSingle();
  if (error) throw new Error(error.message);
  if (!salon) notFound();

  const { data: services } = await db
    .from("services").select("*").eq("salon_id", salon.id).order("price", { ascending: false });
  const { data: hours } = await db
    .from("opening_hours").select("*").eq("salon_id", salon.id).order("weekday");

  const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const perks: Perk[] = salon.perks ?? [];
  const extras = salon.extras ?? {};
  const groups: { from: number; to: number; time: string }[] = [];
  for (const h of hours ?? []) {
    const time = h.opens.slice(0, 5) + " to " + h.closes.slice(0, 5);
    const last = groups[groups.length - 1];
    if (last && last.time === time && last.to === h.weekday - 1) last.to = h.weekday;
    else groups.push({ from: h.weekday, to: h.weekday, time });
  }
  const openText = groups.map((g) => days[g.from] + (g.to > g.from ? " to " + days[g.to] : "") + ", " + g.time).join("; ");
  const whatsapp = `https://wa.me/${(salon.whatsapp ?? "").replace(/\D/g, "")}`;
  const map = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(salon.address ?? salon.name)}`;
  const theme = {
    "--plum": salon.primary_color,
    "--pink": salon.accent_color,
    "--hero": salon.hero_url ? `url(${JSON.stringify(salon.hero_url)})` : "none",
  } as React.CSSProperties;

  return (
    <div style={theme}>
      <link
        rel="stylesheet"
        precedence="default"
        href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400;12..96,700&family=Great+Vibes&display=swap"
      />

      <header>
        <nav>
          <strong className="logo">{extras.logo_top ?? salon.name}{extras.logo_sub && <small>{extras.logo_sub}</small>}</strong>
          <div className="menu">
            <a href="#services">Styles &amp; prices</a>
            <a href="#visit">Find us</a>
            <a className="book" href="#book">Book now</a>
          </div>
        </nav>
        <h1>{salon.tagline}</h1>
        {extras.intro && <p>{extras.intro}</p>}
        <div className="actions">
          <a className="button" href="#services">Choose a service</a>{" "}
          <a className="button outline" href={whatsapp}>Chat on WhatsApp</a>
        </div>
        <p className="info">{openText && <>Open {openText}<br /></>}{salon.address}</p>
      </header>

      <main>
        {perks.length > 0 && (
          <section className="perks">
            <h2>Sit back, sip and stay connected</h2>
            {extras.perks_intro && <p>{extras.perks_intro}</p>}
            <ul>
              {perks.map((p) => (
                <li key={p.title}>
                  <span>{p.icon}</span>
                  <strong>{p.title}</strong>
                  {p.text}
                </li>
              ))}
            </ul>
            <a className="button" href="#book">Book your seat</a>
          </section>
        )}

        <section id="services">
          <h2>Services and prices</h2>
          <div id="list">
            {services?.map((s) => (
              <label className="service" key={s.id}>
                {s.image_url && <img src={s.image_url} alt={s.name} />}
                <span>{s.name}</span>
                <strong>KSh {s.price.toLocaleString("en-KE")}</strong>
              </label>
            ))}
          </div>
          {extras.style_note && (
            <p className="note"><strong>Don&apos;t see your style? We&apos;ve got you.</strong> {extras.style_note}<br />
              <a className="button" href={whatsapp}>Chat with us on WhatsApp</a>
            </p>
          )}
        </section>
        <Booking slug={slug} whatsapp={salon.whatsapp} services={services ?? []} staff={(await db.from("staff").select("id,name").eq("salon_id", salon.id).order("name")).data ?? []} />
      </main>

      <footer id="visit">
        <h2>Your next great look is waiting</h2>
        {extras.footer_line && <p>{extras.footer_line}</p>}
        <div className="contact">
          <p><strong>📍 Find us</strong>{salon.address}</p>
          <div>
            <strong>🕗 Opening hours</strong>
            {hours?.map((h) => (
              <div key={h.weekday}>
                {days[h.weekday]}: {h.opens.slice(0, 5)} to {h.closes.slice(0, 5)}
              </div>
            ))}
          </div>
        </div>
        <div className="actions">
          <a className="button" href={map}>Get directions</a>{" "}
          <a className="button outline" href={`tel:${salon.phone}`}>Call {salon.phone}</a>{" "}
          <a className="button outline" href={whatsapp}>WhatsApp us</a>
        </div>
        <p className="copy">© 2026 {salon.name}</p>
      </footer>
    </div>
  );
}