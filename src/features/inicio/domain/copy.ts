import type { Locale } from "@/shared/locale";

export type HomeCopy = {
  myOutings: string;
  mainNavAria: string;
  occasionsNav: string;
  howNav: string;
  screensNav: string;
  haveCode: string;
  eyebrowHero: string;
  heroDim: string;
  heroRest: string;
  heroLede: string;
  newOuting: string;
  tryDemo: string;
  noInstallMobile: string;
  noSignupDesktop: string;
  seeMyOutings: string;
  exampleAria: string;
  exampleTitle: string;
  examplePeople: string;
  exampleTotalLabel: string;
  exampleProgress: string;
  exampleYou: string;
  exampleChoosing: string;
  occasionsEyebrow: string;
  occasionsHeading: string;
  occasions: readonly (readonly [string, string, string])[];
  problemEyebrow: string;
  problemHeading: string;
  problemLede: string;
  stepsAria: string;
  steps: readonly (readonly [string, string, string])[];
  screensEyebrow: string;
  screensHeading: string;
  screensLede: string;
  screens: readonly (readonly [string, string, string, string])[];
  gamesEyebrow: string;
  gamesHeading: string;
  gamesIntro: string;
  games: readonly (readonly [string, string])[];
  surchargeEyebrow: string;
  surcharges: readonly (readonly [string, string])[];
  finalHeading: string;
  privacyHeading: string;
  privacyBody: (payoutDays: number, photoDays: number, billDays: number) => string;
  privacyLink: string;
};

