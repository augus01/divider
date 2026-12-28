import { Brand } from "./Logo";

/** Pantalla de error recuperable: dice qué no cargó y deja reintentar. */
export function LoadError({ what, onRetry }: { what: string; onRetry: () => void }) {
  return (
    <main className="app">
      <header className="topbar"><Brand /></header>
      <div className="error" role="alert">No pudimos cargar {what}. Intenta de nuevo.</div>
      <button type="button" className="btn btn-primary btn-block" onClick={onRetry}>Reintentar</button>
      <a href="#/salidas" className="btn btn-ghost btn-block">Ir a mis salidas</a>
    </main>
  );
}
