const LINK = "font-medium text-primary underline underline-offset-2"

/**
 * The sentence next to the terms checkbox. Rule #1: a label is a label, not a paragraph.
 * The consent sentence is one short line with the terms linked; the other documents stay
 * reachable as a compact link row, so nothing is lost and no text is written twice.
 */
export function TermsLabel({ locale }: { locale: "bg" | "de" }) {
  const link = (path: string, text: string) => (
    <a href={`/${locale}/${path}`} target="_blank" rel="noopener noreferrer" className={LINK}>{text}</a>
  )
  if (locale === "de") {
    return (
      <>
        Ich akzeptiere die {link("agb", "AGB")}.
        <span className="mt-1 block text-xs">
          {link("datenschutz", "Datenschutz")} · {link("widerruf", "Widerruf")} · {link("affiliate-hinweis", "Partnerhinweis")}
        </span>
      </>
    )
  }
  return (
    <>
      Приемам {link("agb", "Общите условия")}.
      <span className="mt-1 block text-xs">
        {link("datenschutz", "Поверителност")} · {link("widerruf", "Отказ")} · {link("affiliate-hinweis", "Партньорски връзки")}
      </span>
    </>
  )
}
