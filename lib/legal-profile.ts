export type LegalProfile = {
  businessName: string
  /** Optional; kept for legacy consumers (old root /impressum and LegalPage). */
  legalForm: string
  representative: string
  street: string
  postalCode: string
  city: string
  country: string
  email: string
  phone: string
  vatId: string
  registerCourt: string
  registerNumber: string
  supervisoryAuthority: string
  occupation: string
  responsibleContentName: string
  responsibleContentPhone: string
  /** Named contact person shown on Kontakt and Impressum. */
  contactPerson: string
  /** Plain link to the WhatsApp contact; no site data is passed to WhatsApp. */
  whatsappUrl: string
}

function value(name: string, fallback: string) {
  return process.env[name]?.trim() || fallback
}

/** Public legal identity. Explicit LEGAL_* deployment values override the supplied defaults. */
export const legalProfile: LegalProfile = {
  businessName: value("LEGAL_BUSINESS_NAME", "Tarifberater24"),
  legalForm: value("LEGAL_FORM", ""),
  representative: value("LEGAL_REPRESENTATIVE", "Svetlozar Gitsov"),
  street: value("LEGAL_STREET", "[STRASSE UND HAUSNUMMER BITTE AUSFÜLLEN]"),
  postalCode: value("LEGAL_POSTAL_CODE", "66798"),
  city: value("LEGAL_CITY", "Wallerfangen"),
  country: value("LEGAL_COUNTRY", "Deutschland"),
  email: value("LEGAL_EMAIL", "info@horizon-platform.de"),
  phone: value("LEGAL_PHONE", "+49 1525 5234853"),
  vatId: value("LEGAL_VAT_ID", "DE460450930"),
  registerCourt: value("LEGAL_REGISTER_COURT", ""),
  registerNumber: value("LEGAL_REGISTER_NUMBER", ""),
  supervisoryAuthority: value("LEGAL_SUPERVISORY_AUTHORITY", ""),
  occupation: value("LEGAL_OCCUPATION", "Energieberater / Tarifvermittler, verliehen in der Bundesrepublik Deutschland"),
  responsibleContentName: value("LEGAL_CONTENT_RESPONSIBLE", "Vilislav Gitsov"),
  responsibleContentPhone: value("LEGAL_CONTENT_RESPONSIBLE_PHONE", "+49 1556 1674033"),
  contactPerson: value("LEGAL_CONTACT_PERSON", "Vilislav Gitsov"),
  whatsappUrl: value("LEGAL_WHATSAPP_URL", "https://wa.me/message/JXXTA3JHKDX3L1"),
}

/** True while the street is still the placeholder and no LEGAL_STREET is configured. */
export const legalStreetMissing = legalProfile.street.includes("BITTE AUSFÜLLEN")

/** Legacy export used by components/marketing/legal-page.tsx to show a "not yet complete" note. */
export const legalProfileMissing = [
  !legalProfile.businessName && "Unternehmensname",
  !legalProfile.representative && "vertretungsberechtigte Person",
  legalStreetMissing && "Straße und Hausnummer",
  !legalProfile.email && "Kontakt-E-Mail",
].filter(Boolean) as string[]

/** Postal address only (no names), for the legal pages. */
export function legalAddress() {
  return [legalProfile.street, [legalProfile.postalCode, legalProfile.city].join(" "), legalProfile.country]
}
