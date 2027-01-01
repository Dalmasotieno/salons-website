import { createClient } from "@supabase/supabase-js";

const fail = (error: string) => Response.json({ error }, { status: 400 });

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (!body?.token) return fail("Please complete the security check.");

  const check = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    method: "POST",
    body: new URLSearchParams({
      secret: process.env.TURNSTILE_SECRET_KEY!,
      response: String(body.token),
    }),
  });
  const result = await check.json();
  if (!result.success) return fail("The security check failed. Please try again.");

  const db = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SECRET_KEY!,
    { auth: { persistSession: false } }
  );
  const { error } = await db.rpc("book_slot", {
    p_slug: body.slug,
    p_day: body.day,
    p_time: body.time,
    p_services: body.services,
    p_name: body.name,
    p_phone: body.phone,
    p_staff: body.staff || null,
  });
  if (error) {
    return fail(error.code === "P0001" ? error.message : "We could not save your booking. Please try again.");
  }
  return Response.json({ ok: true });
}