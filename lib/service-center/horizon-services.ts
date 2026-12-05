import type { Locale } from "@/lib/i18n/dictionaries"

/**
 * The eight free Tarifberater24 requests.
 *
 * They stay reachable at the old `/zayavka?service=…` addresses. The public
 * catalogue does not retell each one: every request shares `requestSentence`,
 * and only the name differs. The five doors attach the names that belong to them.
 */

export type RequestLink = {
  id: string
  href: string
  name: Record<Locale, string>
}

export const requestSentence: Record<Locale, string> = {
  bg: "Безплатна заявка. Екипът я поема ръчно и не я подава автоматично.",
  de: "Kostenlose Anfrage. Das Team übernimmt sie manuell und übermittelt sie nicht automatisch.",
}

function request(id: string, name: Record<Locale, string>): RequestLink {
  return { id, href: `/zayavka?service=${id}`, name }
}

export const institutionRequests: readonly RequestLink[] = [
  request("wohnungsanmeldung", { bg: "Wohnsitzanmeldung", de: "Wohnsitzanmeldung" }),
  request("abmeldung_ummeldung", { bg: "Abmeldung / Ummeldung", de: "Abmeldung / Ummeldung" }),
  request("fuehrerschein_umschreibung", { bg: "Führerschein-Umschreibung", de: "Führerschein-Umschreibung" }),
  request("aufenthaltstitel", { bg: "Aufenthaltstitel", de: "Aufenthaltstitel" }),
  request("beglaubigungen_uebersetzungen", { bg: "Заверки и преводи", de: "Beglaubigungen und Übersetzungen" }),
]

export const taxRequests: readonly RequestLink[] = [
  request("steuererklaerung", { bg: "Steuererklärung", de: "Steuererklärung" }),
]

export const contractRequests: readonly RequestLink[] = [
  request("krankenkassenwechsel", { bg: "Krankenkassenwechsel", de: "Krankenkassenwechsel" }),
]

/** Partner comparisons. Same addresses as before. They are not part of the eight free requests. */
export const partnerRequests: readonly RequestLink[] = [
  request("energy", { bg: "Ток и газ", de: "Strom und Gas" }),
  request("kfz", { bg: "Kfz застраховка", de: "Kfz-Versicherung" }),
]

export const companyRequests: readonly RequestLink[] = [
  request("gewerbeanmeldung", { bg: "Gewerbeanmeldung", de: "Gewerbeanmeldung" }),
]

export const allRequestLinks: readonly RequestLink[] = [
  ...institutionRequests,
  ...taxRequests,
  ...contractRequests,
  ...companyRequests,
]
