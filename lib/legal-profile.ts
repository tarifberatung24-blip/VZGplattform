export type LegalProfile = {
  businessName: string
  representative: string
  street: string
  postalCode: string
  city: string
  country: string
  email: string
  phone: string
  vatId: string
  occupation: string
  responsibleContentName: string
  responsibleContentPhone: string
}

function value(name: string, fallback: string) {
  return process.env[name]?.trim() || fallback
}

/** Public legal identity. Explicit LEGAL_* deployment values override the supplied defaults. */
export const legalProfile: LegalProfile = {
  businessName: value("LEGAL_BUSINESS_NAME", "Tarifberater24"),
  representative: value("LEGAL_REPRESENTATIVE", "Svetlozar Gitsov"),
  street: value("LEGAL_STREET", "[BITTE AUSFÜLLEN]"),
  postalCode: value("LEGAL_POSTAL_CODE", "66798"),
  city: value("LEGAL_CITY", "Wallerfangen"),
  country: value("LEGAL_COUNTRY", "Deutschland"),
  email: value("LEGAL_EMAIL", "tarifberatung24@gmail.com"),
  phone: value("LEGAL_PHONE", "+49 1525 5234853"),
  vatId: value("LEGAL_VAT_ID", "DE460450930"),
  occupation: value("LEGAL_OCCUPATION", "Energieberater / Tarifvermittler, verliehen in der Bundesrepublik Deutschland"),
  responsibleContentName: value("LEGAL_CONTENT_RESPONSIBLE", "Vilislav Gitsov"),
  responsibleContentPhone: value("LEGAL_CONTENT_RESPONSIBLE_PHONE", "+49 1556 1674033"),
}

export function legalAddress() {
  return [legalProfile.street, [legalProfile.postalCode, legalProfile.city].join(" "), legalProfile.country]
}
