import { requestLocale } from "@/lib/i18n/server-locale"
import { publicPageMetadata } from "@/lib/seo/public-pages"

export { default } from "@/app/zayavka/page"

export async function generateMetadata() {
  return publicPageMetadata("/anfrage", await requestLocale())
}