export const HOME_COPY: Record<Locale, HomeCopy> = {
  es: {
    myOutings: "Mis salidas",
    mainNavAria: "Principal",
    occasionsNav: "Ocasiones",
    howNav: "Cómo funciona",
    screensNav: "Así se ve",
    haveCode: "Tengo un código",
    eyebrowHero: "Sin momento incómodo",
    heroDim: "La boleta",
    heroRest: "es de todos.",
    heroLede: "Sube una boleta o anota los gastos. Cada persona elige los suyos y ve cuánto debe y a quién.",
    newOuting: "Nueva salida",
    tryDemo: "Probar sin boleta",
    noInstallMobile: "Sin instalar nada · Sin registrarte",
    noSignupDesktop: "Sin registrarte · Entras con un QR o un link",
    seeMyOutings: "Ver mis salidas",
    exampleAria: "Ejemplo de un grupo",
    exampleTitle: "Paseo a la playa · ejemplo",
    examplePeople: "4 personas",
    exampleTotalLabel: "Total del grupo",
    exampleProgress: "9 de 12 gastos asignados",
    exampleYou: "Tú",
    exampleChoosing: "Eligiendo",
    occasionsEyebrow: "Para cualquier ocasión",
    occasionsHeading: "Con la familia, los amigos o la pega.",
    occasions: [
      ["Comida o bar", "Cada uno elige lo que pidió.", "Foto de la boleta y cada uno elige lo que pidió."],
      ["Asado en casa", "Carne, carbón y bebidas al pozo.", "Carne, carbón y bebidas al pozo, aunque haya pagado uno solo."],
      ["Viaje o paseo", "Bencina, peajes, cabaña y súper.", "Bencina, peajes, cabaña y súper, sumados día a día."],
      ["Regalo grupal", "Uno compra, todos ponen su parte.", "Uno compra y todos ponen su parte, sin perseguir a nadie."],
      ["Casa compartida", "Arriendo, cuentas y el aseo.", "Arriendo, cuentas del mes y el aseo, claros para todos."],
      ["Panorama", "Entradas, Uber y la previa.", "Entradas, Uber y la previa, en una sola salida."],
    ],
    problemEyebrow: "El problema",
    problemHeading: "Dividir la boleta no debería ser un trámite.",
    problemLede: "Uno paga, otro calcula y alguien termina poniendo de más. Divider hace las cuentas por el grupo.",
    stepsAria: "Cómo funciona",
    steps: [
      ["01", "Suben los gastos", "Una foto de la boleta o anotados a mano, de una salida o de un viaje entero."],
      ["02", "Cada uno elige sus gastos", "Entran con un QR o un link. Lo compartido se divide parejo."],
      ["03", "Todo cuadra", "Cada uno ve cuánto debe y a quién, con propina y descuentos incluidos."],
    ],
    screensEyebrow: "Así se ve",
    screensHeading: "De la boleta al QR en un minuto.",
    screensLede: "Después, cada uno elige sus gastos desde su teléfono.",
    screens: [
      ["01", "Crea la salida", "/pantallas/salidas.png", "Pantalla Mis salidas, con la salida en curso y las anteriores"],
      ["02", "Saca la foto", "/pantallas/foto.png", "Pantalla de la cámara encuadrando la boleta"],
      ["03", "Revisa lo que leímos", "/pantallas/verificar.png", "Pantalla para revisar los ítems leídos de la boleta"],
      ["04", "Comparte el QR", "/pantallas/qr.png", "Pantalla con el QR y el código para invitar"],
    ],
    gamesEyebrow: "Para ponerle sazón",
    gamesHeading: "¿Se la juegan?",
    gamesIntro: "Antes de pagar, tu grupo puede jugar diez minijuegos rápidos: ocho clásicos con nivel Normal o Difícil y práctica previa, más Ruleta y Cara o sello para los más valientes.",
    games: [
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
    ],
    surchargeEyebrow: "Recargo opcional",
    surcharges: [
      ["Porcentaje (5 a 20%)", "El último paga ese % extra sobre lo suyo y los demás se lo reparten como descuento. El total no cambia."],
      ["Monto fijo", "El último paga un monto fijo que los demás se reparten como descuento. Si hay empate, se divide entre los últimos."],
      ["Para los más valientes", "En Ruleta una persona no paga su parte; en Cara o sello quien se la juega no paga o paga doble."],
    ],
    finalHeading: "La próxima boleta, que sea de todos.",
    privacyHeading: "Tus datos duran lo que dura la salida.",
    privacyBody: (payoutDays, photoDays, billDays) =>
      `Los datos de transferencia solo los ve tu salida y se borran apenas todos marcan que pagaron, o ${payoutDays} días después de cerrar la salida. Las fotos de boletas se borran a los ${photoDays} días y la salida completa a los ${billDays}. Puedes borrarla antes cuando quieras.`,
    privacyLink: "Cómo cuidamos tus datos",
  },
  en: {
    myOutings: "My outings",
    mainNavAria: "Primary",
    occasionsNav: "Occasions",
    howNav: "How it works",
    screensNav: "Preview",
    haveCode: "I have a code",
    eyebrowHero: "No awkward math",
    heroDim: "The bill",
    heroRest: "belongs to everyone.",
    heroLede: "Upload a receipt or enter expenses manually. Everyone picks their items and sees who owes what.",
    newOuting: "New outing",
    tryDemo: "Try without a receipt",
    noInstallMobile: "Nothing to install · No sign-up",
    noSignupDesktop: "No sign-up · Join with a QR or link",
    seeMyOutings: "View my outings",
    exampleAria: "Example group bill",
    exampleTitle: "Beach trip · example",
    examplePeople: "4 people",
    exampleTotalLabel: "Group total",
    exampleProgress: "9 of 12 items assigned",
    exampleYou: "You",
    exampleChoosing: "Choosing",
    occasionsEyebrow: "For any occasion",
    occasionsHeading: "With family, friends, or coworkers.",
    occasions: [
      ["Dinner or bar", "Everyone picks what they ordered.", "Snap the receipt and everyone picks what they ordered."],
      ["House BBQ", "Food, charcoal, and drinks in one pot.", "Food, charcoal, and drinks in one pot, even if one person paid."],
      ["Trip or getaway", "Gas, tolls, cabin, and groceries.", "Gas, tolls, cabin, and groceries, added up day by day."],
      ["Group gift", "One buys, everyone chips in.", "One person buys and everyone chips in without chasing anyone."],
      ["Shared home", "Rent, bills, and cleaning.", "Rent, monthly utilities, and supplies, clear for everyone."],
      ["Night out", "Tickets, rides, and pre-drinks.", "Tickets, rides, and drinks all tracked in a single outing."],
    ],
    problemEyebrow: "The problem",
    problemHeading: "Splitting a receipt should not feel like paperwork.",
    problemLede: "One person pays, someone else does the math, and someone ends up overpaying. Divider handles the math for the whole group.",
    stepsAria: "How it works",
    steps: [
      ["01", "Add the expenses", "Snap a receipt photo with AI OCR or type items manually for one meal or a full trip."],
      ["02", "Everyone picks theirs", "Join with a QR code or link. Shared items split evenly down to the cent."],
      ["03", "Everything balances", "Everyone sees how much they owe and to whom, with tip and discounts included."],
    ],
    screensEyebrow: "See it in action",
    screensHeading: "From receipt to QR in one minute.",
    screensLede: "Then everyone claims their items right from their own phone.",
    screens: [
      ["01", "Create the outing", "/pantallas/salidas.png", "My outings screen showing active and past outings"],
      ["02", "Snap the receipt", "/pantallas/foto.png", "Camera view framing a paper receipt"],
      ["03", "Review extracted items", "/pantallas/verificar.png", "Receipt verification screen with parsed line items"],
      ["04", "Share the QR", "/pantallas/qr.png", "Invite screen with QR code and six-character code"],
    ],
    gamesEyebrow: "Add some spice",
    gamesHeading: "Ready to play for the bill?",
    gamesIntro: "Before settling up, your group can play ten quick minigames: eight skill classics with Normal or Hard mode and a warm-up practice round, plus Roulette and Coin flip for the boldest.",
    games: [
      ["Reflexes", "Tap first, watch out for false starts"],
      ["Pulse", "Stop on the exact target second"],
      ["Group beat", "Stay in sync together"],
      ["Aim", "Ten fast targets"],
      ["Order", "1 to 12, or backwards on Hard"],
      ["Colors", "Do not let the word fool you"],
      ["Memory", "Match every pair"],
      ["Odd shade", "Spot the different tile"],
      ["Roulette", "One lucky person pays nothing"],
      ["Coin flip", "Pay nothing or pay double"],
    ],
    surchargeEyebrow: "Optional stakes",
    surcharges: [
      ["Percentage (5 to 20%)", "Last place pays that extra % on their share and everyone else splits it as a discount. The total never changes."],
      ["Fixed amount", "Last place pays a fixed surcharge split among the rest as a discount. Ties share the surcharge evenly."],
      ["For the boldest", "In Roulette one person pays nothing; in Coin flip whoever steps up either pays nothing or pays double."],
    ],
    finalHeading: "Make the next bill effortless for everyone.",
    privacyHeading: "Your data lasts only as long as the outing.",
    privacyBody: (payoutDays, photoDays, billDays) =>
      `Bank transfer details are visible only to your outing and are deleted as soon as everyone marks paid, or ${payoutDays} days after closing. Receipt photos are deleted after ${photoDays} days and the entire outing after ${billDays} days. You can delete it earlier anytime.`,
    privacyLink: "How we protect your data",
  },
};
