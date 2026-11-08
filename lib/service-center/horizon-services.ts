import type { ServiceEntry } from "./catalog"

/**
 * The Tarifberater24 service requests.
 *
 * Every entry here is a **request**, not a logged-in self-service workflow: the
 * person sends a short form at `/zayavka`, HORIZON opens a case, and the team
 * picks it up by hand. The `request` status and the summary say exactly that, so
 * the catalogue never implies an automated or already-built workflow.
 *
 * The five authority services (Wohnsitzanmeldung, Abmeldung/Ummeldung,
 * Gewerbeanmeldung, Führerschein-Umschreibung, Aufenthaltstitel) do not yet have
 * a self-service workflow, verified official requirements or the integrations
 * each authority needs. Their full definitions live in
 * `lib/service-center/future-services.ts` and are deliberately not offered as
 * available. Until those exist, the entry only describes the request and the
 * human handover — never a completed requirement check.
 */
export const horizonServiceCenterEntries: readonly ServiceEntry[] = [
  {
    id: "tarifberater24-wohnungsanmeldung", audience: ["personal"], category: "authorities", status: "request", href: "/zayavka?service=wohnungsanmeldung",
    name: { bg: "Wohnsitzanmeldung", de: "Wohnsitzanmeldung" },
    summary: { bg: "Безплатна заявка: изпращаш данните си и екипът поема Wohnsitzanmeldung ръчно.", de: "Kostenlose Anfrage: du sendest deine Angaben, das Team übernimmt die Wohnsitzanmeldung manuell." },
    includes: { bg: ["Кратка заявка с твоите данни", "Ръчна проверка от екипа", "Искане на липсващите документи", "Без автоматично подаване до Bürgeramt"], de: ["Kurze Anfrage mit deinen Angaben", "Manuelle Prüfung durch das Team", "Anforderung fehlender Unterlagen", "Keine automatische Übermittlung an das Bürgeramt"] },
    terms: { bg: "Wohnsitz Anmeldung адрес преместване", de: "Wohnsitz Anmeldung Umzug Adresse" },
  },
  {
    id: "tarifberater24-abmeldung-ummeldung", audience: ["personal"], category: "authorities", status: "request", href: "/zayavka?service=abmeldung_ummeldung",
    name: { bg: "Abmeldung / Ummeldung", de: "Abmeldung / Ummeldung" },
    summary: { bg: "Безплатна заявка: изпращаш данните си и екипът поема класификацията Abmeldung или Ummeldung ръчно.", de: "Kostenlose Anfrage: du sendest deine Angaben, das Team ordnet Abmeldung oder Ummeldung manuell ein." },
    includes: { bg: ["Кратка заявка с твоите данни", "Ръчна класификация Abmeldung или Ummeldung", "Проверка на срока от екипа", "Без автоматично подаване"], de: ["Kurze Anfrage mit deinen Angaben", "Manuelle Einordnung Abmeldung oder Ummeldung", "Fristenprüfung durch das Team", "Keine automatische Übermittlung"] },
    terms: { bg: "отписване пререгистрация адрес", de: "Abmeldung Ummeldung Umzug" },
  },
  {
    id: "tarifberater24-steuererklaerung", audience: ["personal"], category: "tax", status: "request", href: "/zayavka?service=steuererklaerung",
    name: { bg: "Steuererklärung", de: "Steuererklärung" },
    summary: { bg: "Безплатна заявка: изпращаш документите си и екипът поема подготовката ръчно, без автоматично подаване.", de: "Kostenlose Anfrage: du sendest deine Unterlagen, das Team übernimmt die Vorbereitung manuell, ohne automatische Übermittlung." },
    includes: { bg: ["Кратка заявка с твоите данни", "Ръчна проверка на документите", "Маркиране на липсващите данни", "Без автоматично подаване през ELSTER"], de: ["Kurze Anfrage mit deinen Angaben", "Manuelle Unterlagenprüfung", "Markierung fehlender Angaben", "Keine automatische ELSTER-Übermittlung"] },
    terms: { bg: "данъчна декларация Steuer Finanzamt", de: "Steuererklärung Finanzamt Steuer" },
  },
  {
    id: "tarifberater24-krankenkassenwechsel", audience: ["personal"], category: "insurance", status: "request", href: "/zayavka?service=krankenkassenwechsel",
    name: { bg: "Krankenkassenwechsel", de: "Krankenkassenwechsel" },
    summary: { bg: "Безплатна заявка: изпращаш ситуацията си и екипът подготвя сравнението ръчно.", de: "Kostenlose Anfrage: du sendest deine Situation, das Team bereitet den Vergleich manuell vor." },
    includes: { bg: ["Кратка заявка с твоята ситуация", "Ръчна подготовка на сравнението", "Проверка на липсващи данни", "Без гаранция за икономия или приемане"], de: ["Kurze Anfrage mit deiner Situation", "Manuelle Vergleichsvorbereitung", "Prüfung fehlender Daten", "Keine Garantie für Ersparnis oder Annahme"] },
    terms: { bg: "здравна каса Krankenkasse осигуровки", de: "Krankenkasse Versicherung wechseln" },
  },
  {
    id: "tarifberater24-gewerbeanmeldung", audience: ["personal", "business"], category: "authorities", status: "request", href: "/zayavka?service=gewerbeanmeldung",
    name: { bg: "Gewerbeanmeldung", de: "Gewerbeanmeldung" },
    summary: { bg: "Безплатна заявка: изпращаш дейността си и екипът поема Gewerbeanmeldung ръчно.", de: "Kostenlose Anfrage: du sendest deine Tätigkeit, das Team übernimmt die Gewerbeanmeldung manuell." },
    includes: { bg: ["Кратка заявка с твоите данни", "Ръчна проверка на дейността", "Искане на липсващите документи", "Без гаранция за разрешение"], de: ["Kurze Anfrage mit deinen Angaben", "Manuelle Prüfung der Tätigkeit", "Anforderung fehlender Unterlagen", "Keine Genehmigungsgarantie"] },
    terms: { bg: "фирма Gewerbe бизнес регистрация", de: "Gewerbe anmelden Unternehmen" },
  },
  {
    id: "tarifberater24-fuehrerschein", audience: ["personal"], category: "authorities", status: "request", href: "/zayavka?service=fuehrerschein_umschreibung",
    name: { bg: "Führerschein Umschreibung", de: "Führerschein-Umschreibung" },
    summary: { bg: "Безплатна заявка: изпращаш данните за книжката си и екипът поема прегледа ръчно.", de: "Kostenlose Anfrage: du sendest die Angaben zu deinem Führerschein, das Team prüft sie manuell." },
    includes: { bg: ["Кратка заявка с твоите данни", "Ръчен преглед на случая", "Искане на нужните документи", "Без гаранция за решение"], de: ["Kurze Anfrage mit deinen Angaben", "Manuelle Prüfung des Falls", "Anforderung der nötigen Unterlagen", "Keine Entscheidungsgarantie"] },
    terms: { bg: "шофьорска книжка Führerschein превод", de: "Führerschein Umschreibung Übersetzung" },
  },
  {
    id: "tarifberater24-aufenthaltstitel", audience: ["personal"], category: "authorities", status: "request", href: "/zayavka?service=aufenthaltstitel",
    name: { bg: "Aufenthaltstitel", de: "Aufenthaltstitel" },
    summary: { bg: "Безплатна заявка: изпращаш случая си и екипът поема подготовката ръчно и маркира критичните липси.", de: "Kostenlose Anfrage: du sendest deinen Fall, das Team übernimmt die Vorbereitung manuell und markiert kritische Lücken." },
    includes: { bg: ["Кратка заявка с твоите данни", "Ръчна подготовка от екипа", "Маркиране на критичните липси и срокове", "Без гаранция за издаване"], de: ["Kurze Anfrage mit deinen Angaben", "Manuelle Vorbereitung durch das Team", "Markierung kritischer Lücken und Fristen", "Keine Erteilungsgarantie"] },
    terms: { bg: "пребиваване Aufenthaltstitel Ausländerbehörde", de: "Aufenthaltstitel Ausländerbehörde Aufenthalt" },
  },
  {
    id: "tarifberater24-beglaubigungen", audience: ["personal", "business"], category: "documents", status: "request", href: "/zayavka?service=beglaubigungen_uebersetzungen",
    name: { bg: "Заверки и преводи", de: "Beglaubigungen & Übersetzungen" },
    summary: { bg: "Безплатна заявка: изпращаш нуждата си и екипът поема класификацията и handoff-а ръчно.", de: "Kostenlose Anfrage: du sendest deinen Bedarf, das Team übernimmt Einordnung und Handoff manuell." },
    includes: { bg: ["Кратка заявка с твоята нужда", "Ръчна класификация превод или заверка", "Проверка на езиците", "Без автоматична поръчка"], de: ["Kurze Anfrage mit deinem Bedarf", "Manuelle Einordnung Übersetzung oder Beglaubigung", "Sprachprüfung", "Keine automatische Bestellung"] },
    terms: { bg: "превод заверка легализация документ", de: "Übersetzung Beglaubigung Dokument" },
  },
]
