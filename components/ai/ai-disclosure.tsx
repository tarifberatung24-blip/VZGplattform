type Props = {
  locale: string
  className?: string
}

const copy = {
  bg: {
    label: "Автоматично генериран отговор",
    note: "Провери информацията преди да действаш. Отговорът може да е непълен или неточен.",
  },
  de: {
    label: "Automatisch erzeugte Antwort",
    note: "Prüfe die Angaben, bevor du handelst. Die Antwort kann unvollständig oder ungenau sein.",
  },
} as const

export function AiDisclosure({ locale, className }: Props) {
  const t = locale === "de" ? copy.de : copy.bg
  return (
    <div
      className={`rounded-md border border-border/70 bg-muted/30 px-3 py-2 text-xs text-muted-foreground ${className ?? ""}`.trim()}
      role="note"
    >
      <p className="font-medium text-foreground/80">{t.label}</p>
      <p className="mt-0.5 leading-5">{t.note}</p>
    </div>
  )
}
