import type { Locale } from "@/lib/i18n/dictionaries"

/**
 * Copy for the public EU-Workforce Welcome Desk page.
 *
 * The page describes a B2B onboarding service for new employees from Bulgaria
 * and Romania (one location, up to 15 people, 30 days). The copy lives here, not
 * in the page component, because the repository's `i18n:hardcoded` scanner walks
 * `app/` and `components/` and only `lib/` is exempt — a bilingual page keeps its
 * strings beside the data it describes.
 *
 * Two rules shape the wording, and they are not decoration:
 * - **The boundaries are part of the offer.** "Erklären" is administrative
 *   information, not Rechtsdienstleistung (RDG §2) or Steuerberatung (StBerG §2).
 *   The page states what the service does not do, and where it refers instead.
 * - **No promised outcome.** No guaranteed approval, no guaranteed saving, no
 *   automated decision. The pilot measures numbers; it does not promise them.
 *
 * Bulgarian and German are written independently, not translated word for word.
 */

export type WelcomeDeskCopy = {
  back: string
  eyebrow: string
  title: string
  intro: string
  ctaPrimary: string
  ctaSecondary: string
  ctaSite: string
  audience: { title: string; intro: string; items: readonly { title: string; body: string }[] }
  included: { title: string; intro: string; items: readonly { title: string; body: string }[] }
  process: { title: string; intro: string; steps: readonly string[] }
  pilot: {
    title: string
    badge: string
    price: string
    unit: string
    intro: string
    bullets: readonly string[]
    note: string
  }
  data: { title: string; intro: string; items: readonly { title: string; body: string }[] }
  metrics: { title: string; intro: string; items: readonly { label: string; measure: string }[] }
  boundaries: { title: string; intro: string; items: readonly string[] }
  legal: { title: string; intro: string; items: readonly { title: string; body: string }[] }
  notice: string
}

export const WELCOME_DESK_PATH = "/welcome-desk"

