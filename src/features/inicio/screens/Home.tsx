import { useState, type MouseEvent } from "react";
import { NewBillSheet } from "@/features/salidas";
import { Brand, ColorMark } from "@/components/Logo";
import { BILL_DAYS, PAYOUT_DAYS, RECEIPT_PHOTO_DAYS } from "@/shared/retention";

const STEPS = [
  ["01", "Suben los gastos", "Una foto de la boleta o anotados a mano, de una salida o de un viaje entero."],
  ["02", "Cada uno elige sus gastos", "Entran con un QR o un link. Lo compartido se divide parejo."],
  ["03", "Todo cuadra", "Cada uno ve cuánto debe y a quién, con propina y descuentos incluidos."],
];
const GAMES = [
  ["Reflejos", "Toca primero, ojo con adelantarte"],
  ["Pulso", "Para en el segundo exacto"],
  ["Latido grupal", "Todos juntos al ritmo"],
  ["Puntería", "Diez blancos rápidos"],
  ["Orden", "Del 1 al 12, o al revés en Difícil"],
  ["Colores", "Que no te engañe la palabra"],
  ["Memoria", "Encuentra los pares"],
  ["El distinto", "Ubica el otro tono"],
  ["Ruleta", "Una persona no paga su parte"],
  ["Cara o sello", "No paga o paga doble"],
];
const EXAMPLE = [["Ana", "$38.200"], ["Tú", "$52.400"], ["Diego", "$52.000"], ["Sofi", null]] as const;
/** [título, texto corto (móvil), texto largo (escritorio)] */
const OCCASIONS = [
  ["Comida o bar", "Cada uno elige lo que pidió.", "Foto de la boleta y cada uno elige lo que pidió."],
  ["Asado en casa", "Carne, carbón y bebidas al pozo.", "Carne, carbón y bebidas al pozo, aunque haya pagado uno solo."],
  ["Viaje o paseo", "Bencina, peajes, cabaña y súper.", "Bencina, peajes, cabaña y súper, sumados día a día."],
  ["Regalo grupal", "Uno compra, todos ponen su parte.", "Uno compra y todos ponen su parte, sin perseguir a nadie."],
  ["Casa compartida", "Arriendo, cuentas y el aseo.", "Arriendo, cuentas del mes y el aseo, claros para todos."],
  ["Panorama", "Entradas, Uber y la previa.", "Entradas, Uber y la previa, en una sola salida."],
];
const SCREENS = [
  ["01", "Crea la salida", "/pantallas/salidas.png", "Pantalla Mis salidas, con la salida en curso y las anteriores"],
  ["02", "Saca la foto", "/pantallas/foto.png", "Pantalla de la cámara encuadrando la boleta"],
  ["03", "Revisa lo que leímos", "/pantallas/verificar.png", "Pantalla para revisar los ítems leídos de la boleta"],
  ["04", "Comparte el QR", "/pantallas/qr.png", "Pantalla con el QR y el código para invitar"],
];
const scrollTo = (id: string) => (e: MouseEvent) => { e.preventDefault(); document.getElementById(id)?.scrollIntoView({ behavior: "smooth" }); };

