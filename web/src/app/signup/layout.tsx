import "../panel.css";

export default function Layout({ children }: { children: React.ReactNode }) {
  return <div className="panel">{children}</div>;
}
