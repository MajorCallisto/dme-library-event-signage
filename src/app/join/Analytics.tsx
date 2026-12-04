import Script from "next/script";
import type { GaSettings } from "@/lib/ga";

/**
 * Google Analytics 4 for the phone page, rendered only when GA_MEASUREMENT_ID is set (see src/lib/ga.ts).
 * It is never on the sign, where a display left running would swamp the figures.
 *
 * Privacy settings, applied before anything is measured:
 * - Consent Mode defaults: advertising storage, ad user data and ad personalization are always denied.
 *   Analytics storage is denied too, so no cookie is set, unless GA_STORE_COOKIES is on.
 * - Google signals and ad personalization are off, ad click identifiers are redacted, and anonymize_ip is
 *   set (GA4 does not store full addresses in any case; the flag is kept for older tags).
 * - page_location is the address without its query, so the join code in ?code= is never sent.
 * The security policy that lets these scripts load is set for /join only, in src/middleware.ts.
 */
export const Analytics = ({ id, storeCookies }: GaSettings) => {
  const init = [
    "window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}",
    `gtag("consent","default",{ad_storage:"denied",ad_user_data:"denied",ad_personalization:"denied",analytics_storage:"${storeCookies ? "granted" : "denied"}"});`,
    'gtag("set","ads_data_redaction",true);',
    'gtag("js",new Date());',
    `gtag("config",${JSON.stringify(id)},{anonymize_ip:true,allow_google_signals:false,allow_ad_personalization_signals:false,page_location:location.origin+location.pathname});`,
  ].join("");
  return (
    <>
      <Script id="ga-init" strategy="afterInteractive">
        {init}
      </Script>
      <Script src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`} strategy="afterInteractive" />
    </>
  );
};
