import { Suspense } from "react";
import { notFound } from "next/navigation";
import { createClient } from "@supabase/supabase-js";

type Props = { params: Promise<{ slug: string }> };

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
    .from("services").select("*").eq("salon_id", salon.id).order("name");
  const { data: hours } = await db
    .from("opening_hours").select("*").eq("salon_id", salon.id).order("weekday");

  const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

  return (
    <div className="salon">
      <style>{`
        .salon { background: #fff; color: #22101f; font-family: system-ui, sans-serif; }
        .salon header, .salon section, .salon footer { padding: 3rem max(1.25rem, calc((100% - 56rem) / 2)); }
        .salon header, .salon footer { background: ${salon.primary_color}; color: #fff; }
        .salon h1 { font-size: 2.6rem; line-height: 1.1; }
        .salon .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(10rem, 1fr)); gap: 1rem; margin-top: 1rem; }
        .salon .card { border: 1px solid #ddd; border-radius: 1rem; padding: 0.75rem; }
        .salon img { width: 100%; height: 12rem; object-fit: cover; border-radius: 0.75rem; }
        .salon .button { display: inline-block; margin-top: 1.5rem; padding: 0.9rem 1.5rem; border-radius: 2rem; background: ${salon.accent_color}; color: #22101f; font-weight: 700; }
      `}</style>

      <header>
        <p>{salon.name}</p>
        <h1>{salon.tagline}</h1>
        <p>{salon.address}</p>
        <a className="button" href={`https://wa.me/${salon.whatsapp}`}>Book on WhatsApp</a>
      </header>

      <section>
        <h2>Services and prices</h2>
        <div className="grid">
          {services?.map((s) => (
            <div className="card" key={s.id}>
              {s.image_url && <img src={s.image_url} alt={s.name} />}
              <p>{s.name}</p>
              <strong>KSh {s.price.toLocaleString("en-KE")}</strong>
            </div>
          ))}
        </div>
      </section>

      <footer>
        <h2>Opening hours</h2>
        {hours?.map((h) => (
          <p key={h.weekday}>
            {days[h.weekday]}: {h.opens.slice(0, 5)} to {h.closes.slice(0, 5)}
          </p>
        ))}
        <p>Call {salon.phone}</p>
      </footer>
    </div>
  );
}