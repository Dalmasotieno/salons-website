export default function Home() {
  const button = { display: "inline-block", padding: "14px 24px", borderRadius: 32, margin: 6, fontWeight: 700, textDecoration: "none" };
  return (
    <main style={{ minHeight: "100vh", background: "#3d1340", color: "#fff", fontFamily: "system-ui, sans-serif", textAlign: "center", padding: "96px 20px" }}>
      <h1 style={{ fontSize: "2.4rem", lineHeight: 1.15 }}>Online booking for your salon</h1>
      <p style={{ margin: "16px 0 32px" }}>Get your own booking page and manage appointments in one place.</p>
      <a href="/signup" style={{ ...button, background: "#e8407a", color: "#22101f" }}>Create your salon page</a>
      <a href="/dashboard" style={{ ...button, border: "2px solid #fff", color: "#fff" }}>Owner sign in</a>
    </main>
  );
}
