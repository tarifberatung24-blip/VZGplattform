export const VZG_REPRESENTATIVE = Object.freeze({
  key: "vzg-consult",
  firstName: "Vilislav",
  lastName: "Gitsov",
  name: "Vilislav Gitsov",
  organization: "VZG CONSULT",
  address: "Hospitalstraße 30, 66798 Wallerfangen",
  email: "vilstar@yahoo.com",
  phone: "015750171967",
})

export type RepresentativeSnapshot = {
  kind: "vzg-consult" | "other"
  firstName: string
  lastName: string
  name: string
  organization: string | null
  address: string
  email: string
  phone: string
}

export function createRepresentativeSnapshot(input: {
  kind: "vzg-consult" | "other"
  firstName?: string
  lastName?: string
  organization?: string
  address?: string
  email?: string
  phone?: string
}): RepresentativeSnapshot | null {
  if (input.kind === "vzg-consult") return { kind: "vzg-consult", firstName: VZG_REPRESENTATIVE.firstName, lastName: VZG_REPRESENTATIVE.lastName, name: VZG_REPRESENTATIVE.name, organization: VZG_REPRESENTATIVE.organization, address: VZG_REPRESENTATIVE.address, email: VZG_REPRESENTATIVE.email, phone: VZG_REPRESENTATIVE.phone }
  const firstName = input.firstName?.trim() ?? ""
  const lastName = input.lastName?.trim() ?? ""
  const address = input.address?.trim() ?? ""
  const email = input.email?.trim() ?? ""
  const phone = input.phone?.trim() ?? ""
  if (!firstName || !lastName || !address || !email || !phone) return null
  return {
    kind: "other",
    firstName,
    lastName,
    name: `${firstName} ${lastName}`,
    organization: input.organization?.trim() || null,
    address,
    email,
    phone,
  }
}
