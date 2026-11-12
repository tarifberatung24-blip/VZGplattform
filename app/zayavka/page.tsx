import { ServiceRequestWizard } from "@/components/marketing/service-request-wizard"
import { isServiceRequestKind, type ServiceRequestKind } from "@/lib/service-request"
import { requestLocale } from "@/lib/i18n/server-locale"
import { publicPageMetadata } from "@/lib/seo/public-pages"

export async function generateMetadata() {
  return publicPageMetadata("/zayavka", await requestLocale())
}

function readKind(value: string | string[] | undefined): ServiceRequestKind | undefined {
  const candidate = Array.isArray(value) ? value[0] : value
  return isServiceRequestKind(candidate) ? candidate : undefined
}

export default async function ServiceRequestPage({
  searchParams,
}: {
  searchParams: Promise<{ service?: string | string[] }>
}) {
  const params = await searchParams
  return <ServiceRequestWizard initialKind={readKind(params.service)} />
}
