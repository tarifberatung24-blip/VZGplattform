"use client"

import { Mail, Phone, MapPin, MessageCircle, User } from "lucide-react"
import Link from "next/link"
import { useLanguage } from "@/lib/i18n/language-context"
import { legalAddress, legalProfile } from "@/lib/legal-profile"
import ContactForm from "./contact-form"
import { BrandText } from "@/components/brand/horizon-wordmark"
import { Button } from "@/components/ui/button"

export default function ContactPage() {
  const { locale } = useLanguage()
  const isBg = locale === "bg"
  const address = legalAddress()

  return (
    <main className="relative min-h-screen px-4 pt-28 pb-16 text-foreground md:pt-32">
      <div className="mx-auto flex max-w-3xl flex-col gap-8">
        <Link
          href={`/${locale}`}
          className="text-sm text-muted-foreground hover:text-foreground"
        >
          {isBg ? "Към началото" : "Zur Startseite"}
        </Link>

        <div className="flex flex-col gap-6">
          <h1 className="text-balance text-4xl font-semibold tracking-tight">
            {isBg ? "Контакт" : "Kontakt"}
          </h1>
          <p className="max-w-2xl text-lg leading-relaxed text-muted-foreground">
            <BrandText
              text={
                isBg
                  ? "Свържете се с HORIZON. Използвайте формата по-долу или директно телефон и email."
                  : "Treten Sie mit HORIZON in Kontakt. Nutzen Sie das Formular unten oder telefonisch bzw. per E-Mail."
              }
            />
          </p>
        </div>

        <div className="flex flex-col gap-8">
          <section className="paper flex flex-col gap-6 px-6 py-8">
            <h2 className="text-xl font-semibold">
              {isBg ? "Контактни данни" : "Kontaktdaten"}
            </h2>

            <div className="paper flex flex-col gap-4 p-5">
              {address.length > 0 && (
                <address className="not-italic leading-relaxed text-muted-foreground">
                  {address.map((line) => (
                    <span className="block" key={line}>
                      {line}
                    </span>
                  ))}
                </address>
              )}

              <div className="grid gap-3 text-sm">
                {legalProfile.contactPerson && (
                  <p className="flex items-center gap-2 text-foreground">
                    <User className="size-4" aria-hidden="true" />
                    {isBg ? "Лице за контакт: " : "Ansprechpartner: "}
                    {legalProfile.contactPerson}
                  </p>
                )}
                {legalProfile.email && (
                  <a
                    className="flex items-center gap-2 text-primary hover:underline"
                    href={`mailto:${legalProfile.email}`}
                  >
                    <Mail className="size-4" />
                    {legalProfile.email}
                  </a>
                )}
                {legalProfile.phone && (
                  <a
                    className="flex items-center gap-2 text-primary hover:underline"
                    href={`tel:${legalProfile.phone}`}
                  >
                    <Phone className="size-4" />
                    {legalProfile.phone}
                  </a>
                )}
              </div>

              {legalProfile.whatsappUrl && (
                <Button asChild className="min-h-11 w-full sm:w-fit">
                  <a href={legalProfile.whatsappUrl} target="_blank" rel="noopener noreferrer">
                    <MessageCircle className="mr-2 size-4" aria-hidden="true" />
                    {isBg ? "Пишете ни във WhatsApp" : "Per WhatsApp schreiben"}
                  </a>
                </Button>
              )}

              <p className="text-sm text-muted-foreground">
                <MapPin className="size-4 inline mr-2" />
                {isBg ? "България / Германия - Обслужване онлайн" : "Bulgarien / Deutschland - Online-Betreuung"}
              </p>
            </div>
          </section>

          <ContactForm locale={locale} />
        </div>
      </div>
    </main>
  )
}
