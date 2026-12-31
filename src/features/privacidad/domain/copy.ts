import type { Locale } from "@/shared/locale";

export type PrivacyCopy = {
  title: string;
  version: string;
  dateLabel: string;
  controllerHeading: string;
  controllerText: string;
  usageHeading: string;
  usageP1: string;
  usageP2: string;
  protectionHeading: string;
  protectionP1: string;
  protectionP2: string;
  retentionHeading: string;
  retentionPayout: (days: number) => string;
  retentionPhoto: (days: number) => string;
  retentionBill: (days: number) => string;
  retentionDemo: (hours: number) => string;
  retentionGroup: (days: number) => string;
  rightsHeading: string;
  rightsP1: string;
  rightsP2: string;
};

export const PRIVACY_COPY: Record<Locale, PrivacyCopy> = {
  es: {
    title: "Privacidad",
    version: "Versión 1.0",
    dateLabel: "29 de diciembre de 2026",
    controllerHeading: "Quién es responsable",
    controllerText: "Responsable: [NOMBRE DEL RESPONSABLE] · Contacto: [CORREO DE CONTACTO]",
    usageHeading: "Qué datos usamos y para qué",
    usageP1: "Usamos tu nombre en la salida, la foto de la boleta, los ítems y montos, y los datos de transferencia para repartir los gastos y facilitar el pago entre las personas de tu salida.",
    usageP2: "Las personas de tu salida pueden ver los nombres, los ítems, los montos, los datos para transferir y la foto de la boleta. Quien solo abre una salida cerrada con su código no puede ver la foto. La base legal es el consentimiento de cada persona y la ejecución de la división de la cuenta.",
    protectionHeading: "Cómo protegemos tus datos",
    protectionP1: "La seguridad a nivel de filas (RLS) limita el acceso a los datos a quienes pertenecen a la salida. Las fotos se guardan en un bucket privado y cifrado, y las conexiones usan HTTPS.",
    protectionP2: "Los datos se procesan en Estados Unidos con AWS Amplify y Amazon Bedrock. No hacemos perfilamiento ni vendemos tus datos.",
    retentionHeading: "Cuánto tiempo se guardan",
    retentionPayout: (days) => `Los datos de transferencia se borran cuando todos marcan que pagaron, o ${days} días después de cerrar la salida.`,
    retentionPhoto: (days) => `Las fotos de boletas se borran ${days} días después del cierre.`,
    retentionBill: (days) => `La salida completa se borra ${days} días después del cierre. El anfitrión puede borrarla antes.`,
    retentionDemo: (hours) => `Las salidas demo se borran a las ${hours} horas de haberse creado.`,
    retentionGroup: (days) => `Los grupos sin actividad se borran a los ${days} días.`,
    rightsHeading: "Tus derechos",
    rightsP1: "Puedes ejercer tus derechos de acceso, rectificación, supresión, oposición y portabilidad escribiendo al contacto indicado arriba. Te responderemos en 30 días corridos.",
    rightsP2: "Puedes retirar tu consentimiento en cualquier momento por el mismo medio. Si la salida ya cerró, puedes escoger «Borrar mis datos» en la salida.",
  },
  en: {
    title: "Privacy",
    version: "Version 1.0",
    dateLabel: "December 29, 2026",
    controllerHeading: "Data controller",
    controllerText: "Controller: [CONTROLLER NAME] · Contact: [CONTACT EMAIL]",
    usageHeading: "What data we use and why",
    usageP1: "We use your display name in the outing, receipt photos, items and amounts, and bank transfer details to split expenses and make settling up easier for your group.",
    usageP2: "Members of your outing can see names, items, amounts, transfer details, and the receipt photo. Anyone opening a closed outing with only its code cannot view the photo. The legal basis is each person's consent and performing the bill split.",
    protectionHeading: "How we protect your data",
    protectionP1: "Row-level security (RLS) limits access to members of each outing. Receipt photos are stored in a private encrypted bucket, and all connections use HTTPS.",
    protectionP2: "Data is processed in the United States with AWS Amplify and Amazon Bedrock. We do not profile users or sell your data.",
    retentionHeading: "How long data is kept",
    retentionPayout: (days) => `Bank transfer details are deleted as soon as everyone marks paid, or ${days} days after closing the outing.`,
    retentionPhoto: (days) => `Receipt photos are deleted ${days} days after closing.`,
    retentionBill: (days) => `The full outing is deleted ${days} days after closing. The host can delete it earlier.`,
    retentionDemo: (hours) => `Demo outings are deleted ${hours} hours after creation.`,
    retentionGroup: (days) => `Inactive groups are deleted after ${days} days.`,
    rightsHeading: "Your rights",
    rightsP1: "You can exercise your rights of access, correction, deletion, objection, and portability by writing to the contact listed above. We will respond within 30 calendar days.",
    rightsP2: "You can withdraw consent at any time through the same contact. Once an outing is closed, you can also select \"Delete my data\" inside the outing.",
  },
};