export const welcomeDeskCopy: Record<Locale, WelcomeDeskCopy> = {
  bg: {
    back: "Към началото",
    eyebrow: "VZG CONSULT · B2B пилот",
    title: "EU-Workforce Welcome Desk",
    intro:
      "Онбординг на нови служители от България и Румъния — един обект, до 15 души, 30 дни. Списъци за проверка и обяснения на български, румънски и немски, проверка на документите, канал за въпроси с ескалация към твоя HR и преглед на статуса.",
    ctaPrimary: "Заяви пилотен разговор",
    ctaSecondary: "Виж услугите",
    ctaSite: "Моят обект",
    audience: {
      title: "За кого е подходящо",
      intro:
        "За обекти, които наемат хора от България и Румъния и не могат сами да минават през институциите вместо тях.",
      items: [
        { title: "Zeitarbeit и Personaldienstleister", body: "Много нови назначения, малко време за институции и документи." },
        { title: "Логистика и производство", body: "Пиков сезон, голяма текучост, езикова бариера." },
        { title: "Грижи и Pflege", body: "Документи, преводи, кратки срокове, интеграция." },
        { title: "Строителство", body: "Малък или никакъв HR, всичко минава през ръководителя на обекта." },
      ],
    },
    included: {
      title: "Какво включва пилотът",
      intro: "Пет неща, които поемаме, за да стигнат новите хора до първия си работен ден подготвени.",
      items: [
        {
          title: "Welcome Pack",
          body: "Списъци за проверка и обяснения на BG/RO/DE за всяко лице: Wohnsitzanmeldung, Steuer-ID, SV-Nummer, Krankenkasse, Bankkonto.",
        },
        { title: "Проверка на документите", body: "Проверяваме пълнотата на документите и подготвяме срещите." },
        { title: "Канал за въпроси", body: "Асистент на BG/RO/DE с ескалация към твоя HR в работно време." },
        { title: "Преглед на статуса", body: "Статус на онбординга за всяко лице и седмичен отчет." },
        { title: "Заключение", body: "Оценка с измерени стойности в края на пилота." },
      ],
    },
    process: {
      title: "Как минава всеки случай",
      intro: "Един и същ ред, за да остане решението твое.",
      steps: [
        "Разбираме какво пише в документа.",
        "Проверяваме го спрямо ситуацията на лицето.",
        "Обясняваме го разбираемо на BG/RO/DE, с източници.",
        "Ти преглеждаш резултата.",
        "Ти одобряваш всеки следващ ход.",
        "Ескалацията към HR идва с ясен статус.",
      ],
    },
    pilot: {
      title: "Безплатен пилотен проект",
      badge: "30 дни",
      price: "0 €",
      unit: "безплатно, за 30 дни и един обект",
      intro: "Един обект, до 15 нови служители от България и Румъния.",
      bullets: [
        "Един обект, до 15 нови служители",
        "30 дни, безплатно",
        "Списъци за проверка и обяснения на BG/RO/DE",
        "Проверка на документи и подготовка на срещи",
        "Канал за въпроси с ескалация към HR",
        "Седмичен отчет и заключителна оценка",
      ],
      note: "Пилотът е безплатен. Цената на последващ абонамент се определя отделно и се потвърждава при сключване; нищо не се дължи за пилотните 30 дни.",
    },
    data: {
      title: "Данни и сигурност",
      intro:
        "Пилотът включва събирането, обработването и съхраняването на данните на работниците на криптиран сървър в Supabase.",
      items: [
        {
          title: "Събиране",
          body: "Данните се въвеждат чрез защитена връзка или качване; събираме само каквото е нужно за онбординга.",
        },
        {
          title: "Обработка",
          body: "Обработваме данните, за да подготвим списъците, обясненията и проверката на документите; без автоматични решения.",
        },
        {
          title: "Криптирано съхранение",
          body: "Данните се съхраняват криптирано в Supabase; достъпът е ограничен по роли.",
        },
        {
          title: "Твоят контрол",
          body: "Ти одобряваш всеки следващ ход; достъпът и сроковете за съхранение се уреждат в AVV преди старта.",
        },
      ],
    },
    metrics: {
      title: "Какво измерваме",
      intro: "Пилотът не обещава числа; измерва ги.",
      items: [
        { label: "HR време за онбординг", measure: "сравнение с изходното ниво" },
        { label: "Дни до пълни документи", measure: "от датата на започване" },
        { label: "Дял напълно готови до ден 7", measure: "от статуса в таблото" },
        { label: "Удовлетвореност на служителите", measure: "оценка 1–5" },
        { label: "Дял на въпросите към HR", measure: "ескалирани запитвания" },
      ],
    },
    boundaries: {
      title: "Какво не правим",
      intro: "Тези граници са част от услугата, не дребен шрифт.",
      items: [
        "Няма правна консултация (RDG §2): не изготвяме писма, Lohn или Kündigung.",
        "Няма данъчна консултация (StBerG §2): без избор на Steuerklasse, Steuererklärung или заявления за Kindergeld.",
        "Не обещаваме одобрение от Krankenkasse; даваме ориентация и посочваме източници.",
        "Не вземаме решения за наемане, не уволняваме и не прекратяваме.",
        "Не подаваме документи до институции без предварително съгласие.",
        "За такива случаи насочваме към HR, Familienkasse, Lohnsteuerhilfeverein или Faire Mobilität, без възнаграждение (§9 StBerG).",
      ],
    },
    legal: {
      title: "Правна рамка",
      intro: "Спазваме правилата, които важат за този тип услуга.",
      items: [
        { title: "UWG §7", body: "Обаждане и LinkedIn само след проверка на изискванията; имейл само след изрично съгласие." },
        { title: "AÜG §11 Abs. 2", body: "Помагаме с Merkblatt и Nachweis на майчин език, когато е приложимо." },
        {
          title: "DSGVO Art. 28, 9, 88",
          body: "AVV с всеки клиент; данните се пазят криптирано в Supabase; данните за Krankenkasse искат изрично съгласие; BetrVG §87 при технически средства.",
        },
        { title: "AI Act Art. 50", body: "Означаваме ясно, че асистентът работи с изкуствен интелект." },
      ],
    },
    notice:
      "VZG CONSULT и Tarifberater24 предоставят административна помощ. HORIZON не е застраховател, не дава правен или данъчен съвет и не обещава цена, спестяване или одобрение. Няма автоматични решения; всяко действие минава през твоето одобрение.",
  },
  de: {
    back: "Zur Startseite",
    eyebrow: "VZG CONSULT · B2B-Pilot",
    title: "EU-Workforce Welcome Desk",
    intro:
      "Onboarding neuer Mitarbeitender aus Bulgarien und Rumänien – ein Standort, bis zu 15 Personen, 30 Tage. Checklisten und Erklärungen in BG/RO/DE, Unterlagen-Check, ein Fragen-Kanal mit Eskalation an Ihr HR und eine Statusübersicht.",
    ctaPrimary: "Pilotgespräch anfragen",
    ctaSecondary: "Leistungen ansehen",
    ctaSite: "Mein Standort",
    audience: {
      title: "Für wen",
      intro:
        "Für Standorte, die Mitarbeitende aus Bulgarien und Rumänien einstellen und die Behördenwege nicht selbst übernehmen können.",
      items: [
        { title: "Zeitarbeit und Personaldienstleister", body: "Viele Neuzugänge, wenig Zeit für Behörden und Unterlagen." },
        { title: "Logistik und Produktion", body: "Peak-Saison, hohe Fluktuation, Sprachbarriere." },
        { title: "Pflege", body: "Unterlagen, Übersetzungen, kurze Fristen, Integration." },
        { title: "Bau", body: "Wenig oder kein HR; alles läuft über die Bauleitung." },
      ],
    },
    included: {
      title: "Was der Pilot enthält",
      intro: "Fünf Leistungen, damit neue Mitarbeitende zum ersten Arbeitstag vorbereitet sind.",
      items: [
        {
          title: "Welcome Pack",
          body: "Checklisten und Erklärungen in BG/RO/DE je Person: Wohnsitzanmeldung, Steuer-ID, SV-Nummer, Krankenkasse, Bankkonto.",
        },
        { title: "Unterlagen-Check", body: "Vollständigkeitsprüfung der Dokumente und Terminvorbereitung." },
        { title: "Fragen-Kanal", body: "Assistent in BG/RO/DE mit Eskalation an Ihr HR zu Geschäftszeiten." },
        { title: "Statusübersicht", body: "Onboarding-Status je Person und ein Wochenreport." },
        { title: "Abschluss", body: "Auswertung mit Messwerten am Ende des Piloten." },
      ],
    },
    process: {
      title: "Wie jeder Fall abläuft",
      intro: "Derselbe Ablauf, damit die Entscheidung bei Ihnen bleibt.",
      steps: [
        "Wir verstehen, was im Dokument steht.",
        "Wir prüfen es gegen die Situation der Person.",
        "Wir erklären es verständlich in BG/RO/DE, mit Quellen.",
        "Sie prüfen das Ergebnis.",
        "Sie bestätigen jeden nächsten Schritt.",
        "Die Eskalation an HR kommt mit klarem Status.",
      ],
    },
    pilot: {
      title: "Kostenloser Pilot",
      badge: "30 Tage",
      price: "0 €",
      unit: "kostenlos, für 30 Tage und einen Standort",
      intro: "Ein Standort, bis zu 15 neue Mitarbeitende aus Bulgarien und Rumänien.",
      bullets: [
        "Ein Standort, bis zu 15 neue Mitarbeitende",
        "30 Tage, kostenlos",
        "Checklisten und Erklärungen in BG/RO/DE",
        "Unterlagen-Check und Terminvorbereitung",
        "Fragen-Kanal mit Eskalation an HR",
        "Wochenreport und Abschlussauswertung",
      ],
      note: "Der Pilot ist kostenlos. Der Preis eines späteren Abos wird separat genannt und bei Vertragsabschluss bestätigt; für die 30 Pilot-Tage fällt nichts an.",
    },
    data: {
      title: "Daten und Sicherheit",
      intro:
        "Der Pilot umfasst das Erheben, Verarbeiten und Speichern der Daten der Mitarbeitenden auf einem verschlüsselten Server in Supabase.",
      items: [
        {
          title: "Erheben",
          body: "Die Daten kommen über eine geschützte Verbindung oder einen Upload; wir erheben nur, was für das Onboarding nötig ist.",
        },
        {
          title: "Verarbeiten",
          body: "Wir verarbeiten die Daten, um Checklisten, Erklärungen und den Unterlagen-Check vorzubereiten; ohne automatisierte Entscheidungen.",
        },
        {
          title: "Verschlüsselte Speicherung",
          body: "Die Daten werden verschlüsselt in Supabase gespeichert; der Zugriff ist nach Rollen begrenzt.",
        },
        {
          title: "Ihre Kontrolle",
          body: "Sie bestätigen jeden nächsten Schritt; Zugriff und Speicherfristen werden vor dem Start in einem AVV geregelt.",
        },
      ],
    },
    metrics: {
      title: "Was wir messen",
      intro: "Der Pilot verspricht keine Zahlen; er misst sie.",
      items: [
        { label: "HR-Zeit pro Onboarding", measure: "Vergleich mit der Baseline" },
        { label: "Tage bis Unterlagen vollständig", measure: "ab Beginn" },
        { label: "Anteil vollständig bis Tag 7", measure: "aus dem Dashboard" },
        { label: "Zufriedenheit der Mitarbeitenden", measure: "Bewertung 1–5" },
        { label: "Eskalationsquote an HR", measure: "weitergeleitete Anfragen" },
      ],
    },
    boundaries: {
      title: "Was wir nicht tun",
      intro: "Diese Grenzen gehören zur Leistung, nicht ins Kleingedruckte.",
      items: [
        "Keine Rechtsberatung (RDG §2): kein Entwerfen von Schreiben, kein Lohn, keine Kündigung.",
        "Keine Steuerberatung (StBerG §2): keine Steuerklasse, keine Steuererklärung, keine Kindergeld-Anträge.",
        "Keine Zusage der Krankenkasse; wir geben Orientierung und nennen Quellen.",
        "Keine Personalentscheidungen: keine Einstellung, keine Ablehnung, keine Kündigung.",
        "Keine Übermittlung an Behörden ohne vorherige Zustimmung.",
        "Für solche Fälle verweisen wir an HR, Familienkasse, Lohnsteuerhilfeverein oder Faire Mobilität, ohne Vergütung (§9 StBerG).",
      ],
    },
    legal: {
      title: "Rechtlicher Rahmen",
      intro: "Wir halten die Regeln ein, die für diese Leistung gelten.",
      items: [
        { title: "UWG §7", body: "Telefon und LinkedIn nur nach Prüfung der Voraussetzungen; E-Mail nur mit ausdrücklicher Einwilligung." },
        { title: "AÜG §11 Abs. 2", body: "Wir unterstützen mit Merkblatt und Nachweis in der Muttersprache, soweit einschlägig." },
        {
          title: "DSGVO Art. 28, 9, 88",
          body: "AVV mit jedem Kunden; die Daten liegen verschlüsselt in Supabase; Krankenkassendaten nur mit ausdrücklicher Einwilligung; BetrVG §87 bei technischen Einrichtungen.",
        },
        { title: "AI Act Art. 50", body: "Wir kennzeichnen klar, dass der Assistent mit KI arbeitet." },
      ],
    },
    notice:
      "VZG CONSULT und Tarifberater24 leisten administrative Unterstützung. HORIZON ist kein Versicherer, gibt keine Rechts- oder Steuerberatung und verspricht weder Preis, Ersparnis noch Genehmigung. Es gibt keine automatisierten Entscheidungen; jeder Schritt läuft über Ihre Bestätigung.",
  },
}
