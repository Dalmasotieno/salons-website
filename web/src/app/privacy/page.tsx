export default function Privacy() {
  return (
    <main style={{ maxWidth: 640, margin: "0 auto", padding: "40px 20px", fontFamily: "system-ui, sans-serif", lineHeight: 1.6 }}>
      <h1>Privacy notice</h1>
      <h2>What we collect</h2>
      <p>When you book, we collect your name, phone number, chosen services, stylist, date and time.</p>
      <h2>Why we collect it</h2>
      <p>To arrange your appointment and let the salon contact you about it.</p>
      <h2>Who can see it</h2>
      <p>The salon you book with, and the people who run this booking platform. Our database is provided by Supabase and stored in Ireland, outside Kenya. The website is hosted by Vercel. Cloudflare checks that booking requests come from people, not automated programs.</p>
      <p>If you choose to message a salon on WhatsApp, WhatsApp handles that message under its own terms.</p>
      <h2>Your choices</h2>
      <p>You can ask to see, correct or delete your details. Contact the salon you booked with, using the phone number on its booking page.</p>
    </main>
  );
}