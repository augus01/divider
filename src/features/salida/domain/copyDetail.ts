import type { Locale } from "@/shared/locale";

export type SalidaDetailCopy = {
  unitsLeft: (n: number) => string;
  yourUnitsAria: (name: string) => string;
  releaseUnitAria: (name: string, single: boolean) => string;
  takeAnotherUnitAria: (name: string) => string;
  releaseOneBtn: (single: boolean) => string;
  takeOneAria: (name: string) => string;
  joinItemAria: (name: string, owners: string) => string;
  takeOneBtn: string;
  joinBtn: string;
  unclaimAria: (name: string) => string;
  mineAria: (name: string) => string;
  removeMineBtn: string;
  mineBtn: string;
  editSplitAria: (name: string, existing: boolean) => string;
  editSplitBtn: string;
  splitBtn: string;
  betweenPeople: (n: number) => string;
  sharesAria: (name: string) => string;
  splitLegend: (name: string) => string;
  splitDesc: (qty: number, hasOwners: boolean) => string;
  selectAll: string;
  saveSplit: string;
  discountDesc: string;
  paidByPrefix: string;
  whoPaidAria: (name: string) => string;
  tipOfAria: (name: string) => string;
  viewReceiptAria: (name: string) => string;
  backToReceiptsAria: string;
  backToReceiptsText: string;
  editReceiptAria: (name: string) => string;
  editBtn: string;
  changePhotoAria: (name: string) => string;
  changePhotoBtn: string;
  removeReceiptAria: (name: string) => string;
  removeBtn: string;
  yourShareOfOuting: string;
  betweenCount: (n: number) => string;
  equalClosedSub: string;
  equalOpenSub: string;
  unfinishedAria: (name: string) => string;
  unfinishedHint: string;
  finishBtn: string;
  splitEqualWord: string;
  splitItemsWord: string;
  tipPlusAmount: (amt: string) => string;
  tipPlusPct: (pct: number, amt: string) => string;
  noTipDot: string;
  outingTotalTitle: string;
  receiptCount: (n: number) => string;
  equalSplitText: string;
  assignedOf: (owned: number, total: number) => string;
  tipAmountLabel: (amt: string) => string;
  inThisOuting: (n: number) => string;
  youParen: string;
  membersHeading: (n: number, closed: boolean) => string;
  closeOutingTitle: string;
  totalWithOptionalTip: (amt: string, hasTip: boolean) => string;
  hostCloses: string;
  closingBtn: string;
  goToReceiptsBtn: string;
  summaryHeading: string;
  shareSummaryBtn: string;
  incomingPending: (count: number, names: string) => string;
  incomingDone: (total: number) => string;
  hintAllEvenOwn: string;
  hintNobodyOwes: string;
  hintWaitAssigned: string;
  hintTransferToYou: string;
  hintTransferToOther: (name: string) => string;
  transfersTitle: string;
  transfersWithTip: string;
  paidPill: string;
  pendingPill: string;
  transfersOpenHint: string;
  payoutExpiredHint: (days: number) => string;
  retryBtn: string;
  summarySheetTitle: string;
  buildingSummary: string;
  summaryLoadError: string;
  summaryPreviewAria: string;
  includeBankLabel: string;
  noBankDetailsNote: string;
  openWhatsApp: string;
  summaryCopied: string;
  summaryCopyError: string;
  copyTextBtn: string;
};

