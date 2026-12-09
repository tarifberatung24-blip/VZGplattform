type LegalProfile = {
  businessName: string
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
}

function value(name: string) {
  return process.env[name]?.trim() || ""
}

/**
 * Public business details are read only from explicitly configured Render
 * environment variables. There are deliberately no fallback identity, address,
 * representative or contact values: unverified details must never be published
 * as legal information or structured data.
 */
export const legalProfile: LegalProfile = {
  businessName: value("LEGAL_BUSINESS_NAME"),
  legalForm: value("LEGAL_FORM"),
  representative: value("LEGAL_REPRESENTATIVE"),
  street: value("LEGAL_STREET"),
  postalCode: value("LEGAL_POSTAL_CODE"),
  city: value("LEGAL_CITY"),
  country: value("LEGAL_COUNTRY"),
  email: value("LEGAL_EMAIL"),
  phone: value("LEGAL_PHONE"),
  vatId: value("LEGAL_VAT_ID"),
  registerCourt: value("LEGAL_REGISTER_COURT"),
  registerNumber: value("LEGAL_REGISTER_NUMBER"),
  supervisoryAuthority: value("LEGAL_SUPERVISORY_AUTHORITY"),
}

export const legalProfileMissing = [
  !legalProfile.businessName && "vollständiger Unternehmensname / Name des Einzelunternehmens",
  !legalProfile.legalForm && "Rechtsform",
  !legalProfile.representative && "vertretungsberechtigte Person",
  !legalProfile.street && "Straße und Hausnummer",
  !legalProfile.postalCode && "Postleitzahl",
  !legalProfile.city && "Ort",
  !legalProfile.country && "Land",
  !legalProfile.email && "Kontakt-E-Mail",
].filter(Boolean) as string[]

export function legalAddress() {
  return [
    legalProfile.businessName,
    legalProfile.representative,
    legalProfile.street,
    [legalProfile.postalCode, legalProfile.city].filter(Boolean).join(" "),
    legalProfile.country,
  ].filter(Boolean)
}
