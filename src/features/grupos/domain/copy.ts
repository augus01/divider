import type { Locale } from "@/shared/locale";

export type GruposCopy = {
  sectionTitle: string;
  newGroup: string;
  loadListError: string;
  retry: string;
  loadingList: string;
  emptyList: string;
  people: (n: number) => string;
  newGroupDesc: string;
  groupNameLabel: string;
  groupNamePlaceholder: string;
  memberNameLabel: string;
  memberNamePlaceholder: string;
  creatingGroup: string;
  createGroupBtn: string;
  createGroupError: string;
  loadGroupError: string;
  createOutingError: string;
  loadingGroup: string;
  myOutings: string;
  memberFallback: string;
  groupEyebrow: (code: string) => string;
  creatingOuting: string;
  newOutingBtn: string;
  runningBalance: string;
  noClosedBills: string;
  allSettled: string;
  betweenOthers: string;
  otherOwesLine: (from: string, amount: string, to: string) => string;
  membersTitle: (n: number) => string;
  youSuffix: string;
  groupOutingsTitle: (n: number) => string;
  groupOutingsAria: string;
  noGroupOutings: string;
  unnamedOuting: string;
  statusClosed: string;
  statusDraft: string;
  statusReview: string;
  statusOpen: string;
  joinOutingTitle: string;
  joinOutingBody: (name: string) => string;
  joinOutingBtn: string;
  joiningOuting: string;
  joinOutingError: string;
  inviteTitle: string;
  qrAria: (name: string) => string;
  inviteHint: string;
  inviteShareText: (name: string, code: string) => string;
  inactiveHint: (days: number) => string;
  recurringEyebrow: string;
  joinTitle: string;
  joinLede: string;
  groupCodeLabel: string;
  groupCodePlaceholder: string;
  yourNameLabel: string;
  yourNamePlaceholder: string;
  joining: string;
  joinBtn: string;
  groupNotFound: string;
  joinError: string;
};

