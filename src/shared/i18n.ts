import type { Locale } from "./locale";

export type SharedCopy = {
  privacy: string;
  loadingOutings: string;
  loadingScreen: string;
  retry: string;
  howItWorks: string;
  noGroupSession: string;
  goToMyOutings: string;
  noBillSession: string;
  haveCode: string;
  loadErrorText: (what: string) => string;
  loadErrorFallbackLink: string;
  close: string;
  cancel: string;
  save: string;
  shareLink: string;
  tip: string;
  tipOther: string;
  tipAmountAria: (label: string) => string;
  tipPercentAria: (label: string) => string;
  viewPhotoAria: (name: string) => string;
  photoTitle: (name: string) => string;
  loadingPhotoAria: string;
  photoAlt: (name: string) => string;
  photoRemoved: string;
  photoLoadError: string;
  tableBack: string;
  tableCodeWord: string;
  personCount: (n: number) => string;
  tableNavAria: string;
  tabs: { boletas: string; resumen: string; juegos: string; qr: string };
  receiptsUnassignedAria: (n: number) => string;
  demo: string;
  you: string;
  copiedLink: string;
  copyLinkError: string;
  copiedData: string;
  copyDataError: string;
  sessionCheckError: string;
  sessionGuestError: string;
  billWhat: string;
  receiptWhat: string;
  groupWhat: string;
  brandHomeAria: string;
  colorMarkAria: string;
};

export const SHARED_COPY: Record<Locale, SharedCopy> = {
  es: {
    privacy: "Privacidad",
    loadingOutings: "Cargando tus salidas…",
    loadingScreen: "Cargando pantalla…",
    retry: "Reintentar",
    howItWorks: "Cómo funciona",
    noGroupSession: "No tienes una sesión para este grupo. Pide el enlace para volver a unirte.",
    goToMyOutings: "Ir a Mis salidas",
    noBillSession: "No tienes una sesión para esta salida. Pide el código para volver a unirte.",
    haveCode: "Tengo un código",
    loadErrorText: (what) => `No pudimos cargar ${what}. Intenta de nuevo.`,
    loadErrorFallbackLink: "Ir a mis salidas",
    close: "Cerrar",
    cancel: "Cancelar",
    save: "Guardar",
    shareLink: "Compartir link",
    tip: "Propina",
    tipOther: "Otra",
    tipAmountAria: (label) => `${label}, monto`,
    tipPercentAria: (label) => `${label}, porcentaje`,
    viewPhotoAria: (name) => `Ver foto de ${name}`,
    photoTitle: (name) => `Foto de ${name}`,
    loadingPhotoAria: "Cargando la foto",
    photoAlt: (name) => `Foto de la boleta ${name}`,
    photoRemoved: "La foto ya se borró.",
    photoLoadError: "No pudimos cargar la foto.",
    tableBack: "Mis salidas",
    tableCodeWord: "Código\u00a0",
    personCount: (n) => `${n} ${n === 1 ? "persona" : "personas"}`,
    tableNavAria: "Navegación de la salida",
    tabs: { boletas: "Boletas", resumen: "Resumen", juegos: "Juegos", qr: "QR" },
    receiptsUnassignedAria: (n) => `Boletas, ${n} sin asignar`,
    demo: "Demo",
    you: "Tú",
    copiedLink: "Link copiado",
    copyLinkError: "No pudimos copiar el link.",
    copiedData: "Datos copiados",
    copyDataError: "No pudimos copiar los datos.",
    sessionCheckError: "No pudimos revisar tu sesión. Intenta de nuevo.",
    sessionGuestError: "No pudimos iniciar tu sesión. Intenta de nuevo.",
    billWhat: "la salida",
    receiptWhat: "la boleta",
    groupWhat: "el grupo",
    brandHomeAria: "Divider, inicio",
    colorMarkAria: "Un disco partido: una mitad asignada y la otra por asignar",
  },
  en: {
    privacy: "Privacy",
    loadingOutings: "Loading your outings…",
    loadingScreen: "Loading screen…",
    retry: "Retry",
    howItWorks: "How it works",
    noGroupSession: "You do not have a session for this group. Ask for the invite link to join again.",
    goToMyOutings: "Go to My outings",
    noBillSession: "You do not have a session for this outing. Ask for the code to join again.",
    haveCode: "I have a code",
    loadErrorText: (what) => `We could not load ${what}. Please try again.`,
    loadErrorFallbackLink: "Go to my outings",
    close: "Close",
    cancel: "Cancel",
    save: "Save",
    shareLink: "Share link",
    tip: "Tip",
    tipOther: "Other",
    tipAmountAria: (label) => `${label}, amount`,
    tipPercentAria: (label) => `${label}, percentage`,
    viewPhotoAria: (name) => `View photo of ${name}`,
    photoTitle: (name) => `Photo of ${name}`,
    loadingPhotoAria: "Loading photo",
    photoAlt: (name) => `Receipt photo for ${name}`,
    photoRemoved: "This photo has already been deleted.",
    photoLoadError: "We could not load the photo.",
    tableBack: "My outings",
    tableCodeWord: "Code\u00a0",
    personCount: (n) => `${n} ${n === 1 ? "person" : "people"}`,
    tableNavAria: "Outing navigation",
    tabs: { boletas: "Receipts", resumen: "Summary", juegos: "Games", qr: "QR" },
    receiptsUnassignedAria: (n) => `Receipts, ${n} unassigned`,
    demo: "Demo",
    you: "You",
    copiedLink: "Link copied",
    copyLinkError: "We could not copy the link.",
    copiedData: "Details copied",
    copyDataError: "We could not copy the details.",
    sessionCheckError: "We could not check your session. Please try again.",
    sessionGuestError: "We could not start your session. Please try again.",
    billWhat: "the outing",
    receiptWhat: "the receipt",
    groupWhat: "the group",
    brandHomeAria: "Divider, home",
    colorMarkAria: "A split disc: one half assigned and the other unassigned",
  },
};
