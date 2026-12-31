import type { Locale } from "./locale";

export const PAYOUT_DAYS = 7;
export const RECEIPT_PHOTO_DAYS = 7;
export const BILL_DAYS = 30;
export const DEMO_BILL_HOURS = 24;
export const GROUP_INACTIVE_DAYS = 90;

export const PAYOUT_FORM_NOTICE = `Solo las personas de esta salida verán estos datos. Se borran cuando todos te paguen, o ${PAYOUT_DAYS} días después de cerrar la salida.`;

export function payoutFormNotice(locale: Locale) {
  return locale === "en"
    ? `Only members of this outing will see these details. They are deleted once everyone pays you, or ${PAYOUT_DAYS} days after closing.`
    : PAYOUT_FORM_NOTICE;
}