export const GRUPOS_COPY: Record<Locale, GruposCopy> = {
  es: {
    sectionTitle: "Grupos",
    newGroup: "Nuevo grupo",
    loadListError: "No pudimos cargar tus grupos.",
    retry: "Reintentar",
    loadingList: "Cargando grupos…",
    emptyList: "Crea un grupo con quienes sales seguido para abrir salidas en un toque sin volver a escanear QR.",
    people: (n) => `${n} ${n === 1 ? "persona" : "personas"}`,
    newGroupDesc: "Guarda a quienes salen seguido para abrir salidas en un toque y ver el saldo acumulado.",
    groupNameLabel: "Nombre del grupo",
    groupNamePlaceholder: "Ej. Los del lab",
    memberNameLabel: "Tu nombre en el grupo",
    memberNamePlaceholder: "Ej. Augusto",
    creatingGroup: "Creando grupo…",
    createGroupBtn: "Crear grupo",
    createGroupError: "No pudimos crear el grupo. Intenta de nuevo.",
    loadGroupError: "No pudimos cargar el grupo. Intenta de nuevo.",
    createOutingError: "No pudimos crear la salida del grupo. Intenta de nuevo.",
    loadingGroup: "Cargando grupo…",
    myOutings: "Mis salidas",
    memberFallback: "Integrante",
    groupEyebrow: (code) => `Grupo · ${code}`,
    creatingOuting: "Creando salida…",
    newOutingBtn: "Nueva salida",
    runningBalance: "Saldo acumulado",
    noClosedBills: "Todavía no hay salidas cerradas en este grupo.",
    allSettled: "Están al día entre las salidas cerradas.",
    betweenOthers: "Entre otros integrantes",
    otherOwesLine: (from, amount, to) => `${from} le debe ${amount} a ${to} en total`,
    membersTitle: (n) => `Integrantes (${n})`,
    youSuffix: " (Tú)",
    groupOutingsTitle: (n) => `Salidas del grupo (${n})`,
    groupOutingsAria: "Salidas del grupo",
    noGroupOutings: "Crea la primera salida desde arriba y aparecerá en Mis salidas para todo el grupo.",
    unnamedOuting: "Salida sin nombre",
    statusClosed: "Cerrada",
    statusDraft: "Preparando boleta",
    statusReview: "Revisando boleta",
    statusOpen: "En vivo",
    joinOutingTitle: "¿Unirte a esta salida?",
    joinOutingBody: (name) => `Te sumarás a "${name}" como integrante para elegir tus gastos.`,
    joinOutingBtn: "Unirme",
    joiningOuting: "Uniéndome…",
    joinOutingError: "No pudimos sumarte a la salida. Intenta de nuevo.",
    inviteTitle: "Invitar al grupo",
    qrAria: (name) => `Código QR para entrar al grupo ${name}`,
    inviteHint: "Quien entre una vez verá las próximas salidas en Mis salidas sin escanear otro QR.",
    inviteShareText: (name, code) => `Súmate al grupo "${name}" en Divider. Código ${code}`,
    inactiveHint: (days) => `Si el grupo queda sin actividad, se borra automáticamente a los ${days} días.`,
    recurringEyebrow: "Grupo recurrente",
    joinTitle: "Entrar al grupo",
    joinLede: "Te sumas una sola vez con tu sesión de invitado y verás las salidas del grupo directo en Mis salidas.",
    groupCodeLabel: "Código del grupo",
    groupCodePlaceholder: "Ej. A1B2C3",
    yourNameLabel: "Tu nombre",
    yourNamePlaceholder: "Ej. Cata",
    joining: "Entrando…",
    joinBtn: "Entrar al grupo",
    groupNotFound: "No encontramos un grupo con ese código.",
    joinError: "No pudimos sumarte al grupo. Intenta de nuevo.",
  },
  en: {
    sectionTitle: "Groups",
    newGroup: "New group",
    loadListError: "We could not load your groups.",
    retry: "Retry",
    loadingList: "Loading groups…",
    emptyList: "Create a group with people you go out with often to start outings in one tap without scanning QR codes again.",
    people: (n) => `${n} ${n === 1 ? "person" : "people"}`,
    newGroupDesc: "Save your regular crew to open new outings in one tap and track running balances.",
    groupNameLabel: "Group name",
    groupNamePlaceholder: "e.g. Lab crew",
    memberNameLabel: "Your name in the group",
    memberNamePlaceholder: "e.g. Alex",
    creatingGroup: "Creating group…",
    createGroupBtn: "Create group",
    createGroupError: "We could not create the group. Please try again.",
    loadGroupError: "We could not load the group. Please try again.",
    createOutingError: "We could not create the group outing. Please try again.",
    loadingGroup: "Loading group…",
    myOutings: "My outings",
    memberFallback: "Member",
    groupEyebrow: (code) => `Group · ${code}`,
    creatingOuting: "Creating outing…",
    newOutingBtn: "New outing",
    runningBalance: "Running balance",
    noClosedBills: "There are no closed outings in this group yet.",
    allSettled: "Everyone is settled up across closed outings.",
    betweenOthers: "Between other members",
    otherOwesLine: (from, amount, to) => `${from} owes ${to} ${amount} in total`,
    membersTitle: (n) => `Members (${n})`,
    youSuffix: " (You)",
    groupOutingsTitle: (n) => `Group outings (${n})`,
    groupOutingsAria: "Group outings",
    noGroupOutings: "Create the first outing above and it will appear in My outings for everyone in the group.",
    unnamedOuting: "Unnamed outing",
    statusClosed: "Closed",
    statusDraft: "Preparing receipt",
    statusReview: "Reviewing receipt",
    statusOpen: "Live",
    joinOutingTitle: "Join this outing?",
    joinOutingBody: (name) => `You will join "${name}" as a member to pick your items.`,
    joinOutingBtn: "Join",
    joiningOuting: "Joining…",
    joinOutingError: "We could not add you to the outing. Please try again.",
    inviteTitle: "Invite to group",
    qrAria: (name) => `QR code to join group ${name}`,
    inviteHint: "Anyone who joins once will see future outings in My outings without scanning another QR.",
    inviteShareText: (name, code) => `Join the group "${name}" on Divider. Code ${code}`,
    inactiveHint: (days) => `If the group stays inactive, it is automatically deleted after ${days} days.`,
    recurringEyebrow: "Recurring group",
    joinTitle: "Join group",
    joinLede: "Join once with your guest session and all future group outings will show up directly in My outings.",
    groupCodeLabel: "Group code",
    groupCodePlaceholder: "e.g. A1B2C3",
    yourNameLabel: "Your name",
    yourNamePlaceholder: "e.g. Alex",
    joining: "Joining…",
    joinBtn: "Join group",
    groupNotFound: "We could not find a group with that code.",
    joinError: "We could not add you to the group. Please try again.",
  },
};
