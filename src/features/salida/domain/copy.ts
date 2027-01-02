import type { Locale } from "@/shared/locale";

export type SalidaCopy = {
  openingOuting: string;
  gamesWhat: string;
  closedHeading: string;
  equalHeading: string;
  chooseHeading: string;
  closedLede: string;
  liveLede: string;
  inviteEyebrow: string;
  inviteQrAria: (code: string) => string;
  inviteHint: string;
  inviteShareText: (merchant: string, code: string) => string;
  fallbackOutingName: string;
  loading: string;
  yourOutingFallback: string;
  codeCopied: string;
  codeFallback: (code: string) => string;
  backToReviewAria: string;
  demoStep2of2: string;
  step3of3: string;
  readyLive: string;
  qrEnterAria: (title: string) => string;
  shareLinkBtn: string;
  copyCodeBtn: string;
  alreadyJoined: string;
  people: (n: number) => string;
  you: string;
  waiting: string;
  goToOutingBtn: string;
  enterCodeRequired: string;
  enterNameRequired: string;
  codeEyebrow: (code: string) => string;
  haveCode: string;
  joinTitle: string;
  joinSubtitle: string;
  codeLabel: string;
  yourNameLabel: string;
  namePlaceholder: string;
  joinBtn: string;
  receiptsCount: (n: number) => string;
  receiptsPlain: string;
  addReceiptAria: string;
  addReceiptBtn: string;
  yourPart: string;
  unassignedCount: (n: number) => string;
  allAssigned: string;
  includesTip: string;
  openReceiptHint: (multiple: boolean, hasItems: boolean) => string;
  hostReviewing: string;
  confirmRemoveTitle: (name: string) => string;
  confirmCloseTitle: string;
  confirmRemoveBody: string;
  confirmCloseBody: string;
  closeBreakdownAria: string;
  tipPlain: string;
  tipPctLabel: (pct: number) => string;
  noTip: string;
  totalToPay: string;
  eachPaysWithGame: string;
  cancel: string;
  yesRemove: string;
  yesClose: string;
  includesTipAmount: (amt: string) => string;
  choosing: string;
  wonRoulette: string;
  wonCoin: string;
  everyonePays: string;
  everyoneOwes: string;
  assignedRatio: (assigned: string, total: string) => string;
  unassignedLabel: string;
  closedSavedSub: string;
  everythingBalances: string;
  missingExpenses: (n: number) => string;
  totalPlusTip: (base: string, tip: string) => string;
  privacyActionsAria: string;
  deleteMyData: string;
  deleteMyDataTitle: string;
  deleteMyDataBody: string;
  deleteMyDataError: string;
  roundsLoadError: string;
  amountsChangedByGame: string;
  saveSplitError: string;
  removeReceiptError: string;
  savePayerError: string;
  saveTipError: string;
};

