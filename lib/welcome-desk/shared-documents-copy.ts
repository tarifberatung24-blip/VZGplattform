import type { WorkerLanguage } from "./checklist"
import type { SharedDocumentKind } from "./shared-documents"

type KindLabels = Record<SharedDocumentKind, string>

export const sharedDocumentsStaffCopy = {
  de: {
    title: "Dokumente an den Mitarbeiter",
    hint: "Vertrag, Anlage, Tarifvertrag oder Regel teilen. Der Mitarbeiter bestätigt den Empfang im eigenen Link.",
    fieldTitle: "Titel",
    fieldKind: "Art",
    fieldFile: "Datei (PDF, JPG, PNG, max. 10 MB)",
    requiresAck: "Empfangsbestätigung anfordern",
    share: "Teilen",
    sharing: "Wird geteilt…",
    empty: "Noch keine Dokumente geteilt.",
    loading: "Lädt…",
    failed: "Konnte nicht geladen werden.",
    notConfigured: "Die Dokumentenfreigabe ist noch nicht eingerichtet (Datenbank-Migration fehlt).",
    noOrganization: "Dieser Fall gehört zu keiner Organisation.",
    fileError: "Die Datei wurde abgelehnt. Erlaubt sind PDF, JPG und PNG bis 10 MB.",
    error: "Das hat nicht geklappt. Bitte erneut versuchen.",
    sharedAt: "Geteilt",
    status: { acknowledged: "Empfang bestätigt", pending: "Bestätigung offen", info: "Zur Info" },
    kinds: { contract: "Arbeitsvertrag", annex: "Anlage", tariff: "Tarifvertrag", policy: "Regelung", payslip: "Lohnabrechnung", certificate: "Bescheinigung", other: "Sonstiges" } satisfies KindLabels,
  },
  bg: {
    title: "Документи към служителя",
    hint: "Споделете договор, анекс, колективен договор или правило. Служителят потвърждава получаването в своя линк.",
    fieldTitle: "Заглавие",
    fieldKind: "Вид",
    fieldFile: "Файл (PDF, JPG, PNG, до 10 MB)",
    requiresAck: "Поискай потвърждение за получаване",
    share: "Сподели",
    sharing: "Споделя се…",
    empty: "Още няма споделени документи.",
    loading: "Зарежда се…",
    failed: "Не можа да се зареди.",
    notConfigured: "Споделянето на документи още не е включено (липсва миграция на базата).",
    noOrganization: "Този случай не принадлежи на организация.",
    fileError: "Файлът е отхвърлен. Разрешени са PDF, JPG и PNG до 10 MB.",
    error: "Не се получи. Опитайте отново.",
    sharedAt: "Споделен",
    status: { acknowledged: "Получаването е потвърдено", pending: "Чака потвърждение", info: "За информация" },
    kinds: { contract: "Трудов договор", annex: "Анекс", tariff: "Колективен договор", policy: "Правило", payslip: "Фиш за заплата", certificate: "Удостоверение", other: "Друго" } satisfies KindLabels,
  },
} as const

export type SharedDocumentsStaffCopy = (typeof sharedDocumentsStaffCopy)["de"] | (typeof sharedDocumentsStaffCopy)["bg"]

export const sharedDocumentsWorkerCopy: Record<WorkerLanguage, {
  title: string
  empty: string
  open: string
  download: string
  confirm: string
  confirmed: string
  pending: string
  error: string
  kinds: KindLabels
}> = {
  bg: {
    title: "От работодателя",
    empty: "Работодателят още не е споделил документи.",
    open: "Отвори",
    download: "Изтегли",
    confirm: "Потвърждавам получаването",
    confirmed: "Получаването е потвърдено",
    pending: "Моля, потвърдете получаването",
    error: "Не се получи. Опитайте отново.",
    kinds: { contract: "Трудов договор", annex: "Анекс", tariff: "Колективен договор", policy: "Правило", payslip: "Фиш за заплата", certificate: "Удостоверение", other: "Документ" },
  },
  ro: {
    title: "De la angajator",
    empty: "Angajatorul nu a trimis încă documente.",
    open: "Deschide",
    download: "Descarcă",
    confirm: "Confirm primirea",
    confirmed: "Primire confirmată",
    pending: "Vă rugăm să confirmați primirea",
    error: "Nu a funcționat. Încercați din nou.",
    kinds: { contract: "Contract de muncă", annex: "Anexă", tariff: "Contract colectiv", policy: "Regulă", payslip: "Fluturaș de salariu", certificate: "Adeverință", other: "Document" },
  },
  de: {
    title: "Vom Arbeitgeber",
    empty: "Der Arbeitgeber hat noch keine Dokumente geteilt.",
    open: "Öffnen",
    download: "Herunterladen",
    confirm: "Empfang bestätigen",
    confirmed: "Empfang bestätigt",
    pending: "Bitte Empfang bestätigen",
    error: "Das hat nicht geklappt. Bitte erneut versuchen.",
    kinds: { contract: "Arbeitsvertrag", annex: "Anlage", tariff: "Tarifvertrag", policy: "Regelung", payslip: "Lohnabrechnung", certificate: "Bescheinigung", other: "Dokument" },
  },
}