/** Presentación de Divider, en /como-funciona. */
export function Home({ onSession }: { onSession: (uid: string) => void }) {
  const [ask, setAsk] = useState<{ trigger: HTMLButtonElement; demo: boolean } | null>(null);
  const start = (trigger: HTMLButtonElement, demo = false) => setAsk({ trigger, demo });

  return (
    <div className="home">
      <div className="wide" style={{ paddingTop: 20 }}>
        <header className="topbar" style={{ minHeight: 40 }}>
          <Brand large />
          <a href="#/salidas" className="btn btn-ghost btn-sm show-m">Mis salidas</a>
          <nav className="nav-desktop" aria-label="Principal">
            <a href="#ocasiones" className="ink-2" style={{ fontSize: 15, fontWeight: 500 }} onClick={scrollTo("ocasiones")}>Ocasiones</a>
            <a href="#como" className="ink-2" style={{ fontSize: 15, fontWeight: 500 }} onClick={scrollTo("como")}>Cómo funciona</a>
            <a href="#pantallas" className="ink-2" style={{ fontSize: 15, fontWeight: 500 }} onClick={scrollTo("pantallas")}>Así se ve</a>
            <a href="#/salidas" className="btn btn-ghost btn-md">Mis salidas</a>
            <a href="#/unirse" className="btn btn-ghost btn-md">Tengo un código</a>
          </nav>
        </header>

        <section className="hero-grid">
          <div>
            <ColorMark className="home-hero-art" />
            <p className="eyebrow" style={{ margin: "28px 0 14px" }}>Sin momento incómodo</p>
            <h1 className="hero"><span className="dim">La boleta</span><br />es de todos.</h1>
            <p className="lede" style={{ marginTop: 16 }}>
              Sube una boleta o anota los gastos. Cada persona elige los suyos y ve cuánto debe y a quién.
            </p>
            <div className="hero-ctas" style={{ marginTop: 28, display: "flex", flexDirection: "column", gap: 12 }}>
              <button className="btn btn-primary" aria-haspopup="dialog" onClick={(e) => start(e.currentTarget)}>Nueva salida</button>
              <button className="btn btn-brasa" aria-haspopup="dialog" onClick={(e) => start(e.currentTarget, true)}>Probar sin boleta</button>
              <a href="#/unirse" className="btn btn-ghost">Tengo un código</a>
              <p className="eyebrow show-m" style={{ textAlign: "center", marginTop: 4 }}>Sin instalar nada · Sin registrarte</p>
              <p className="eyebrow show-d" style={{ fontSize: 13 }}>Sin registrarte · Entras con un QR o un link</p>
            </div>
            <a href="#/salidas" className="btn btn-ghost" style={{ marginTop: 12 }}>Ver mis salidas</a>
          </div>

          <div className="panel live" aria-label="Ejemplo de un grupo">
            <div className="topbar">
              <p className="eyebrow row" style={{ gap: 8 }}><span className="dot" style={{ width: 8, height: 8, background: "var(--menta)" }} />Paseo a la playa · ejemplo</p>
              <p className="eyebrow">4 personas</p>
            </div>
            <p style={{ marginTop: 20, fontSize: 13, fontWeight: 500, color: "var(--on-panel-muted)" }}>Total del grupo</p>
            <p className="num" style={{ marginTop: 6, fontSize: 64, fontWeight: 500, lineHeight: .95, letterSpacing: "-.045em" }}>$184.000</p>
            <div className="bar" style={{ marginTop: 20 }}><div style={{ width: "77.5%" }} /></div>
            <p style={{ marginTop: 10, fontSize: 13, color: "var(--on-panel-muted)" }}>9 de 12 gastos asignados</p>
            <div style={{ marginTop: 20, borderTop: "1px solid var(--panel-line)" }}>
              {EXAMPLE.map(([who, amt]) => (
                <div key={who} className="debe-row" style={{ height: 52, justifyContent: "space-between" }}>
                  <span style={{ fontSize: 15, fontWeight: 500 }}>{who}</span>
                  {amt ? <span className="num" style={{ fontSize: 15 }}>{amt}</span> : <span style={{ fontSize: 13, color: "var(--on-panel-muted)" }}>Eligiendo</span>}
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="ocasiones" className="occasions" style={{ marginTop: 56, paddingTop: 40, borderTop: "1px solid var(--line)" }}>
          <p className="eyebrow" style={{ marginBottom: 12 }}>Para cualquier ocasión</p>
          <h2 className="sec">Con la familia, los amigos o la pega.</h2>
          <div className="occasion-grid">
            {OCCASIONS.map(([t, short, long]) => (
              <div key={t} className="occasion">
                <p className="t">{t}</p>
                <p className="d"><span className="show-m">{short}</span><span className="show-d">{long}</span></p>
              </div>
            ))}
          </div>
        </section>

        <section className="problem" style={{ marginTop: 56, paddingTop: 40, borderTop: "1px solid var(--line)" }}>
          <div>
            <p className="eyebrow" style={{ marginBottom: 12 }}>El problema</p>
            <h2 className="sec">Dividir la boleta no debería ser un trámite.</h2>
          </div>
          <p className="lede" style={{ marginTop: 14 }}>
            Uno paga, otro calcula y alguien termina poniendo de más. Divider hace las cuentas por el grupo.
          </p>
        </section>

        <section id="como" className="steps" aria-label="Cómo funciona">
          {STEPS.map(([n, t, d]) => (
            <div key={n} className="step">
              <p className="n">{n}</p>
              <div><h3>{t}</h3><p>{d}</p></div>
            </div>
          ))}
        </section>

        <section id="pantallas" className="screens">
          <div className="screens-head">
            <div>
              <p className="eyebrow" style={{ marginBottom: 12 }}>Así se ve</p>
              <h2 className="sec">De la boleta al QR en un minuto.</h2>
            </div>
            <p className="lede">Después, cada uno elige sus gastos desde su teléfono.</p>
          </div>
          <div className="screens-grid">
            {SCREENS.map(([n, t, src, alt]) => (
              <figure key={n} className="screen">
                <div className="phone"><img src={src} alt={alt} width={390} height={844} /></div>
                <figcaption><span className="mono muted">{n}</span> {t}</figcaption>
              </figure>
            ))}
          </div>
        </section>

        <section className="panel games">
          <div>
            <p className="eyebrow" style={{ marginBottom: 12 }}>Para ponerle sazón</p>
            <h2 className="sec">¿Se la juegan?</h2>
            <p style={{ marginTop: 14, fontSize: 16, lineHeight: 1.5, color: "var(--on-panel-2)" }}>
              Antes de pagar, tu grupo puede jugar diez minijuegos rápidos: ocho clásicos con nivel Normal o Difícil y práctica previa, más Ruleta y Cara o sello para los más valientes.
            </p>
            <div style={{ marginTop: 24, display: "flex", flexDirection: "column", gap: 8 }}>
              {GAMES.map(([g, d]) => <div key={g} className="game-row"><span>{g}</span><span>{d}</span></div>)}
            </div>
          </div>
          <div>
            <p className="eyebrow" style={{ margin: "28px 0 12px" }}>Recargo opcional</p>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <div className="bet"><p>Porcentaje (5 a 20%)</p><p>El último paga ese % extra sobre lo suyo y los demás se lo reparten como descuento. El total no cambia.</p></div>
              <div className="bet"><p>Monto fijo</p><p>El último paga un monto fijo que los demás se reparten como descuento. Si hay empate, se divide entre los últimos.</p></div>
              <div className="bet"><p>Para los más valientes</p><p>En Ruleta una persona no paga su parte; en Cara o sello quien se la juega no paga o paga doble.</p></div>
            </div>
          </div>
        </section>

        <section className="final-cta" style={{ marginTop: 40, paddingBottom: 32, display: "flex", flexDirection: "column", gap: 12 }}>
          <h2 className="sec">La próxima boleta, que sea de todos.</h2>
          <div><button className="btn btn-primary btn-block" aria-haspopup="dialog" onClick={(e) => start(e.currentTarget)}>Nueva salida</button></div>
          <p className="eyebrow" style={{ textAlign: "center", marginTop: 4 }}>Sin instalar nada · Sin registrarte</p>
        </section>

        <section className="privacy-notice">
          <h2>Tus datos duran lo que dura la salida.</h2>
          <p className="ink-2">Los datos de transferencia solo los ve tu salida y se borran apenas todos marcan que pagaron, o {PAYOUT_DAYS} días después de cerrar la salida. Las fotos de boletas se borran a los {RECEIPT_PHOTO_DAYS} días y la salida completa a los {BILL_DAYS}. Puedes borrarla antes cuando quieras.</p>
          <a href="#/privacidad">Cómo cuidamos tus datos</a>
        </section>
      </div>

      {ask && <NewBillSheet trigger={ask.trigger} demo={ask.demo} onSession={onSession} onDismiss={() => setAsk(null)} />}
    </div>
  );
}
