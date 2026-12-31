import { lazy, startTransition, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { checkSession } from "@/features/cuenta";
import { errorMessage } from "@/shared/errors";
import { SHARED_COPY } from "@/shared/i18n";
import { setLocale } from "@/shared/locale";
import { useLocale } from "@/shared/useLocale";
import { LanguageToggle } from "@/components/LanguageToggle";
import { Brand } from "@/components/Logo";
import { LogoLoader } from "@/components/LogoLoader";
import { PrivacyFooter } from "@/components/PrivacyFooter";
import { Home } from "@/features/inicio/screens/Home";
import { Salidas } from "@/features/salidas/screens/Salidas";
import "./privacy.css";

const tabScreens = {
  Mesa: () => import("@/features/mesa/screens/Mesa").then((m) => ({ default: m.Mesa })),
  Ronda: () => import("@/features/minijuegos/screens/Ronda").then((m) => ({ default: m.Ronda })),
  Invitar: () => import("@/features/mesa/screens/Invitar").then((m) => ({ default: m.Invitar })),
};
const otherScreens = {
  Join: () => import("@/features/mesa/screens/Join").then((m) => ({ default: m.Join })),
  Upload: () => import("@/features/boletas/screens/Upload").then((m) => ({ default: m.Upload })),
  Dividir: () => import("@/features/boletas/screens/Dividir").then((m) => ({ default: m.Dividir })),
  Review: () => import("@/features/boletas/screens/Review").then((m) => ({ default: m.Review })),
  Reflejos: () => import("@/features/minijuegos/screens/Reflejos").then((m) => ({ default: m.Reflejos })),
  Ranking: () => import("@/features/minijuegos/screens/Ranking").then((m) => ({ default: m.Ranking })),
  Privacidad: () => import("@/features/privacidad/screens/Privacidad").then((m) => ({ default: m.Privacidad })),
  Grupo: () => import("@/features/grupos/screens/Grupo").then((m) => ({ default: m.Grupo })),
  JoinGroup: () => import("@/features/grupos/screens/JoinGroup").then((m) => ({ default: m.JoinGroup })),
};
const Join = lazy(otherScreens.Join);
const Upload = lazy(otherScreens.Upload);
const Dividir = lazy(otherScreens.Dividir);
const Review = lazy(otherScreens.Review);
const Mesa = lazy(tabScreens.Mesa);
const Ronda = lazy(tabScreens.Ronda);
const Reflejos = lazy(otherScreens.Reflejos);
const Ranking = lazy(otherScreens.Ranking);
const Invitar = lazy(tabScreens.Invitar);
const Privacidad = lazy(otherScreens.Privacidad);
const Grupo = lazy(otherScreens.Grupo);
const JoinGroup = lazy(otherScreens.JoinGroup);

function preloadTableTabs() {
  for (const load of Object.values(tabScreens)) load().catch(() => { /* se reintenta al abrirla */ });
}

type BillView = "upload" | "choose" | "review" | "items" | "equal" | "invite" | "table" | "summary" | "ronda" | "reflejos" | "ranking" | "minijuegos";
type Route =
  | { name: "landing" }
  | { name: "privacidad" }
  | { name: "salidas" }
  | { name: "join"; code?: string }
  | { name: "group"; groupId: string }
  | { name: "joinGroup"; code?: string }
  | { name: BillView; billId: string; arg?: string };

const VIEWS: Record<string, BillView> = {
  boleta: "upload", division: "choose", revision: "review", items: "items", pareja: "equal", qr: "invite",
  ronda: "ronda", reflejos: "reflejos", ranking: "ranking", minijuegos: "minijuegos", detalle: "table", resumen: "summary",
};

function parseHash(): Route {
  const [, a, b, view, arg] = location.hash.replace(/^#/, "").split("/");
  if (a === "privacidad" || (!location.hash && location.pathname === "/privacidad")) return { name: "privacidad" };
  if (a === "unirse") return { name: "join" };
  if (a === "salidas") return { name: "salidas" };
  if (a === "como-funciona") return { name: "landing" };
  if (a === "grupos" && b) return { name: "group", groupId: b };
  if (a === "g") return { name: "joinGroup", code: b };
  if (a === "m" && b) return { name: "join", code: b };
  if (a === "b" && b) return { name: VIEWS[view ?? ""] ?? "table", billId: b, arg };
  return { name: "landing" };
}

export function App() {
  const locale = useLocale();
  return <><AppContent /><PrivacyFooter href="#/privacidad" label={SHARED_COPY[locale].privacy} /></>;
}

function AppContent() {
  const locale = useLocale();
  const t = SHARED_COPY[locale];
  const [route, setRoute] = useState<Route>(parseHash);
  const [uid, setUid] = useState<string | null | undefined>(undefined);
  const [authError, setAuthError] = useState<string | null>(null);
  const sessionVersion = useRef(0);

  const connect = useCallback(() => {
    const version = ++sessionVersion.current;
    setAuthError(null);
    void checkSession().then((id) => {
      if (version === sessionVersion.current) setUid(id);
    }).catch((error) => {
      if (version === sessionVersion.current) setAuthError(errorMessage(error));
    });
  }, []);

  function onSession(id: string) {
    sessionVersion.current++;
    setUid(id);
    setAuthError(null);
  }

  useEffect(() => {
    // Con la transición se sigue viendo la pantalla actual hasta que la nueva está lista.
    const onHash = () => startTransition(() => setRoute(parseHash()));
    window.addEventListener("hashchange", onHash);
    connect();
    return () => window.removeEventListener("hashchange", onHash);
  }, [connect]);

  useLayoutEffect(() => { window.scrollTo(0, 0); }, [route]);

  const activeAppRoute = route.name !== "landing" && route.name !== "privacidad";
  const inTable = activeAppRoute && route.name !== "salidas" && route.name !== "join" && route.name !== "group" && route.name !== "joinGroup";
  useEffect(() => {
    if (activeAppRoute) preloadTableTabs();
  }, [activeAppRoute]);
  useEffect(() => {
    if (!activeAppRoute || uid == null) return;
    const secondary = [
      otherScreens.Join, otherScreens.Upload, otherScreens.Dividir, otherScreens.Review,
      otherScreens.Reflejos, otherScreens.Privacidad, otherScreens.Grupo, otherScreens.JoinGroup,
    ];
    for (const load of secondary) load().catch(() => { /* se reintenta al abrirla */ });
    if (inTable) otherScreens.Ranking().catch(() => { /* se reintenta al abrirla */ });
  }, [activeAppRoute, inTable, uid]);

  if (route.name === "landing") return <Home onSession={onSession} />;
  if (route.name === "privacidad") return <Suspense key="privacidad" fallback={<LogoLoader label={t.loadingScreen} />}><Privacidad /></Suspense>;

  if (authError) {
    return (
      <main className="app">
        <header className="topbar"><Brand /><LanguageToggle locale={locale} onChange={setLocale} /></header>
        <div className="error" role="alert">{authError}</div>
        <button type="button" className="btn btn-primary btn-block" onClick={connect}>{t.retry}</button>
        <a href="#/como-funciona" className="btn btn-ghost btn-block">{t.howItWorks}</a>
      </main>
    );
  }
  const label = route.name === "salidas" ? t.loadingOutings : t.loadingScreen;
  if (uid === undefined) return <LogoLoader label={label} />;

  return (
    <Suspense fallback={<LogoLoader label={label} />}>
      {route.name === "salidas" ? <Salidas uid={uid} onSession={onSession} />
        : route.name === "join" ? <Join code={route.code} onSession={onSession} />
        : route.name === "joinGroup" ? <JoinGroup code={route.code} onSession={onSession} />
        : route.name === "group" ? (
          uid ? <Grupo groupId={route.groupId} uid={uid} /> : (
            <main className="app">
              <header className="topbar"><Brand /><LanguageToggle locale={locale} onChange={setLocale} /></header>
              <p className="error" role="alert">{t.noGroupSession}</p>
              <a href="#/salidas" className="btn btn-primary btn-block">{t.goToMyOutings}</a>
            </main>
          )
        )
        : uid ? renderScreen(route, uid) : (
          <main className="app">
            <header className="topbar"><Brand /><LanguageToggle locale={locale} onChange={setLocale} /></header>
            <p className="error" role="alert">{t.noBillSession}</p>
            <a href="#/unirse" className="btn btn-primary btn-block">{t.haveCode}</a>
          </main>
        )}
    </Suspense>
  );
}

type TableRoute = Exclude<Route, { name: "landing" | "privacidad" | "salidas" | "join" | "group" | "joinGroup" }>;

function renderScreen(route: TableRoute, uid: string) {
  switch (route.name) {
    case "upload": return <Upload key={route.arg} billId={route.billId} receiptId={route.arg} />;
    case "choose": return <Dividir key={route.arg} billId={route.billId} receiptId={route.arg} />;
    case "review": return <Review key={route.arg} billId={route.billId} receiptId={route.arg} />;
    case "items":
    case "equal": return <Review key={`${route.name}/${route.arg}`} billId={route.billId} receiptId={route.arg} equal={route.name === "equal"} />;
    case "invite": return <Invitar billId={route.billId} uid={uid} fromMesa={route.arg === "mesa"} />;
    case "table": return <Mesa billId={route.billId} uid={uid} receiptId={route.arg} />;
    case "summary": return <Mesa billId={route.billId} uid={uid} summary />;
    case "ronda": return <Ronda billId={route.billId} uid={uid} />;
    case "reflejos": return <Reflejos billId={route.billId} uid={uid} />;
    case "ranking": return <Ranking billId={route.billId} uid={uid} />;
    case "minijuegos": return <Ranking billId={route.billId} uid={uid} resultsOnly />;
  }
}