export const SALIDA_DETAIL_COPY: Record<Locale, SalidaDetailCopy> = {
  es: {
    unitsLeft: (n) => (n === 1 ? "Falta 1 unidad" : `Faltan ${n} unidades`),
    yourUnitsAria: (name) => `Tus unidades de ${name}`,
    releaseUnitAria: (name, single) => (single ? `Soltar mi unidad de ${name}` : `Soltar 1 unidad de ${name}`),
    takeAnotherUnitAria: (name) => `Tomar otra unidad de ${name}`,
    releaseOneBtn: (single) => (single ? "Soltar" : "Soltar 1"),
    takeOneAria: (name) => `Tomar 1 de ${name}`,
    joinItemAria: (name, owners) => `Sumarme a ${name}, que tiene ${owners}`,
    takeOneBtn: "Tomar 1",
    joinBtn: "Sumarme",
    unclaimAria: (name) => `Quitar mi parte de ${name}`,
    mineAria: (name) => `Es mío: ${name}`,
    removeMineBtn: "Quitar",
    mineBtn: "Es mío",
    editSplitAria: (name, existing) => `${existing ? "Editar división de" : "Dividir"} ${name}`,
    editSplitBtn: "Editar división",
    splitBtn: "Dividir",
    betweenPeople: (n) => `Entre ${n} personas`,
    sharesAria: (name) => `Partes de ${name}`,
    splitLegend: (name) => `¿Quiénes comparten ${name}?`,
    splitDesc: (qty, hasOwners) =>
      `El total de ${qty > 1 ? `las ${qty} unidades` : "este ítem"} se reparte en partes iguales.${hasOwners ? " Al guardar, se reemplaza la asignación actual." : ""}`,
    selectAll: "Seleccionar a todos",
    saveSplit: "Guardar división",
    discountDesc: "Se reparte según lo que consumió cada persona.",
    paidByPrefix: "Pagó",
    whoPaidAria: (name) => `Quién pagó ${name}`,
    tipOfAria: (name) => `Propina de ${name}`,
    viewReceiptAria: (name) => `Ver boleta ${name}`,
    backToReceiptsAria: "Volver a todas las boletas",
    backToReceiptsText: "← Boletas",
    editReceiptAria: (name) => `Editar boleta ${name}`,
    editBtn: "Editar",
    changePhotoAria: (name) => `Cambiar foto de la boleta ${name}`,
    changePhotoBtn: "Cambiar foto",
    removeReceiptAria: (name) => `Quitar boleta ${name}`,
    removeBtn: "Quitar",
    yourShareOfOuting: "Tu parte de la salida",
    betweenCount: (n) => `Entre ${n} ${n === 1 ? "persona" : "personas"}`,
    equalClosedSub: "Se dividió parejo.",
    equalOpenSub: "Si entra alguien más, se vuelve a dividir.",
    unfinishedAria: (name) => `${name}, sin terminar`,
    unfinishedHint: "Falta revisarla para sumarla a la salida",
    finishBtn: "Terminar",
    splitEqualWord: "Partes iguales",
    splitItemsWord: "Por ítem",
    tipPlusAmount: (amt) => ` + propina ${amt}`,
    tipPlusPct: (pct, amt) => ` + propina ${pct}% ${amt}`,
    noTipDot: " · sin propina",
    outingTotalTitle: "Total de la salida",
    receiptCount: (n) => `${n} ${n === 1 ? "boleta" : "boletas"}`,
    equalSplitText: "En partes iguales",
    assignedOf: (owned, total) => `${owned} de ${total} asignados`,
    tipAmountLabel: (amt) => `Propina ${amt}`,
    inThisOuting: (n) => `En esta salida (${n})`,
    youParen: " (Tú)",
    membersHeading: (n, closed) => `Integrantes (${n}) · ${closed ? "cada uno paga" : "cada uno debe"}`,
    closeOutingTitle: "Cerrar salida",
    totalWithOptionalTip: (amt, hasTip) => `Total ${amt}${hasTip ? ", con propina" : ""}`,
    hostCloses: "La cierra el anfitrión.",
    closingBtn: "Cerrando…",
    goToReceiptsBtn: "Ir a Boletas",
    summaryHeading: "Resumen",
    shareSummaryBtn: "Compartir resumen",
    incomingPending: (count, names) => `${count === 1 ? "Falta" : "Faltan"} por pagarte: ${names}`,
    incomingDone: (total) => (total === 1 ? "Ya te pagaron" : "Ya te pagaron todos"),
    hintAllEvenOwn: "No debes ni te deben nada.",
    hintNobodyOwes: "Nadie le debe a nadie.",
    hintWaitAssigned: "Verás las transferencias cuando todo esté asignado.",
    hintTransferToYou: "Te transfieren a ti",
    hintTransferToOther: (name) => `Le transfieren a ${name}`,
    transfersTitle: "Transferencias",
    transfersWithTip: "Transferencias · con propina",
    paidPill: "Pagado",
    pendingPill: "Pendiente",
    transfersOpenHint: "Cuando se cierre la salida podrás copiar los datos y marcar tu pago.",
    payoutExpiredHint: (days) => `El plazo de ${days} días para guardar los datos de transferencia ya venció.`,
    retryBtn: "Reintentar",
    summarySheetTitle: "Resumen para enviar",
    buildingSummary: "Armando resumen…",
    summaryLoadError: "No pudimos armar el resumen. Intenta de nuevo.",
    summaryPreviewAria: "Texto del resumen",
    includeBankLabel: "Incluir datos para transferir",
    noBankDetailsNote: "No se incluyen datos bancarios porque no hay datos guardados vigentes.",
    openWhatsApp: "Abrir en WhatsApp",
    summaryCopied: "Resumen copiado",
    summaryCopyError: "No pudimos copiar el resumen. Selecciónalo y cópialo a mano.",
    copyTextBtn: "Copiar texto",
  },
  en: {
    unitsLeft: (n) => (n === 1 ? "1 unit left" : `${n} units left`),
    yourUnitsAria: (name) => `Your units of ${name}`,
    releaseUnitAria: (name, single) => (single ? `Release my unit of ${name}` : `Release 1 unit of ${name}`),
    takeAnotherUnitAria: (name) => `Take another unit of ${name}`,
    releaseOneBtn: (single) => (single ? "Release" : "Release 1"),
    takeOneAria: (name) => `Take 1 of ${name}`,
    joinItemAria: (name, owners) => `Join ${name}, claimed by ${owners}`,
    takeOneBtn: "Take 1",
    joinBtn: "Join",
    unclaimAria: (name) => `Remove my share of ${name}`,
    mineAria: (name) => `Claim ${name}`,
    removeMineBtn: "Remove",
    mineBtn: "Mine",
    editSplitAria: (name, existing) => `${existing ? "Edit split for" : "Split"} ${name}`,
    editSplitBtn: "Edit split",
    splitBtn: "Split",
    betweenPeople: (n) => `Split among ${n} people`,
    sharesAria: (name) => `Shares of ${name}`,
    splitLegend: (name) => `Who is sharing ${name}?`,
    splitDesc: (qty, hasOwners) =>
      `The total for ${qty > 1 ? `all ${qty} units` : "this item"} is split equally.${hasOwners ? " Saving replaces the current assignment." : ""}`,
    selectAll: "Select everyone",
    saveSplit: "Save split",
    discountDesc: "Distributed proportionally to each person's items.",
    paidByPrefix: "Paid by",
    whoPaidAria: (name) => `Who paid for ${name}`,
    tipOfAria: (name) => `Tip for ${name}`,
    viewReceiptAria: (name) => `View receipt ${name}`,
    backToReceiptsAria: "Back to all receipts",
    backToReceiptsText: "← Receipts",
    editReceiptAria: (name) => `Edit receipt ${name}`,
    editBtn: "Edit",
    changePhotoAria: (name) => `Change photo for receipt ${name}`,
    changePhotoBtn: "Change photo",
    removeReceiptAria: (name) => `Remove receipt ${name}`,
    removeBtn: "Remove",
    yourShareOfOuting: "Your share of the outing",
    betweenCount: (n) => `Split among ${n} ${n === 1 ? "person" : "people"}`,
    equalClosedSub: "Split equally.",
    equalOpenSub: "If someone else joins, it recalculates automatically.",
    unfinishedAria: (name) => `${name}, unfinished`,
    unfinishedHint: "Needs review before adding to the outing",
    finishBtn: "Finish",
    splitEqualWord: "Split equally",
    splitItemsWord: "By item",
    tipPlusAmount: (amt) => ` + tip ${amt}`,
    tipPlusPct: (pct, amt) => ` + ${pct}% tip ${amt}`,
    noTipDot: " · no tip",
    outingTotalTitle: "Outing total",
    receiptCount: (n) => `${n} ${n === 1 ? "receipt" : "receipts"}`,
    equalSplitText: "Split equally",
    assignedOf: (owned, total) => `${owned} of ${total} assigned`,
    tipAmountLabel: (amt) => `Tip ${amt}`,
    inThisOuting: (n) => `In this outing (${n})`,
    youParen: " (You)",
    membersHeading: (n, closed) => `Members (${n}) · ${closed ? "each person pays" : "each person owes"}`,
    closeOutingTitle: "Close outing",
    totalWithOptionalTip: (amt, hasTip) => `Total ${amt}${hasTip ? ", including tip" : ""}`,
    hostCloses: "The host closes the outing.",
    closingBtn: "Closing…",
    goToReceiptsBtn: "Go to Receipts",
    summaryHeading: "Summary",
    shareSummaryBtn: "Share summary",
    incomingPending: (_count, names) => `Waiting on payment from: ${names}`,
    incomingDone: (total) => (total === 1 ? "You have been paid" : "Everyone has paid you"),
    hintAllEvenOwn: "You neither owe nor are owed anything.",
    hintNobodyOwes: "Nobody owes anyone.",
    hintWaitAssigned: "Transfers will appear once everything is assigned.",
    hintTransferToYou: "Others will transfer to you",
    hintTransferToOther: (name) => `Others will transfer to ${name}`,
    transfersTitle: "Transfers",
    transfersWithTip: "Transfers · with tip",
    paidPill: "Paid",
    pendingPill: "Pending",
    transfersOpenHint: "Once the outing closes, you can copy bank details and mark your payment.",
    payoutExpiredHint: (days) => `The ${days}-day window to keep bank transfer details has expired.`,
    retryBtn: "Retry",
    summarySheetTitle: "Shareable summary",
    buildingSummary: "Building summary…",
    summaryLoadError: "We could not build the summary. Please try again.",
    summaryPreviewAria: "Summary text",
    includeBankLabel: "Include bank transfer details",
    noBankDetailsNote: "Bank details are not included because no active transfer details are saved.",
    openWhatsApp: "Open in WhatsApp",
    summaryCopied: "Summary copied",
    summaryCopyError: "We could not copy the summary. Select it and copy it manually.",
    copyTextBtn: "Copy text",
  },
};
