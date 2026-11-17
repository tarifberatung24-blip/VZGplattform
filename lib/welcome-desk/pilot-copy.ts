import type { ChecklistStatus } from "./checklist"
import type { WorkerLanguage } from "./checklist"
import { ART9_CONSENT_VERSION } from "./pilot"

/**
 * Copy for the employer site page and the worker invite.
 * Bulgarian, German and Romanian are written independently.
 * The employer UI uses the app locales (bg, de). The worker page uses the
 * language stored on the checklist, which can also be Romanian.
 */

export const siteCopy = {
  bg: {
    title: "Моят обект",
    intro: "Тук виждаш хората от обекта и шестте стъпки по всеки случай.",
    back: "Към Welcome Desk",
    empty: "Още няма отворен случай за този обект.",
    name: "Име на човека",
    language: "Език",
    employer: "Обект",
    organization: "Организация",
    add: "Отвори случай",
    adding: "Запис…",
    invite: "Връзка за човека. Покажи я веднъж. Старата угасва, ако пуснеш нова.",
    newLink: "Нова връзка",
    private: "Случаят е личен: организацията още не е включена в тази база.",
    shared: "Случаят е към организацията.",
    art9Blocked: "Стъпката за здравната каса чака отделното съгласие на човека.",
    failed: "Не стана. Опитай отново.",
    forbidden: "Нямаш достъп до тази организация.",
  },
  de: {
    title: "Mein Standort",
    intro: "Hier siehst du die Leute am Standort und die sechs Schritte je Fall.",
    back: "Zum Welcome Desk",
    empty: "Für diesen Standort ist noch kein Fall geöffnet.",
    name: "Name",
    language: "Sprache",
    employer: "Standort",
    organization: "Organisation",
    add: "Fall öffnen",
    adding: "Speichert…",
    invite: "Link für die Person. Einmal zeigen. Ein neuer Link löscht den alten.",
    newLink: "Neuer Link",
    private: "Der Fall ist privat: die Organisation ist in dieser Datenbank noch nicht aktiv.",
    shared: "Der Fall hängt an der Organisation.",
    art9Blocked: "Der Schritt Krankenkasse wartet auf die gesonderte Einwilligung der Person.",
    failed: "Das hat nicht geklappt. Bitte noch einmal.",
    forbidden: "Kein Zugang zu dieser Organisation.",
  },
} as const

export const statusLabel: Record<WorkerLanguage, Record<ChecklistStatus, string>> = {
  bg: { todo: "Чака", in_progress: "В ход", done: "Готово", blocked: "Блокирано", not_applicable: "Не важи" },
  de: { todo: "Offen", in_progress: "Läuft", done: "Erledigt", blocked: "Blockiert", not_applicable: "Entfällt" },
  ro: { todo: "De făcut", in_progress: "În curs", done: "Gata", blocked: "Blocat", not_applicable: "Nu se aplică" },
}

export const workerCopy = {
  bg: {
    title: "Твоите стъпки",
    upload: "Качи документ",
    step: "За коя стъпка е документът",
    send: "Изпрати",
    sending: "Качва се…",
    saved: "Документът е приет.",
    art9: "Съгласявам се данните за здравната каса да се ползват само за членството. Това е отделно съгласие по чл. 9 от ОРЗД.",
    art9Needed: "За здравната каса първо отбележи отделното съгласие.",
    missing: "Връзката не е валидна или е изтекла.",
    closed: "Връзката не може да се отвори в момента.",
  },
  de: {
    title: "Deine Schritte",
    upload: "Dokument hochladen",
    step: "Für welchen Schritt ist das Dokument",
    send: "Senden",
    sending: "Lädt…",
    saved: "Das Dokument ist angekommen.",
    art9: "Ich willige ein, dass die Krankenkassendaten nur für die Mitgliedschaft verwendet werden. Das ist eine gesonderte Einwilligung nach Art. 9 DSGVO.",
    art9Needed: "Für die Krankenkasse zuerst die gesonderte Einwilligung ankreuzen.",
    missing: "Der Link ist ungültig oder abgelaufen.",
    closed: "Der Link lässt sich gerade nicht öffnen.",
  },
  ro: {
    title: "Pașii tăi",
    upload: "Încarcă un document",
    step: "Pentru ce pas este documentul",
    send: "Trimite",
    sending: "Se încarcă…",
    saved: "Documentul a fost primit.",
    art9: "Sunt de acord ca datele pentru casa de sănătate să fie folosite doar pentru înscriere. Este un consimțământ separat, art. 9 RGPD.",
    art9Needed: "Pentru casa de sănătate bifează mai întâi consimțământul separat.",
    missing: "Linkul nu este valid sau a expirat.",
    closed: "Linkul nu poate fi deschis acum.",
  },
} as const

export const art9Version = ART9_CONSENT_VERSION
