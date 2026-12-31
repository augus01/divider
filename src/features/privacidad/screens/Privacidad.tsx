import { Brand } from "@/components/Logo";
import { BILL_DAYS, DEMO_BILL_HOURS, GROUP_INACTIVE_DAYS, PAYOUT_DAYS, RECEIPT_PHOTO_DAYS } from "@/shared/retention";

export function Privacidad() {
  return (
    <main className="app privacy-page">
      <header className="topbar"><Brand /></header>
      <h1 className="h-screen">Privacidad</h1>
      <p className="eyebrow">Versión 1.0 · <time dateTime="2026-12-29">29 de diciembre de 2026</time></p>
      <section>
        <h2>Quién es responsable</h2>
        <p>Responsable: [NOMBRE DEL RESPONSABLE] · Contacto: [CORREO DE CONTACTO]</p>
      </section>
      <section>
        <h2>Qué datos usamos y para qué</h2>
        <p>Usamos tu nombre en la salida, la foto de la boleta, los ítems y montos, y los datos de transferencia para repartir los gastos y facilitar el pago entre las personas de tu salida.</p>
        <p>Las personas de tu salida pueden ver los nombres, los ítems, los montos, los datos para transferir y la foto de la boleta. Quien solo abre una salida cerrada con su código no puede ver la foto. La base legal es el consentimiento de cada persona y la ejecución de la división de la cuenta.</p>
      </section>
      <section>
        <h2>Cómo protegemos tus datos</h2>
        <p>La seguridad a nivel de filas (RLS) limita el acceso a los datos a quienes pertenecen a la salida. Las fotos se guardan en un bucket privado y cifrado, y las conexiones usan HTTPS.</p>
        <p>Los datos se procesan en Estados Unidos con AWS Amplify y Amazon Bedrock. No hacemos perfilamiento ni vendemos tus datos.</p>
      </section>
      <section>
        <h2>Cuánto tiempo se guardan</h2>
        <ul>
          <li>Los datos de transferencia se borran cuando todos marcan que pagaron, o {PAYOUT_DAYS} días después de cerrar la salida.</li>
          <li>Las fotos de boletas se borran {RECEIPT_PHOTO_DAYS} días después del cierre.</li>
          <li>La salida completa se borra {BILL_DAYS} días después del cierre. El anfitrión puede borrarla antes.</li>
          <li>Las salidas demo se borran a las {DEMO_BILL_HOURS} horas de haberse creado.</li>
          <li>Los grupos sin actividad se borran a los {GROUP_INACTIVE_DAYS} días.</li>
        </ul>
      </section>
      <section>
        <h2>Tus derechos</h2>
        <p>Puedes ejercer tus derechos de acceso, rectificación, supresión, oposición y portabilidad escribiendo al contacto indicado arriba. Te responderemos en 30 días corridos.</p>
        <p>Puedes retirar tu consentimiento en cualquier momento por el mismo medio. Si la salida ya cerró, puedes escoger «Borrar mis datos» en la salida.</p>
      </section>
    </main>
  );
}
