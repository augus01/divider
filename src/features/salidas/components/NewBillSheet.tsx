import { useEffect, useRef, useState } from "react";
import { ModalSheet } from "@/components/ModalSheet";
import { useJoinBill } from "@/features/salida";
import { storedName } from "@/shared/storedName";
import { useLocale } from "@/shared/useLocale";
import { SALIDAS_COPY } from "../domain/copy";
import { useNewBill } from "../hooks/useNewBill";

type Mode = "new" | "join";

/** Pide el nombre antes de abrir una salida nueva o de unirse con un código. */
export function NewBillSheet({ trigger, demo, onDismiss, onSession }: {
  trigger: HTMLButtonElement; demo: boolean; onDismiss: () => void; onSession: (uid: string) => void;
}) {
  const locale = useLocale();
  const t = SALIDAS_COPY[locale];
  const [mode, setMode] = useState<Mode>("new");
  const [name, setName] = useState(storedName.get());
  const [code, setCode] = useState("");
  const codeRef = useRef<HTMLInputElement>(null);
  const { busy: creating, error: createError, setError: setCreateError, create } = useNewBill(onSession);
  const { busy: joining, error: joinError, setError: setJoinError, join } = useJoinBill(onSession);
  const busy = creating || joining;
  const error = mode === "join" ? joinError : createError;

  useEffect(() => {
    if (mode === "join") codeRef.current?.focus();
  }, [mode]);

  function switchMode(next: Mode) {
    if (busy) return;
    setMode(next);
    setCreateError(null);
    setJoinError(null);
  }

  function submit() {
    const n = name.trim();
    if (mode === "join") {
      const c = code.trim().toUpperCase();
      if (!c) return setJoinError(t.codeRequired);
      if (!n) return setJoinError(t.nameRequired);
      storedName.set(n);
      void join(c, n);
      return;
    }
    if (!n) return setCreateError(t.nameRequired);
    storedName.set(n);
    void create(n, demo);
  }

  return (
    <ModalSheet labelledBy="ask-title" trigger={trigger} onDismiss={onDismiss} dismissible={!busy}>
      <form className="sheet" onSubmit={(e) => { e.preventDefault(); submit(); }}>
        {!demo && (
          <div className="tabs" role="tablist" aria-label={t.sheetModeAria}>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "new"}
              className={`tab${mode === "new" ? " on" : ""}`}
              onClick={() => switchMode("new")}
              disabled={busy}
            >
              {t.newOuting}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "join"}
              className={`tab${mode === "join" ? " on" : ""}`}
              onClick={() => switchMode("join")}
              disabled={busy}
            >
              {t.joinMode}
            </button>
          </div>
        )}
        <h2 id="ask-title" style={{ fontSize: 28, letterSpacing: "-.03em" }}>
          {mode === "join" ? t.joinTitle : t.askTitle}
        </h2>
        <p className="lede" style={{ fontSize: 15 }}>
          {mode === "join" ? t.joinSubtitle : t.askSubtitle}
        </p>
        {mode === "join" && (
          <label className="field-label">
            <span className="eyebrow">{t.codeLabel}</span>
            <input ref={codeRef} className="field mono" value={code} maxLength={8} placeholder="4F2K9A"
              autoCapitalize="characters" autoComplete="off" style={{ fontSize: 20, letterSpacing: ".08em" }}
              onChange={(e) => setCode(e.target.value.toUpperCase())} />
          </label>
        )}
        <label className="field-label">
          <span className="eyebrow">{t.yourName}</span>
          <input className="field" data-sheet-focus value={name} maxLength={40} placeholder={t.namePlaceholder} autoComplete="given-name"
            onChange={(e) => setName(e.target.value)} />
        </label>
        {error && <div className="error" role="alert">{error}</div>}
        <button className="btn btn-primary btn-block" type="submit" disabled={busy}>
          {busy && <span className="spinner" />} {mode === "join" ? t.joinBtn : t.continueBtn}
        </button>
        <button className="btn btn-ghost btn-block" type="button" onClick={onDismiss} disabled={busy}>{t.cancel}</button>
      </form>
    </ModalSheet>
  );
}
