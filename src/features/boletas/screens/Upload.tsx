import { useEffect, useRef, useState } from "react";
import { LanguageToggle } from "@/components/LanguageToggle";
import { prefetchTable } from "@/features/cuenta";
import { prefetchRounds } from "@/features/minijuegos";
import { prefetchPagos } from "@/features/pagos";
import { setLocale, type Locale } from "@/shared/locale";
import { appHref, go } from "@/shared/navigation";
import { useLocale } from "@/shared/useLocale";
import { loadDemoReceipt } from "../api/demo";
import { BOLETAS_COPY } from "../domain/copy";
import { usePhotoRead, type Phase } from "../hooks/usePhotoRead";

const X = <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>;
const GALLERY = <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="16" rx="2" /><circle cx="9" cy="10" r="2" /><path d="M21 16l-5-5-9 9" /></svg>;
const UPLOAD = <svg aria-hidden="true" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 16V4M7 9l5-5 5 5" /><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" /></svg>;

/** Mobile = pantalla táctil sin puntero fino. En desktop no se muestra la vista de cámara. */
const MOBILE_Q = "(pointer: coarse) and (hover: none)";
function useIsMobile() {
  const [m, setM] = useState(() => typeof window !== "undefined" && window.matchMedia(MOBILE_Q).matches);
  useEffect(() => {
    const mq = window.matchMedia(MOBILE_Q);
    const on = () => setM(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return m;
}

/** Paso 1 de 3: foto de la boleta. Mobile abre la cámara en vivo; desktop pide subir la imagen. */
export function Upload({ billId, receiptId }: { billId: string; receiptId?: string }) {
  const locale = useLocale();
  const t = BOLETAS_COPY[locale];
  const isMobile = useIsMobile();
  const suffix = receiptId ? `/${receiptId}` : "";
  const reviewPath = `/b/${billId}/revision${suffix}`;
  const { preview, phase, error, read, setPhase, setError } = usePhotoRead(billId, receiptId, `/b/${billId}/division${suffix}`);
  const demoBusy = useRef(false);

  useEffect(() => { void prefetchTable(billId); void prefetchRounds(billId); void prefetchPagos(billId); }, [billId]);

  async function demo() {
    if (demoBusy.current || phase !== "pick") return;
    demoBusy.current = true;
    setError(null);
    setPhase("reading");
    try {
      await loadDemoReceipt(billId, receiptId);
      await prefetchTable(billId);
      go(`/b/${billId}/division${suffix}`);
    } catch (e) {
      setPhase("pick");
      console.error(e);
      setError(t.demoLoadError);
    } finally {
      demoBusy.current = false;
    }
  }

  const props = {
    locale, reviewPath, equalPath: `/b/${billId}/pareja${suffix}`, closePath: receiptId ? `/b/${billId}` : "/salidas",
    step: receiptId ? t.anotherReceipt : t.step1of3, phase, preview, error, read, demo,
  };
  return isMobile ? <CameraView {...props} /> : <DesktopView {...props} />;
}

type ViewProps = {
  locale: Locale;
  reviewPath: string;
  equalPath: string;
  closePath: string;
  step: string;
  phase: Phase;
  preview: string | null;
  error: string | null;
  read: (f: Blob | undefined) => void;
  demo: () => void;
};

/* ---------------- Mobile: cámara en vivo ---------------- */

function CameraView({ locale, reviewPath, equalPath, closePath, step, phase, preview, error, read, demo }: ViewProps) {
  const t = BOLETAS_COPY[locale];
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [live, setLive] = useState(false);
  const [camError, setCamError] = useState(false);
  const busy = phase !== "pick";

  function stop() {
    streamRef.current?.getTracks().forEach((tr) => tr.stop());
    streamRef.current = null;
    setLive(false);
  }

  // Abre la cámara trasera mientras no haya foto en curso.
  useEffect(() => {
    if (preview || busy) return;
    let cancelled = false;
    if (!navigator.mediaDevices?.getUserMedia) { setCamError(true); return; }
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false })
      .then((stream) => {
        if (cancelled) { stream.getTracks().forEach((tr) => tr.stop()); return; }
        streamRef.current = stream;
        const v = videoRef.current;
        if (v) { v.srcObject = stream; v.play().catch(() => {}); }
        setLive(true);
        setCamError(false);
      })
      .catch(() => { if (!cancelled) setCamError(true); });
    return () => { cancelled = true; stop(); };
  }, [preview, busy]);

  function shoot() {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return;
    const c = document.createElement("canvas");
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    c.getContext("2d")?.drawImage(v, 0, 0);
    c.toBlob((b) => { if (b) { stop(); read(new File([b], "boleta.jpg", { type: "image/jpeg" })); } }, "image/jpeg", 0.92);
  }

  const status = phase === "uploading" ? t.uploading
    : phase === "reading" ? t.reading
    : error || preview ? null
    : camError ? t.tapToOpenCamera
    : t.frameReceipt;

  return (
    <main className="cam">
      <header className="cam-top">
        <a href={appHref(closePath)} className="cam-round" aria-label={t.close}>{X}</a>
        <h1>{t.cameraTitle}</h1>
        <LanguageToggle locale={locale} onChange={setLocale} tone="dark" />
      </header>

      <div className="cam-view">
        {!preview && <video ref={videoRef} className="cam-video" playsInline muted autoPlay aria-hidden="true" />}
        {preview ? <img src={preview} alt={t.photoAlt} /> : null}
        <svg className="cam-frame" aria-hidden="true" viewBox="0 0 270 470" preserveAspectRatio="none" fill="none" stroke="var(--menta)" strokeWidth="4" strokeLinecap="round">
          <path d="M2 34V2h32M236 2h32v32M268 436v32h-32M34 468H2v-32" vectorEffect="non-scaling-stroke" />
        </svg>
        {phase === "reading" && <span className="scan" aria-hidden="true" />}
        {(status || error) && (
          <p className="cam-status" role={error ? "alert" : "status"}>
            <span className="dot" style={{ width: 8, height: 8, background: error ? "var(--brasa)" : "var(--menta)" }} />
            {error ?? status}
          </p>
        )}
      </div>

      <div className="cam-modes">
        <span className="on">{t.modePhoto}</span>
        <a href={appHref(reviewPath)}>{t.modeManual}</a>
        <a href={appHref(equalPath)}>{t.modeEqual}</a>
        <button type="button" disabled={busy} onClick={() => { stop(); demo(); }}>{t.tryDemo}</button>
      </div>

      <div className="cam-controls">
        <label className={`cam-gallery${busy ? " off" : ""}`} aria-label={t.pickGalleryAria}>
          {GALLERY}
          <input type="file" accept="image/*" disabled={busy} className="sr-only" onChange={(e) => {
            const file = e.currentTarget.files?.[0];
            e.currentTarget.value = "";
            stop();
            read(file);
          }} />
        </label>
        {live && !busy ? (
          <button type="button" className="cam-shutter" aria-label={t.takePhotoAria} onClick={shoot} />
        ) : (
          // Sin acceso a la cámara en vivo (o mientras sube): cae a la cámara nativa del sistema.
          <label className={`cam-shutter${busy ? " off" : ""}`} aria-label={t.takePhotoAria}>
            {busy ? <span className="spinner" style={{ width: 28, height: 28, color: "var(--ink)" }} /> : null}
            <input type="file" accept="image/*" capture="environment" disabled={busy} className="sr-only" onChange={(e) => {
              const file = e.currentTarget.files?.[0];
              e.currentTarget.value = "";
              read(file);
            }} />
          </label>
        )}
        <span style={{ width: 52 }} aria-hidden="true" />
      </div>
      <p className="cam-step">{step}</p>
    </main>
  );
}

/* ---------------- Desktop: subir imagen ---------------- */

function DesktopView({ locale, reviewPath, equalPath, closePath, step, phase, preview, error, read, demo }: ViewProps) {
  const t = BOLETAS_COPY[locale];
  const [over, setOver] = useState(false);
  const busy = phase !== "pick";

  // Pegar una captura con Ctrl+V también sirve.
  useEffect(() => {
    function onPaste(e: ClipboardEvent) {
      if (busy) return;
      const item = Array.from(e.clipboardData?.items ?? []).find((i) => i.type.startsWith("image/"));
      const f = item?.getAsFile();
      if (f) read(f);
    }
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [busy, read]);

  return (
    <main className="app up-desk">
      <header className="step-top">
        <a href={appHref(closePath)} className="icon-44" aria-label={t.close}>{X}</a>
        <div className="topbar-right">
          <p className="eyebrow">{step}</p>
          <LanguageToggle locale={locale} onChange={setLocale} />
        </div>
      </header>

      <div>
        <h1 style={{ fontSize: 28, lineHeight: 1.1, letterSpacing: "-.03em" }}>{t.uploadTitle}</h1>
        <p className="lede" style={{ marginTop: 8 }}>{t.uploadSubtitle}</p>
      </div>

      <label
        className={`drop${over ? " over" : ""}${busy ? " off" : ""}`}
        onDragOver={(e) => { e.preventDefault(); if (!busy) setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); if (!busy) read(e.dataTransfer.files?.[0]); }}
      >
        {preview ? (
          <>
            <img src={preview} alt={t.photoAlt} />
            {phase === "reading" && <span className="scan" aria-hidden="true" />}
          </>
        ) : (
          <span className="drop-empty">
            <span className="drop-icon">{UPLOAD}</span>
            <strong>{t.dropStrong}</strong>
            <span className="muted">{t.dropHint}</span>
          </span>
        )}
        <input type="file" accept="image/*" disabled={busy} className="sr-only" onChange={(e) => {
          const file = e.currentTarget.files?.[0];
          e.currentTarget.value = "";
          read(file);
        }} />
      </label>

      {busy && (
        <p className="row" role="status" style={{ gap: 8, justifyContent: "center" }}>
          <span className="spinner" style={{ width: 16, height: 16 }} />
          {phase === "uploading" ? t.uploading : t.reading}
        </p>
      )}
      {error && <p className="drop-error" role="alert">{error}</p>}

      <a href={appHref(reviewPath)} className="btn btn-ghost btn-block">{t.manualBtn}</a>
      <a href={appHref(equalPath)} className="btn btn-ghost btn-block">{t.equalOnlyBtn}</a>
      <button type="button" className="btn btn-ghost btn-block" disabled={busy} onClick={demo}>{t.demoBtnDesktop}</button>
    </main>
  );
}
