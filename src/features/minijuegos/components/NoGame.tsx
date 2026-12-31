import { LanguageToggle } from "@/components/LanguageToggle";
import { Brand } from "@/components/Logo";
import { setLocale } from "@/shared/locale";
import { go } from "@/shared/navigation";
import { useLocale } from "@/shared/useLocale";
import { MINIGAMES_UI } from "../domain/uiCopy";

export function NoGame({ billId, title, text, action }: {
  billId: string;
  title: string;
  text: string;
  action: { label: string; view: string };
}) {
  const locale = useLocale();
  const t = MINIGAMES_UI[locale];
  return (
    <main className="app">
      <header className="topbar">
        <Brand />
        <LanguageToggle locale={locale} onChange={setLocale} />
      </header>
      <div style={{ marginTop: 12 }}>
        <h1 className="h-screen">{title}</h1>
        <p className="lede" style={{ marginTop: 10 }}>{text}</p>
      </div>
      <div className="stack" style={{ marginTop: "auto" }}>
        <button className="btn btn-primary btn-block" onClick={() => go(`/b/${billId}/${action.view}`)}>{action.label}</button>
        <button className="btn btn-ghost btn-block" onClick={() => go(`/b/${billId}`)}>{t.backToOuting}</button>
      </div>
    </main>
  );
}
