export type StakeId = "recargo" | "monto" | "valientes";
export type StakeOption = { id: StakeId; title: string; short: string; desc: string };
export type OccasionId =
  | "comida" | "asado" | "viaje" | "regalo" | "casa" | "panorama"
  | "cumple" | "pega" | "fiestas" | "futbol" | "matrimonio" | "mascotas";
export type OccasionCopy = {
  id: OccasionId;
  title: string;
  short: string;
  long: string;
  tags: readonly [string, string, string];
};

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
  gamesNav: string;
  noSignupDesktop: string;
  seeMyOutings: string;
  exampleAria: string;
  exampleTitle: string;
  examplePeople: string;
  exampleTotalLabel: string;
  exampleTotalValue: string;
  exampleProgress: string;
  exampleTipLabel: string;
  exampleYou: string;
  exampleOwesTitle: string;
  occasionsEyebrow: string;
  occasionsHeading: string;
  occasionsHint: string;
  occasions: readonly OccasionCopy[];
  groupsEyebrow: string;
  groupsHeading: string;
  groupsLede: string;
  groupsBenefits: readonly [string, string, string];
  groupsCta: string;
  groupsCardName: string;
  groupsCardPeople: string;
  groupsCardCode: string;
  groupsCardGroupEyebrow: (code: string) => string;
  groupsMembers: readonly string[];
  groupsCardMembersTitle: (count: number) => string;
  groupsCardOutingsTitle: (count: number) => string;
  groupsCardOuting: string;
  groupsCardOutingTotal: string;
  groupsCardClosed: string;
  groupsCardBalanceLabel: string;
  groupsCardBetweenOthers: string;
  groupsCardBalance: string;
  problemEyebrow: string;
  problemHeading: string;
  problemLede: string;
  problemWithout: string;
  problemWith: string;
  problemMessy: readonly string[];
  problemMessyNote: string;
  problemCleanNote: string;
  exampleRows: readonly (readonly [string, string])[];
  stepsAria: string;
  steps: readonly (readonly [string, string, string])[];
  stepItems: readonly (readonly [string, string])[];
  screensEyebrow: string;
  screensHeading: string;
  screensLede: string;
  screensPrev: string;
  screensNext: string;
  screens: readonly (readonly [string, string, string, string])[];
  gamesEyebrow: string;
  gamesHeading: string;
  gamesIntro: string;
  gamesLegendAria: string;
  gamesHint: string;
  gamesPrev: string;
  gamesNext: string;
  gameSectionsAria: string;
  classicsTab: string;
  braveSection: string;
  tagRoulette: string;
  tagCoin: string;
  surchargeEyebrow: string;
  surchargeHeading: string;
  stakeGroupAria: string;
  stakePctAria: string;
  stakeAmountAria: string;
  surcharges: readonly StakeOption[];
  stakeExampleEyebrow: string;
  stakeExampleBase: (people: number, each: string) => string;
  stakeLast: string;
  stakeOthers: (people: number) => string;
  stakeTotal: string;
  stakeEach: string;
  stakeTotalNote: string;
  finalHeading: string;
  footerPrivacy: string;
  privacyHeading: string;
  privacyBody: (payoutDays: number, photoDays: number, billDays: number) => string;
  privacyLink: string;
};

