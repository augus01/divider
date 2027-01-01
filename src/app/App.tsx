import { lazy, startTransition, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { LanguageToggle } from "@/components/LanguageToggle";
import { Brand } from "@/components/Logo";
import { PrivacyFooter } from "@/components/PrivacyFooter";
import { ScreenSkeleton } from "@/components/ScreenSkeleton";
import { checkSession, prefetchTable } from "@/features/cuenta";
import { prefetchGroup } from "@/features/grupos";
import { Home } from "@/features/inicio/screens/Home";
import { prefetchRounds } from "@/features/minijuegos";
import { prefetchPagos } from "@/features/pagos";
import { Salidas } from "@/features/salidas/screens/Salidas";
import { errorMessage } from "@/shared/errors";
import { isDemoLocation, isDemoPath } from "@/shared/demo";
import { SHARED_COPY } from "@/shared/i18n";
import { setLocale } from "@/shared/locale";
import { appHref } from "@/shared/navigation";
import { useLocale } from "@/shared/useLocale";
import { entryPath, isTableRoute, needsDemoEntry, parsePath, requiresSessionToRender, skeletonForRoute, type Route, type TableRoute } from "./routes";
import "./privacy.css";

const tabScreens = {
  Salida: () => import("@/features/salida/screens/Salida").then((m) => ({ default: m.Salida })),
  Ronda: () => import("@/features/minijuegos/screens/Ronda").then((m) => ({ default: m.Ronda })),
  Invitar: () => import("@/features/salida/screens/Invitar").then((m) => ({ default: m.Invitar })),
};
const otherScreens = {
  Join: () => import("@/features/salida/screens/Join").then((m) => ({ default: m.Join })),
  Upload: () => import("@/features/boletas/screens/Upload").then((m) => ({ default: m.Upload })),
  Dividir: () => import("@/features/boletas/screens/Dividir").then((m) => ({ default: m.Dividir })),
  Review: () => import("@/features/boletas/screens/Review").then((m) => ({ default: m.Review })),
  Reflejos: () => import("@/features/minijuegos/screens/Reflejos").then((m) => ({ default: m.Reflejos })),
  Ranking: () => import("@/features/minijuegos/screens/Ranking").then((m) => ({ default: m.Ranking })),
  Privacidad: () => import("@/features/privacidad/screens/Privacidad").then((m) => ({ default: m.Privacidad })),
  Grupo: () => import("@/features/grupos/screens/Grupo").then((m) => ({ default: m.Grupo })),
  JoinGroup: () => import("@/features/grupos/screens/JoinGroup").then((m) => ({ default: m.JoinGroup })),
  DemoEntry: () => import("@/features/salidas/screens/DemoEntry").then((m) => ({ default: m.DemoEntry })),
};
const Join = lazy(otherScreens.Join);
const Upload = lazy(otherScreens.Upload);
const Dividir = lazy(otherScreens.Dividir);
const Review = lazy(otherScreens.Review);
const Salida = lazy(tabScreens.Salida);
const Ronda = lazy(tabScreens.Ronda);
const Reflejos = lazy(otherScreens.Reflejos);
const Ranking = lazy(otherScreens.Ranking);
const Invitar = lazy(tabScreens.Invitar);
const Privacidad = lazy(otherScreens.Privacidad);
const Grupo = lazy(otherScreens.Grupo);
const JoinGroup = lazy(otherScreens.JoinGroup);
const DemoEntry = lazy(otherScreens.DemoEntry);

function swallow(promise: Promise<unknown>) {
  promise.catch(() => { /* se reintenta al abrir la pantalla */ });
}

function preloadTableTabs() {
  for (const load of Object.values(tabScreens)) swallow(load());
}

function preloadRouteScreen(route: Route) {
  switch (route.name) {
    case "landing":
    case "salidas": return;
    case "privacidad": swallow(otherScreens.Privacidad()); return;
    case "join": swallow(otherScreens.Join()); swallow(tabScreens.Salida()); return;
    case "joinGroup": swallow(otherScreens.JoinGroup()); swallow(otherScreens.Grupo()); return;
    case "group": swallow(otherScreens.Grupo()); return;
    case "table":
    case "summary": swallow(tabScreens.Salida()); return;
    case "ronda": swallow(tabScreens.Ronda()); return;
    case "invite": swallow(tabScreens.Invitar()); return;
    case "upload": swallow(otherScreens.Upload()); return;
    case "choose": swallow(otherScreens.Dividir()); return;
    case "review":
    case "items":
    case "equal": swallow(otherScreens.Review()); return;
    case "reflejos": swallow(otherScreens.Reflejos()); return;
    case "ranking":
    case "minijuegos": swallow(otherScreens.Ranking()); return;
  }
}

function prefetchRouteData(route: Route) {
  if (isTableRoute(route)) {
    swallow(prefetchTable(route.billId));
    swallow(prefetchRounds(route.billId));
    swallow(prefetchPagos(route.billId));
  } else if (route.name === "group") {
    swallow(prefetchGroup(route.groupId));
  }
}

let bootSession: ReturnType<typeof checkSession> | null = null;
if (typeof window !== "undefined") {
  const normalized = entryPath(location.pathname, location.hash);
  if (normalized !== null) history.replaceState(null, "", `${normalized}${location.search}`);
  const initialRoute = parsePath();
  preloadRouteScreen(initialRoute);
  prefetchRouteData(initialRoute);
  if (initialRoute.name !== "landing" && initialRoute.name !== "privacidad") {
    bootSession = checkSession();
    swallow(bootSession);
  }
}

export function App() {
  const locale = useLocale();
  const [pathname, setPathname] = useState(() => (typeof location === "undefined" ? "/" : location.pathname));
  useEffect(() => {
    const onNav = () => setPathname(location.pathname);
    window.addEventListener("popstate", onNav);
    return () => window.removeEventListener("popstate", onNav);
  }, []);
  return <><AppContent /><PrivacyFooter href={appHref("/privacidad", isDemoPath(pathname))} label={SHARED_COPY[locale].privacy} /></>;
}

function AppContent() {
  const locale = useLocale();
  const t = SHARED_COPY[locale];
  const [route, setRoute] = useState<Route>(() => parsePath());
  const [uid, setUid] = useState<string | null | undefined>(undefined);
  const [hasDemoProfile, setHasDemoProfile] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const sessionVersion = useRef(0);

  const connect = useCallback(() => {
    const version = ++sessionVersion.current;
    setAuthError(null);
    const pending = bootSession ?? checkSession();
    bootSession = null;
    void pending.then((session) => {
      if (version === sessionVersion.current) {
        setUid(session.uid);
        setHasDemoProfile(session.hasDemoProfile);
      }
    }).catch((error) => {
      if (version === sessionVersion.current) setAuthError(errorMessage(error));
    });
  }, []);

  function onSession(id: string) {
    sessionVersion.current++;
    bootSession = null;
    setUid(id);
    setAuthError(null);
  }

  useEffect(() => {
    // Con la transición se sigue viendo la pantalla actual hasta que la nueva está lista.
    const onPop = () => {
      const next = parsePath();
      preloadRouteScreen(next);
      prefetchRouteData(next);
      startTransition(() => setRoute(next));
    };
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const target = event.target;
      const anchor = target instanceof Element ? target.closest("a") : null;
      if (!anchor || anchor.hasAttribute("download")) return;
      if (anchor.target && anchor.target !== "_self") return;
      const url = new URL(anchor.href, location.href);
      if (url.origin !== location.origin || url.pathname.startsWith("/api/")) return;
      if (url.pathname === location.pathname && url.search === location.search && url.hash) return;
      event.preventDefault();
      const nextUrl = `${url.pathname}${url.search}${url.hash}`;
      if (`${location.pathname}${location.search}${location.hash}` !== nextUrl) {
        history.pushState(null, "", nextUrl);
        window.dispatchEvent(new PopStateEvent("popstate"));
      }
    };
    window.addEventListener("popstate", onPop);
    document.addEventListener("click", onClick);
    connect();
    return () => {
      window.removeEventListener("popstate", onPop);
      document.removeEventListener("click", onClick);
    };
  }, [connect]);

  useLayoutEffect(() => { window.scrollTo(0, 0); }, [route]);

  const activeAppRoute = route.name !== "landing" && route.name !== "privacidad";
  const inTable = isTableRoute(route);
  useEffect(() => {
    if (activeAppRoute) preloadTableTabs();
  }, [activeAppRoute]);
  useEffect(() => {
    if (!activeAppRoute || uid == null) return;
    const secondary = [
      otherScreens.Join, otherScreens.Upload, otherScreens.Dividir, otherScreens.Review,
      otherScreens.Reflejos, otherScreens.Privacidad, otherScreens.Grupo, otherScreens.JoinGroup,
    ];
    for (const load of secondary) swallow(load());
    if (inTable) swallow(otherScreens.Ranking());
  }, [activeAppRoute, inTable, uid]);

  const skeleton = skeletonForRoute(route, locale);
  const fallback = <ScreenSkeleton variant={skeleton.variant} label={skeleton.label} />;

  if (route.name === "landing") return <Home onSession={onSession} />;
  if (route.name === "privacidad") return <Suspense key="privacidad" fallback={fallback}><Privacidad /></Suspense>;
  if (route.name === "join") return <Suspense fallback={fallback}><Join code={route.code} onSession={onSession} /></Suspense>;
  if (route.name === "joinGroup") return <Suspense fallback={fallback}><JoinGroup code={route.code} onSession={onSession} /></Suspense>;

  if (authError && requiresSessionToRender(route)) {
    return (
      <main className="app">
        <header className="topbar"><Brand /><LanguageToggle locale={locale} onChange={setLocale} /></header>
        <div className="error" role="alert">{authError}</div>
        <button type="button" className="btn btn-primary btn-block" onClick={connect}>{t.retry}</button>
        <a href={appHref("/como-funciona")} className="btn btn-ghost btn-block">{t.howItWorks}</a>
      </main>
    );
  }
  if (uid === undefined) return fallback;
  if (needsDemoEntry(route, uid, hasDemoProfile, isDemoLocation())) {
    return (
      <Suspense fallback={fallback}>
        <DemoEntry onSession={(id) => { onSession(id); setHasDemoProfile(true); }} />
      </Suspense>
    );
  }

  return (
    <Suspense fallback={fallback}>
      {route.name === "salidas" ? <Salidas uid={uid} onSession={onSession} />
        : route.name === "group" ? (
          uid ? <Grupo groupId={route.groupId} uid={uid} /> : (
            <main className="app">
              <header className="topbar"><Brand /><LanguageToggle locale={locale} onChange={setLocale} /></header>
              <p className="error" role="alert">{t.noGroupSession}</p>
              <a href={appHref("/salidas")} className="btn btn-primary btn-block">{t.goToMyOutings}</a>
            </main>
          )
        )
        : uid ? renderScreen(route, uid) : (
          <main className="app">
            <header className="topbar"><Brand /><LanguageToggle locale={locale} onChange={setLocale} /></header>
            <p className="error" role="alert">{t.noBillSession}</p>
            <a href={appHref("/unirse")} className="btn btn-primary btn-block">{t.haveCode}</a>
          </main>
        )}
    </Suspense>
  );
}

function renderScreen(route: TableRoute, uid: string) {
  switch (route.name) {
    case "upload": return <Upload key={route.arg} billId={route.billId} receiptId={route.arg} />;
    case "choose": return <Dividir key={route.arg} billId={route.billId} receiptId={route.arg} />;
    case "review": return <Review key={route.arg} billId={route.billId} receiptId={route.arg} />;
    case "items":
    case "equal": return <Review key={`${route.name}/${route.arg}`} billId={route.billId} receiptId={route.arg} equal={route.name === "equal"} />;
    case "invite": return <Invitar billId={route.billId} uid={uid} fromSalida={route.arg === "salida"} />;
    case "table": return <Salida billId={route.billId} uid={uid} receiptId={route.arg} />;
    case "summary": return <Salida billId={route.billId} uid={uid} summary />;
    case "ronda": return <Ronda billId={route.billId} uid={uid} />;
    case "reflejos": return <Reflejos billId={route.billId} uid={uid} />;
    case "ranking": return <Ranking billId={route.billId} uid={uid} />;
    case "minijuegos": return <Ranking billId={route.billId} uid={uid} resultsOnly />;
  }
}
