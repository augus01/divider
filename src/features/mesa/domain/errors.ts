import { failureMessage } from "@/shared/errors";
import { getLocale, type Locale } from "@/shared/locale";

type Failure = { message: string; code?: string };

/** La base responde con textos fijos que hacen de código: se traducen aquí y en ningún otro lugar. */
const CLOSE_ERRORS: Record<Locale, Record<string, string>> = {
  es: {
    "not host": "Solo el anfitrión puede cerrar la salida.",
    "bill not open": "La salida ya estaba cerrada.",
    "members mismatch": "Alguien entró recién a la salida. Revisa y vuelve a cerrar.",
    "unclaimed items": "Quedan gastos sin asignar. Asígnalos y vuelve a cerrar.",
    "receipt in review": "Hay una boleta sin terminar. Termínala o quítala antes de cerrar.",
    "claims changed": "Alguien cambió sus gastos. Revisa los montos y vuelve a cerrar.",
    "sum below total": "Los montos no alcanzan al total de la boleta.",
  },
  en: {
    "not host": "Only the host can close the outing.",
    "bill not open": "This outing was already closed.",
    "members mismatch": "Someone just joined the outing. Review and close again.",
    "unclaimed items": "There are still unassigned items. Assign them and close again.",
    "receipt in review": "There is an unfinished receipt. Finish or remove it before closing.",
    "claims changed": "Someone updated their items. Review the amounts and close again.",
    "sum below total": "Amounts do not add up to the receipt total.",
  },
};

export const closeErrorMessage = (error: Failure, locale: Locale = getLocale()) =>
  CLOSE_ERRORS[locale][error.message] ?? failureMessage(
    error,
    locale === "en" ? "We could not close the outing. Please try again." : "No pudimos cerrar la salida. Intenta de nuevo.",
    locale,
  );

const CLAIM_ERRORS: Record<Locale, Record<string, string>> = {
  es: {
    "not enough units": "No quedan suficientes unidades disponibles en este ítem.",
    "invalid shares": "La cantidad elegida no es válida para este ítem.",
    "not demo bill": "Esta acción solo está disponible en salidas demo.",
  },
  en: {
    "not enough units": "Not enough units remain on this item.",
    "invalid shares": "The selected quantity is not valid for this item.",
    "not demo bill": "This action is only available in demo outings.",
  },
};

export const claimErrorMessage = (error: Failure, locale: Locale = getLocale()) =>
  CLAIM_ERRORS[locale][error.message] ?? failureMessage(
    error,
    locale === "en" ? "We could not save the change. Please try again." : "No pudimos guardar el cambio. Intenta de nuevo.",
    locale,
  );

export const joinErrorMessage = (error: Failure, locale: Locale = getLocale()) => error.message.includes("not found")
  ? (locale === "en" ? "We could not find an outing with that code." : "No encontramos una salida con ese código.")
  : failureMessage(
      error,
      locale === "en" ? "We could not join the outing. Please try again." : "No pudimos entrar a la salida. Intenta de nuevo.",
      locale,
    );
