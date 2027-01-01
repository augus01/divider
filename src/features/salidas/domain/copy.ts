import type { Locale } from "@/shared/locale";

export type SalidasCopy = {
  today: string;
  dateLocale: string;
  unnamedOuting: string;
  people: (n: number) => string;
  loadingOutings: string;
  tryDemo: string;
  demoError: string;
  myOutings: string;
  creating: string;
  newOuting: string;
  haveCode: string;
  loadError: string;
  retry: string;
  empty: string;
  noSessionHint: string;
  inProgress: string;
  statusLive: string;
  statusDraft: string;
  statusReview: string;
  demo: string;
  assigned: (owned: number, total: number) => string;
  equalSplit: string;
  totalPrefix: string;
  yourShare: string;
  past: string;
  youPaid: string;
  firstTime: string;
  howItWorks: string;
  askTitle: string;
  askSubtitle: string;
  sheetModeAria: string;
  joinMode: string;
  joinTitle: string;
  joinSubtitle: string;
  codeLabel: string;
  codeRequired: string;
  joinBtn: string;
  yourName: string;
  namePlaceholder: string;
  nameRequired: string;
  continueBtn: string;
  cancel: string;
  deleteAria: (name: string) => string;
  deleteTitle: string;
  deleteBody: string;
  deleteConfirm: string;
  deleteError: string;
};

export const SALIDAS_COPY: Record<Locale, SalidasCopy> = {
  es: {
    today: "Hoy",
    dateLocale: "es-CL",
    unnamedOuting: "Salida sin nombre",
    people: (n) => `${n} ${n === 1 ? "persona" : "personas"}`,
    loadingOutings: "Cargando tus salidas…",
    tryDemo: "Demo",
    demoError: "No pudimos preparar la demo. Intenta de nuevo.",
    myOutings: "Mis salidas",
    creating: "Creando…",
    newOuting: "Nueva salida",
    haveCode: "Tengo un código",
    loadError: "No pudimos cargar tus salidas.",
    retry: "Reintentar",
    empty: "Todavía no tienes salidas.",
    noSessionHint: "Si ya tenías salidas en este navegador, su sesión ya no está disponible. Vuelve a entrar con el código o el enlace de cada salida.",
    inProgress: "En curso",
    statusLive: "En vivo",
    statusDraft: "Preparando boleta",
    statusReview: "Revisando boleta",
    demo: "Demo",
    assigned: (owned, total) => `${owned} de ${total} asignados`,
    equalSplit: "En partes iguales",
    totalPrefix: "Total",
    yourShare: "Tu parte",
    past: "Anteriores",
    youPaid: "Pagaste",
    firstTime: "¿Primera vez?",
    howItWorks: "Cómo funciona",
    askTitle: "¿Cómo te llamas?",
    askSubtitle: "Tu grupo verá este nombre.",
    sheetModeAria: "¿Qué quieres hacer?",
    joinMode: "Unirme con código",
    joinTitle: "Súmate a la salida",
    joinSubtitle: "Escribe el código que te compartieron y tu nombre.",
    codeLabel: "Código de la salida",
    codeRequired: "Escribe el código de la salida.",
    joinBtn: "Unirme",
    yourName: "Tu nombre",
    namePlaceholder: "Ej: Cata",
    nameRequired: "Escribe tu nombre.",
    continueBtn: "Continuar",
    cancel: "Cancelar",
    deleteAria: (name) => `Borrar ${name}`,
    deleteTitle: "¿Borrar esta salida?",
    deleteBody: "Se borrarán la salida, sus datos y las fotos de las boletas. No se puede deshacer.",
    deleteConfirm: "Borrar esta salida",
    deleteError: "No pudimos borrar la salida. Intenta de nuevo.",
  },
  en: {
    today: "Today",
    dateLocale: "en-US",
    unnamedOuting: "Unnamed outing",
    people: (n) => `${n} ${n === 1 ? "person" : "people"}`,
    loadingOutings: "Loading your outings…",
    tryDemo: "Demo",
    demoError: "We could not prepare the demo. Please try again.",
    myOutings: "My outings",
    creating: "Creating…",
    newOuting: "New outing",
    haveCode: "I have a code",
    loadError: "We could not load your outings.",
    retry: "Retry",
    empty: "You do not have any outings yet.",
    noSessionHint: "If you had outings in this browser, their session is no longer available. Join again with each outing's code or link.",
    inProgress: "In progress",
    statusLive: "Live",
    statusDraft: "Preparing receipt",
    statusReview: "Reviewing receipt",
    demo: "Demo",
    assigned: (owned, total) => `${owned} of ${total} assigned`,
    equalSplit: "Split equally",
    totalPrefix: "Total",
    yourShare: "Your share",
    past: "Past outings",
    youPaid: "You paid",
    firstTime: "First time here?",
    howItWorks: "How it works",
    askTitle: "What is your name?",
    askSubtitle: "Your group will see this name.",
    sheetModeAria: "What do you want to do?",
    joinMode: "Join with a code",
    joinTitle: "Join the outing",
    joinSubtitle: "Enter the code you were given and your name.",
    codeLabel: "Outing code",
    codeRequired: "Enter the outing code.",
    joinBtn: "Join",
    yourName: "Your name",
    namePlaceholder: "e.g. Alex",
    nameRequired: "Enter your name.",
    continueBtn: "Continue",
    cancel: "Cancel",
    deleteAria: (name) => `Delete ${name}`,
    deleteTitle: "Delete this outing?",
    deleteBody: "The outing, its data, and all receipt photos will be deleted. This cannot be undone.",
    deleteConfirm: "Delete this outing",
    deleteError: "We could not delete the outing. Please try again.",
  },
};