export const SALIDA_COPY: Record<Locale, SalidaCopy> = {
  es: {
    openingOuting: "Abriendo la salida…",
    gamesWhat: "los juegos de la salida",
    closedHeading: "Salida cerrada",
    equalHeading: "Partes iguales",
    chooseHeading: "Elige tus gastos",
    closedLede: "Quedó guardada en Mis salidas.",
    liveLede: "Tu grupo ve los montos en vivo. El anfitrión cierra la salida desde Resumen.",
    inviteEyebrow: "Invita a tu grupo",
    inviteQrAria: (code) => `Código QR para entrar a la salida ${code}`,
    inviteHint: "Comparte el QR o el código con tu grupo.",
    inviteShareText: (merchant, code) => `Súmate a "${merchant}" en Divider. Código ${code}`,
    fallbackOutingName: "la salida",
    loading: "Cargando…",
    yourOutingFallback: "Tu salida",
    codeCopied: "Código copiado",
    codeFallback: (code) => `Código: ${code}`,
    backToReviewAria: "Volver a revisar la boleta",
    demoStep2of2: "Demo · Paso 2 de 2",
    step3of3: "Paso 3 de 3",
    readyLive: "Salida lista · en vivo",
    qrEnterAria: (title) => `Código QR para entrar a ${title}`,
    shareLinkBtn: "Compartir link",
    copyCodeBtn: "Copiar código",
    alreadyJoined: "Ya entraron",
    people: (n) => `${n} ${n === 1 ? "persona" : "personas"}`,
    you: "Tú",
    waiting: "Esperando…",
    goToOutingBtn: "Ir a la salida",
    enterCodeRequired: "Escribe el código de la salida.",
    enterNameRequired: "Escribe tu nombre.",
    codeEyebrow: (code) => `Código ${code}`,
    haveCode: "Tengo un código",
    joinTitle: "Súmate a la salida",
    joinSubtitle: "Solo necesitas tu nombre, sin registrarte.",
    codeLabel: "Código",
    yourNameLabel: "Tu nombre",
    namePlaceholder: "Ej: Cata",
    joinBtn: "Entrar",
    receiptsCount: (n) => `Boletas (${n})`,
    receiptsPlain: "Boletas",
    addReceiptAria: "Agregar otra boleta",
    addReceiptBtn: "+ Boleta",
    yourPart: "Tu parte",
    unassignedCount: (n) => `${n} sin asignar`,
    allAssigned: "Todo asignado",
    includesTip: "Incluye propina",
    openReceiptHint: (multiple, hasItems) =>
      `Abre ${multiple ? "una" : "la"} boleta para ${hasItems ? "elegir tus gastos" : "ver el detalle"}.`,
    hostReviewing: "El anfitrión está revisando la boleta.",
    confirmRemoveTitle: (name) => `¿Quitar "${name}"?`,
    confirmCloseTitle: "¿Cerrar la salida?",
    confirmRemoveBody: "También se borran sus gastos y quién los eligió.",
    confirmCloseBody: "Los montos quedan guardados y no se pueden cambiar.",
    closeBreakdownAria: "Desglose de la salida",
    tipPlain: "Propina",
    tipPctLabel: (pct) => `Propina ${pct}%`,
    noTip: "Sin propina",
    totalToPay: "Total a pagar",
    eachPaysWithGame: "Cada uno paga, con el juego",
    cancel: "Cancelar",
    yesRemove: "Sí, quitar",
    yesClose: "Sí, cerrar",
    includesTipAmount: (amt) => `Incluye ${amt} de propina`,
    choosing: "Eligiendo",
    wonRoulette: "Ganó la ruleta",
    wonCoin: "Ganó cara o sello",
    everyonePays: "Cada uno paga",
    everyoneOwes: "Cada uno debe",
    assignedRatio: (assigned, total) => `${assigned} / ${total} asignados`,
    unassignedLabel: "Sin asignar",
    closedSavedSub: "Los montos quedaron guardados",
    everythingBalances: "Todo cuadra",
    missingExpenses: (n) => `${n} ${n === 1 ? "gasto" : "gastos"}`,
    totalPlusTip: (base, tip) => `${base} + propina ${tip}`,
    privacyActionsAria: "Acciones de privacidad",
    deleteMyData: "Borrar mis datos",
    deleteMyDataTitle: "¿Borrar tus datos?",
    deleteMyDataBody: "Se borrarán tus datos de transferencia y tu nombre cambiará a Invitado. Los montos no cambiarán.",
    deleteMyDataError: "No pudimos borrar tus datos. Intenta de nuevo.",
    roundsLoadError: "No pudimos consultar las rondas. Intenta de nuevo.",
    amountsChangedByGame: "Los montos cambiaron por el juego. Revísalos y vuelve a cerrar.",
    saveSplitError: "No pudimos guardar la división. Intenta de nuevo.",
    removeReceiptError: "No pudimos quitar la boleta. Intenta de nuevo.",
    savePayerError: "No pudimos guardar quién pagó. Intenta de nuevo.",
    saveTipError: "No pudimos guardar la propina. Intenta de nuevo.",
  },
  en: {
    openingOuting: "Opening outing…",
    gamesWhat: "the outing games",
    closedHeading: "Outing closed",
    equalHeading: "Split equally",
    chooseHeading: "Pick your items",
    closedLede: "Saved in My outings.",
    liveLede: "Your group sees amounts update live. The host closes the outing from Summary.",
    inviteEyebrow: "Invite your group",
    inviteQrAria: (code) => `QR code to join outing ${code}`,
    inviteHint: "Share the QR code or code with your group.",
    inviteShareText: (merchant, code) => `Join "${merchant}" on Divider. Code ${code}`,
    fallbackOutingName: "the outing",
    loading: "Loading…",
    yourOutingFallback: "Your outing",
    codeCopied: "Code copied",
    codeFallback: (code) => `Code: ${code}`,
    backToReviewAria: "Back to review receipt",
    demoStep2of2: "Demo · Step 2 of 2",
    step3of3: "Step 3 of 3",
    readyLive: "Outing ready · live",
    qrEnterAria: (title) => `QR code to join ${title}`,
    shareLinkBtn: "Share link",
    copyCodeBtn: "Copy code",
    alreadyJoined: "Joined so far",
    people: (n) => `${n} ${n === 1 ? "person" : "people"}`,
    you: "You",
    waiting: "Waiting…",
    goToOutingBtn: "Go to outing",
    enterCodeRequired: "Enter the outing code.",
    enterNameRequired: "Enter your name.",
    codeEyebrow: (code) => `Code ${code}`,
    haveCode: "I have a code",
    joinTitle: "Join the outing",
    joinSubtitle: "Just enter your name, no sign-up required.",
    codeLabel: "Code",
    yourNameLabel: "Your name",
    namePlaceholder: "e.g. Alex",
    joinBtn: "Join",
    receiptsCount: (n) => `Receipts (${n})`,
    receiptsPlain: "Receipts",
    addReceiptAria: "Add another receipt",
    addReceiptBtn: "+ Receipt",
    yourPart: "Your share",
    unassignedCount: (n) => `${n} unassigned`,
    allAssigned: "All assigned",
    includesTip: "Includes tip",
    openReceiptHint: (multiple, hasItems) =>
      `Open ${multiple ? "a" : "the"} receipt to ${hasItems ? "pick your items" : "see the details"}.`,
    hostReviewing: "The host is reviewing the receipt.",
    confirmRemoveTitle: (name) => `Remove "${name}"?`,
    confirmCloseTitle: "Close the outing?",
    confirmRemoveBody: "Its items and claims will also be deleted.",
    confirmCloseBody: "Amounts will be locked and cannot be edited afterward.",
    closeBreakdownAria: "Outing breakdown",
    tipPlain: "Tip",
    tipPctLabel: (pct) => `Tip ${pct}%`,
    noTip: "No tip",
    totalToPay: "Total to pay",
    eachPaysWithGame: "Each person pays, with games",
    cancel: "Cancel",
    yesRemove: "Yes, remove",
    yesClose: "Yes, close",
    includesTipAmount: (amt) => `Includes ${amt} tip`,
    choosing: "Choosing",
    wonRoulette: "Won the roulette",
    wonCoin: "Won the coin flip",
    everyonePays: "Everyone pays",
    everyoneOwes: "Everyone owes",
    assignedRatio: (assigned, total) => `${assigned} / ${total} assigned`,
    unassignedLabel: "Unassigned",
    closedSavedSub: "Amounts have been saved",
    everythingBalances: "Everything balances",
    missingExpenses: (n) => `${n} ${n === 1 ? "item" : "items"}`,
    totalPlusTip: (base, tip) => `${base} + tip ${tip}`,
    privacyActionsAria: "Privacy actions",
    deleteMyData: "Delete my data",
    deleteMyDataTitle: "Delete your data?",
    deleteMyDataBody: "Your bank transfer details will be deleted and your name will change to Guest. Amounts will stay the same.",
    deleteMyDataError: "We could not delete your data. Please try again.",
    roundsLoadError: "We could not check game rounds. Please try again.",
    amountsChangedByGame: "Amounts changed because of the game. Review them and close again.",
    saveSplitError: "We could not save the split. Please try again.",
    removeReceiptError: "We could not remove the receipt. Please try again.",
    savePayerError: "We could not save who paid. Please try again.",
    saveTipError: "We could not save the tip. Please try again.",
  },
};
