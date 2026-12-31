import { Brand } from "@/components/Logo";
import { go } from "@/shared/navigation";

export function NoGame({ billId, title, text, action }: {
  billId: string;
  title: string;
  text: string;
  action: { label: string; view: string };
}) {
  return (
    <main className="app">
      <header className="topbar"><Brand /></header>
      <div style={{ marginTop: 12 }}>
        <h1 className="h-screen">{title}</h1>
        <p className="lede" style={{ marginTop: 10 }}>{text}</p>
      </div>
      <div className="stack" style={{ marginTop: "auto" }}>
        <button className="btn btn-primary btn-block" onClick={() => go(`/b/${billId}/${action.view}`)}>{action.label}</button>
        <button className="btn btn-ghost btn-block" onClick={() => go(`/b/${billId}`)}>Volver a la salida</button>
      </div>
    </main>
  );
}