export const HOME_COPY_ES: HomeCopy = {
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
  tryDemo: "Demo",
  gamesNav: "Juegos",
  noSignupDesktop: "Sin registrarte · Entras con un QR o un link",
  seeMyOutings: "Ver mis salidas",
  exampleAria: "Ejemplo de un grupo",
  exampleTitle: "Paseo a la playa · ejemplo",
  examplePeople: "4 personas",
  exampleTotalLabel: "Total de la salida",
  exampleTotalValue: "$184.000",
  exampleProgress: "12 de 12 asignados",
  exampleTipLabel: "Propina $16.400",
  exampleYou: "Tú",
  exampleOwesTitle: "Cada uno debe",
  occasionsEyebrow: "Para cualquier ocasión",
  occasionsHeading: "Con la familia, los amigos o la pega.",
  occasionsHint: "Toca una ocasión para ver un ejemplo",
  occasions: [
    { id: "comida", title: "Comida o bar", short: "Cada uno elige lo que pidió.", long: "Foto de la boleta y cada uno elige lo que pidió.", tags: ["Boleta", "Propina", "Compartidos"] },
    { id: "asado", title: "Asado en casa", short: "Carne, carbón y bebidas al pozo.", long: "Carne, carbón y bebidas al pozo, aunque haya pagado uno solo.", tags: ["Carne", "Carbón", "Bebidas"] },
    { id: "viaje", title: "Viaje o paseo", short: "Bencina, peajes, cabaña y súper.", long: "Bencina, peajes, cabaña y súper, sumados día a día.", tags: ["Bencina", "Peajes", "Cabaña"] },
    { id: "regalo", title: "Regalo grupal", short: "Uno compra, todos ponen su parte.", long: "Uno compra y todos ponen su parte, sin perseguir a nadie.", tags: ["Regalo", "Aporte", "Por persona"] },
    { id: "casa", title: "Casa compartida", short: "Arriendo, cuentas y el aseo.", long: "Arriendo, cuentas del mes y el aseo, claros para todos.", tags: ["Arriendo", "Cuentas", "Aseo"] },
    { id: "panorama", title: "Panorama", short: "Entradas, Uber y la previa.", long: "Entradas, Uber y la previa, en una sola salida.", tags: ["Entradas", "Uber", "Previa"] },
    { id: "cumple", title: "Cumpleaños", short: "Torta, velas y regalo entre todos.", long: "Torta, bebidas y el regalo, aunque lo haya comprado una sola persona.", tags: ["Torta", "Regalo", "Bebidas"] },
    { id: "pega", title: "Almuerzo de pega", short: "Pedidos, cafés y la once.", long: "Pedidos, cafés y la once de la semana, sin andar cobrando uno por uno.", tags: ["Almuerzo", "Café", "Once"] },
    { id: "fiestas", title: "Fiestas Patrias", short: "Asado, empanadas y fonda.", long: "Asado, empanadas y la fonda, con un solo fondo común.", tags: ["Asado", "Empanadas", "Fonda"] },
    { id: "futbol", title: "Partido de fútbol", short: "Cancha, árbitro y bebidas.", long: "Arriendo de la cancha, el árbitro y las bebidas del partido.", tags: ["Cancha", "Árbitro", "Bebidas"] },
    { id: "matrimonio", title: "Matrimonio", short: "Banquete, flores y fotos.", long: "El banquete, las flores y las fotos, repartidos entre quienes participan.", tags: ["Banquete", "Flores", "Fotos"] },
    { id: "mascotas", title: "Mascotas", short: "Veterinario, comida y baño.", long: "Veterinario, comida y guardería, claros entre quienes comparten al regalón.", tags: ["Vet", "Comida", "Baño"] },
  ],
  groupsEyebrow: "Grupos recurrentes",
  groupsHeading: "Forma tu grupo.",
  groupsLede: "Junta a quienes salen seguido. Abren salidas en un toque, sin volver a escanear el QR, y ven el saldo acumulado entre salidas cerradas.",
  groupsBenefits: ["Salidas en un toque", "El QR se escanea una sola vez", "Saldo acumulado entre salidas cerradas"],
  groupsCta: "Forma tu grupo",
  groupsCardName: "Los del lab",
  groupsCardPeople: "4 personas",
  groupsCardCode: "A1B2C3",
  groupsCardGroupEyebrow: (code) => `Grupo · ${code}`,
  groupsMembers: ["Cata", "Benja", "Sofi", "Tú"],
  groupsCardMembersTitle: (count) => `Integrantes (${count})`,
  groupsCardOutingsTitle: (count) => `Salidas del grupo (${count})`,
  groupsCardOuting: "Asado del viernes",
  groupsCardOutingTotal: "$86.400",
  groupsCardClosed: "Cerrada",
  groupsCardBalanceLabel: "Saldo acumulado",
  groupsCardBetweenOthers: "Entre otros integrantes",
  groupsCardBalance: "Benja le debe $12.400 a Cata en total",
  problemEyebrow: "El problema",
  problemHeading: "Dividir la boleta no debería ser un trámite.",
  problemLede: "Uno paga, otro calcula y alguien termina poniendo de más. Divider hace las cuentas por el grupo.",
  problemWithout: "Sin Divider",
  problemWith: "Con Divider",
    problemMessy: ["Yo pagué la boleta, después vemos", "¿Alguien pidió la coca?", "Te transfiero cuando pueda…", "¿Y la propina quién la pone?", "Me perdí con las cuentas", "Yo puse la tarjeta", "Anota mi parte porfa"],
  problemMessyNote: "Cuentas a mano, mensajes cruzados y alguien que queda debiendo.",
  problemCleanNote: "Cada uno ve su total y a quién transferir.",
    exampleRows: [["Ana", "$38.200"], ["Tú", "$52.400"], ["Diego", "$52.000"], ["Sofi", "$41.400"]],
  stepsAria: "Cómo funciona",
  steps: [
    ["01", "Suben los gastos", "Una foto de la boleta o anotados a mano, de una salida o de un viaje entero."],
    ["02", "Cada uno elige sus gastos", "Entran con un QR o un link. Lo compartido se divide parejo."],
    ["03", "Todo cuadra", "Cada uno ve cuánto debe y a quién, con propina y descuentos incluidos."],
  ],
  stepItems: [["Pizza", "$8.900"], ["Bebidas", "$5.400"], ["Postre", "$3.200"]],
  screensEyebrow: "Así se ve",
  screensHeading: "De la boleta al QR en un minuto.",
  screensLede: "Después, cada uno elige sus gastos desde su teléfono.",
  screensPrev: "Captura anterior",
  screensNext: "Captura siguiente",
  screens: [
    ["01", "Crea la salida", "/pantallas/salidas.png", "Pantalla Mis salidas, con la salida en curso y las anteriores"],
    ["02", "Saca la foto", "/pantallas/foto.png", "Pantalla de la cámara encuadrando la boleta"],
    ["03", "Revisa lo que leímos", "/pantallas/verificar.png", "Pantalla para revisar los ítems leídos de la boleta"],
    ["04", "Comparte el QR", "/pantallas/qr.png", "Pantalla con el QR y el código para invitar"],
  ],
  gamesEyebrow: "Para ponerle sazón",
  gamesHeading: "¿Se la juegan?",
  gamesIntro: "Antes de pagar, tu grupo puede jugar diez minijuegos rápidos: ocho clásicos con nivel Normal o Difícil y práctica previa, más Ruleta y Cara o sello para los más valientes.",
  gamesLegendAria: "Elige un juego",
  gamesHint: "Desliza o toca una portada para cambiar de juego",
  gamesPrev: "Juego anterior",
  gamesNext: "Juego siguiente",
  gameSectionsAria: "Sección de juegos",
  classicsTab: "Clásicos",
  braveSection: "Para los más valientes",
  tagRoulette: "Uno no paga",
  tagCoin: "No paga o paga doble",
  surchargeEyebrow: "Recargo opcional",
  surchargeHeading: "Castigos con recargo",
  stakeGroupAria: "Tipo de castigo",
  stakePctAria: "Porcentaje del recargo",
  stakeAmountAria: "Monto fijo del recargo",
  surcharges: [
      { id: "recargo", title: "Porcentaje (5 a 20%)", short: "Porcentaje", desc: "El último paga ese % extra sobre lo suyo y los demás se lo reparten como descuento. El total no cambia." },
      { id: "monto", title: "Monto fijo", short: "Monto fijo", desc: "El último paga un monto fijo que los demás se reparten como descuento. Si hay empate, se divide entre los últimos." },
      { id: "valientes", title: "Para los más valientes", short: "Más valientes", desc: "" },
  ],
  stakeExampleEyebrow: "Ejemplo",
  stakeExampleBase: (people, each) => `${people} personas deben ${each} cada una`,
  stakeLast: "La última persona",
  stakeOthers: (people) => `Las otras ${people}`,
  stakeTotal: "Total del grupo",
  stakeEach: "c/u",
  stakeTotalNote: "El total no cambia: los demás se reparten el recargo como descuento.",
  finalHeading: "La próxima boleta, que sea de todos.",
  footerPrivacy: "Privacidad",
  privacyHeading: "Tus datos duran lo que dura la salida.",
  privacyBody: (payoutDays, photoDays, billDays) =>
    `Los datos de transferencia solo los ve tu salida y se borran apenas todos marcan que pagaron, o ${payoutDays} días después de cerrar la salida. Las fotos de boletas se borran a los ${photoDays} días y la salida completa a los ${billDays}. Puedes borrarla antes cuando quieras.`,
  privacyLink: "Cómo cuidamos tus datos",
};
