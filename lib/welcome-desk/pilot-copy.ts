import type { ChecklistStatus } from "./checklist"
import type { WorkerLanguage } from "./checklist"
import { ART9_CONSENT_VERSION } from "./pilot"

/**
 * Copy for the Horizon Manager workspace (employer) and the worker invite.
 * Bulgarian, German and Romanian are written independently.
 * The manager UI uses the app locales (bg, de). The worker page uses the
 * language stored on the checklist, which can also be Romanian.
 */

export const siteCopy = {
  bg: {
    appName: "Horizon Manager",
    navTeam: "Екип",
    title: "Екип",
    addEmployee: "Добави служител",
    dialogTitle: "Нов служител",
    name: "Име",
    site: "Обект",
    language: "Език",
    organization: "Организация",
    create: "Добави",
    creating: "Добавя се…",
    empty: "Все още няма служители.",
    copyLink: "Копирай връзката",
    copied: "Копирано ✓",
    newLink: "Нова връзка",
    art9Blocked: "Стъпката за здравната каса чака отделното съгласие на човека.",
    failed: "Не стана. Опитай отново.",
    forbidden: "Нямаш достъп до тази организация.",
  },
  de: {
    appName: "Horizon Manager",
    navTeam: "Team",
    title: "Team",
    addEmployee: "Mitarbeiter hinzufügen",
    dialogTitle: "Neue Mitarbeitende",
    name: "Name",
    site: "Standort",
    language: "Sprache",
    organization: "Organisation",
    create: "Hinzufügen",
    creating: "Wird hinzugefügt…",
    empty: "Noch keine Mitarbeitenden.",
    copyLink: "Link kopieren",
    copied: "Kopiert ✓",
    newLink: "Neuer Link",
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
    chooseFile: "Избери файл",
    send: "Изпрати",
    sending: "Качва се…",
    saved: "Документът е приет.",
    referralNote: "Тук само те насочваме към Familienkasse.",
    art9: "Съгласявам се данните за здравната каса да се ползват само за членството. Това е отделно съгласие по чл. 9 от ОРЗД.",
    art9Needed: "За здравната каса първо отбележи отделното съгласие.",
    missing: "Връзката не е валидна или е изтекла.",
    closed: "Връзката не може да се отвори в момента.",
  },
  de: {
    title: "Deine Schritte",
    upload: "Dokument hochladen",
    chooseFile: "Datei wählen",
    send: "Senden",
    sending: "Lädt…",
    saved: "Das Dokument ist angekommen.",
    referralNote: "Hier verweisen wir nur an die Familienkasse.",
    art9: "Ich willige ein, dass die Krankenkassendaten nur für die Mitgliedschaft verwendet werden. Das ist eine gesonderte Einwilligung nach Art. 9 DSGVO.",
    art9Needed: "Für die Krankenkasse zuerst die gesonderte Einwilligung ankreuzen.",
    missing: "Der Link ist ungültig oder abgelaufen.",
    closed: "Der Link lässt sich gerade nicht öffnen.",
  },
  ro: {
    title: "Pașii tăi",
    upload: "Încarcă un document",
    chooseFile: "Alege fișierul",
    send: "Trimite",
    sending: "Se încarcă…",
    saved: "Documentul a fost primit.",
    referralNote: "Aici doar te îndrumăm către Familienkasse.",
    art9: "Sunt de acord ca datele pentru casa de sănătate să fie folosite doar pentru înscriere. Este un consimțământ separat, art. 9 RGPD.",
    art9Needed: "Pentru casa de sănătate bifează mai întâi consimțământul separat.",
    missing: "Linkul nu este valid sau a expirat.",
    closed: "Linkul nu poate fi deschis acum.",
  },
} as const

export const art9Version = ART9_CONSENT_VERSION
