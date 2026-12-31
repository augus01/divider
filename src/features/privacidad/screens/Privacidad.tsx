import { LanguageToggle } from "@/components/LanguageToggle";
import { Brand } from "@/components/Logo";
import { setLocale } from "@/shared/locale";
import { BILL_DAYS, DEMO_BILL_HOURS, GROUP_INACTIVE_DAYS, PAYOUT_DAYS, RECEIPT_PHOTO_DAYS } from "@/shared/retention";
import { useLocale } from "@/shared/useLocale";
import { PRIVACY_COPY } from "../domain/copy";

export function Privacidad() {
  const locale = useLocale();
  const t = PRIVACY_COPY[locale];
  return (
    <main className="app privacy-page">
      <header className="topbar">
        <Brand />
        <LanguageToggle locale={locale} onChange={setLocale} />
      </header>
      <h1 className="h-screen">{t.title}</h1>
      <p className="eyebrow">{t.version} · <time dateTime="2026-12-29">{t.dateLabel}</time></p>
      <section>
        <h2>{t.controllerHeading}</h2>
        <p>{t.controllerText}</p>
      </section>
      <section>
        <h2>{t.usageHeading}</h2>
        <p>{t.usageP1}</p>
        <p>{t.usageP2}</p>
      </section>
      <section>
        <h2>{t.protectionHeading}</h2>
        <p>{t.protectionP1}</p>
        <p>{t.protectionP2}</p>
      </section>
      <section>
        <h2>{t.retentionHeading}</h2>
        <ul>
          <li>{t.retentionPayout(PAYOUT_DAYS)}</li>
          <li>{t.retentionPhoto(RECEIPT_PHOTO_DAYS)}</li>
          <li>{t.retentionBill(BILL_DAYS)}</li>
          <li>{t.retentionDemo(DEMO_BILL_HOURS)}</li>
          <li>{t.retentionGroup(GROUP_INACTIVE_DAYS)}</li>
        </ul>
      </section>
      <section>
        <h2>{t.rightsHeading}</h2>
        <p>{t.rightsP1}</p>
        <p>{t.rightsP2}</p>
      </section>
    </main>
  );
}
