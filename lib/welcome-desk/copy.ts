import type { Locale } from "@/lib/i18n/dictionaries"

/**
 * Public EU-Workforce Welcome Desk copy.
 *
 * The offer covers candidate-document intake and controlled onboarding for one
 * German worksite, up to 15 people, over 30 days. Bulgarian and German are
 * written independently.
 *
 * Keep the operational boundaries visible:
 * - Candidate documents are reviewed by HR; the platform does not rank or reject.
 * - External AI processing of candidate-document content is disabled by default.
 * - Organization membership and access roles must be verified before activation.
 * - No legal/tax advice, guaranteed approval, or unsupported vendor integration.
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
      "От кандидатските документи до първия работен ден — един проследим процес за служители от България и Румъния. HR подрежда и проверява документите, а служителите получават указания и канал за връзка на български, румънски и немски. Пилотът е за един обект, до 15 души и 30 дни.",
    ctaPrimary: "Заяви пилот",
    ctaSecondary: "Разгледай услугите",
    ctaSite: "Вход за екипа",
    audience: {
      title: "За кого е подходящо",
      intro:
        "За германски работодатели и Personaldienstleister, които наемат хора от България и Румъния и искат ясен контрол върху документите, задачите и статуса.",
      items: [
        {
          title: "Zeitarbeit и Personaldienstleister",
          body: "Кандидатски документи, чести назначения и повтаряем процес по обекти.",
        },
        {
          title: "Логистика и транспорт",
          body: "Смени, няколко работни площадки и нужда от навременни документи.",
        },
        {
          title: "Производство и занаяти",
          body: "Регулярни назначения, координация с HR и проследяване на липсващи документи.",
        },
        {
          title: "Почистване и хотелиерство",
          body: "Много нови служители, езикови бариери и специфични документи преди старт.",
        },
      ],
    },
    included: {
      title: "От кандидат до въвеждане",
      intro:
        "Кандидатските документи и onboarding стъпките остават в един работен процес с проверка от човек.",
      items: [
        {
          title: "Кандидатски документи",
          body: "CV, документ за самоличност, квалификации и трудови доказателства се подреждат по вид. HR може да качва, преглежда и потвърждава документите с бележка.",
        },
        {
          title: "Welcome Pack и checklist",
          body: "Персонални стъпки за адресна регистрация, Steuer-ID, SV-Nummer, Krankenkasse и банкова сметка.",
        },
        {
          title: "Проверка преди старт",
          body: "Виждаш статуса на документите и кой е потвърдил проверката. За приложимите сектори се показват и нужните хартиени доказателства.",
        },
        {
          title: "Покана към служителя",
          body: "Служителят получава индивидуална връзка, през която изпраща нужните документи и следи своите onboarding стъпки.",
        },
        {
          title: "Комуникация и статус",
          body: "Канал за въпроси на BG/RO/DE, ескалация към HR и общ преглед на напредъка по всеки случай.",
        },
      ],
    },
    process: {
      title: "Как минава процесът",
      intro: "HR запазва контрола върху проверките, решенията и следващите действия.",
      steps: [
        "HR добавя кандидата и прикачва наличните документи.",
        "Документите се подреждат по вид; извлечената информация остава за проверка.",
        "HR преглежда оригиналите, потвърждава проверката и при нужда записва бележка.",
        "При решение за назначаване кандидатът се свързва с onboarding case и checklist.",
        "Служителят получава индивидуална връзка и изпраща липсващите документи.",
        "HR следи статуса и потвърждава следващите стъпки.",
      ],
    },
    pilot: {
      title: "Пилот за един обект",
      badge: "30 дни",
      price: "0 €",
      unit: "за 30 дни · един обект",
      intro: "Провери процеса с до 15 души от България и Румъния.",
      bullets: [
        "Един обект, до 15 души",
        "30 дни без такса",
        "Кандидатски документи с преглед от HR",
        "Onboarding checklist и Welcome Pack на BG/RO/DE",
        "Индивидуални покани и канал за въпроси",
        "Статус на документите и следа от проверките",
      ],
      note:
        "Пилотът е безплатен. Възможен последващ абонамент се договаря отделно; за 30-те пилотни дни не се дължи такса.",
    },
    data: {
      title: "Данни, достъп и контрол",
      intro:
        "Преди старта потвърждаваме организацията, упълномощените роли, целите и сроковете за обработка. Пилотът започва след договорените правила и AVV.",
      items: [
        {
          title: "Само нужните данни",
          body: "Събираме само данните и документите, необходими за конкретната кандидатска или onboarding стъпка.",
        },
        {
          title: "Достъп по организация",
          body: "Преди активиране потвърждаваме организацията и членството на всеки потребител. Достъпът се определя по роля; записи не се присвояват по име или локация.",
        },
        {
          title: "Частно хранилище",
          body: "Кандидатските файлове се съхраняват в частно Supabase Storage хранилище. Оригиналният файл остава отделен от извлечения текст.",
        },
        {
          title: "AI и човешки преглед",
          body: "Външната AI обработка на съдържанието на кандидатски документи е изключена по подразбиране. HR проверява документите и взема решенията за подбор и следващите действия.",
        },
      ],
    },
    metrics: {
      title: "Какво проследяваме",
      intro:
        "Сравняваме началното състояние с реално записаните документи, стъпки и запитвания — без предварителни обещания за резултат.",
      items: [
        { label: "Време на HR за onboarding", measure: "сравнение с началната стойност" },
        { label: "Липсващи документи", measure: "по човек и вид" },
        { label: "Време до комплектоване", measure: "от поканата до потвърждението" },
        { label: "Завършени checklist стъпки", measure: "статус по случай" },
        { label: "Запитвания към HR", measure: "ескалирани съобщения" },
      ],
    },
    boundaries: {
      title: "Какво не правим",
      intro: "Тези граници са част от услугата и важат за всеки случай.",
      items: [
        "Не даваме правна консултация (RDG §2), не изготвяме правни писма, Lohn или Kündigung.",
        "Не даваме данъчна консултация (StBerG §2), не избираме Steuerklasse и не подаваме Steuererklärung или заявления за Kindergeld.",
        "Не обещаваме приемане от Krankenkasse; даваме административна ориентация и посочваме източници.",
        "Не класираме, отхвърляме или одобряваме кандидати автоматично. Решението за подбор остава при HR.",
        "Не назначаваме, не уволняваме и не вземаме трудови решения вместо работодателя.",
        "Не изпращаме документи до институции без предварително съгласие и потвърждение.",
        "За правни, данъчни или специализирани въпроси насочваме към HR или подходящ квалифициран консултант.",
      ],
    },
    legal: {
      title: "Правна рамка",
      intro: "Преди пилота уточняваме приложимите задължения и отговорностите на страните.",
      items: [
        {
          title: "UWG §7",
          body: "Контактът по телефон и LinkedIn се извършва само след проверка на приложимите изисквания; имейл — след изрично съгласие.",
        },
        {
          title: "AÜG §11 Abs. 2",
          body: "Съдействаме с приложимите Merkblatt и Nachweis на разбираем език. Законовите задължения остават на работодателя.",
        },
        {
          title: "DSGVO Art. 28, 9, 88",
          body: "AVV се урежда преди старта. Данни за здравната каса се обработват само при валидно правно основание и необходимото отделно съгласие; само отметка не замества правното основание.",
        },
        {
          title: "AI и човешки контрол",
          body: "Обозначаваме взаимодействието с AI. Системата не взема решения за подбор, назначаване или отхвърляне на кандидати.",
        },
      ],
    },
    notice:
      "VZG CONSULT и Tarifberater24 предоставят административна помощ. HORIZON не е застраховател и не дава правен или данъчен съвет. Не обещаваме цена, спестяване или одобрение. AI не взема решения за подбор; всяко съществено действие се потвърждава от отговорен човек.",
  },
  de: {
    back: "Zur Startseite",
    eyebrow: "VZG CONSULT · B2B-Pilot",
    title: "EU-Workforce Welcome Desk",
    intro:
      "Von den Kandidatenunterlagen bis zum ersten Arbeitstag: ein nachvollziehbarer Prozess für Mitarbeitende aus Bulgarien und Rumänien. HR ordnet und prüft die Unterlagen; Mitarbeitende erhalten Hinweise und einen Kontaktkanal auf Bulgarisch, Rumänisch und Deutsch. Der Pilot gilt für einen Standort, bis zu 15 Personen und 30 Tage.",
    ctaPrimary: "Pilot anfragen",
    ctaSecondary: "Leistungen ansehen",
    ctaSite: "Team-Login",
    audience: {
      title: "Für wen",
      intro:
        "Für Arbeitgeber und Personaldienstleister in Deutschland, die Menschen aus Bulgarien und Rumänien einstellen und Unterlagen, Aufgaben und Status klar steuern möchten.",
      items: [
        {
          title: "Zeitarbeit und Personaldienstleister",
          body: "Kandidatenunterlagen, häufige Einstellungen und ein wiederholbarer Ablauf an mehreren Standorten.",
        },
        {
          title: "Logistik und Transport",
          body: "Schichtbetrieb, mehrere Einsatzorte und rechtzeitig benötigte Unterlagen.",
        },
        {
          title: "Produktion und Handwerk",
          body: "Regelmäßige Einstellungen, HR-Abstimmung und Übersicht über fehlende Unterlagen.",
        },
        {
          title: "Gebäudereinigung und Gastgewerbe",
          body: "Viele Neueinstellungen, Sprachbarrieren und branchenspezifische Unterlagen vor dem Start.",
        },
      ],
    },
    included: {
      title: "Vom Kandidaten zum Onboarding",
      intro:
        "Kandidatenunterlagen und Onboarding-Schritte bleiben in einem nachvollziehbaren Ablauf mit menschlicher Prüfung.",
      items: [
        {
          title: "Kandidatenunterlagen",
          body: "Lebenslauf, Identitätsnachweis, Qualifikationen und Beschäftigungsnachweise werden nach Typ geordnet. HR kann Dokumente hochladen, ansehen und mit einer Prüfnotiz bestätigen.",
        },
        {
          title: "Welcome Pack und Checkliste",
          body: "Persönliche Schritte zu Wohnsitzanmeldung, Steuer-ID, SV-Nummer, Krankenkasse und Bankkonto.",
        },
        {
          title: "Prüfung vor Arbeitsbeginn",
          body: "Sie sehen den Dokumentenstatus und wer die Prüfung bestätigt hat. Für einschlägige Branchen werden auch die erforderlichen Papiernachweise angezeigt.",
        },
        {
          title: "Einladung für Mitarbeitende",
          body: "Mitarbeitende erhalten einen persönlichen Link, über den sie benötigte Unterlagen einreichen und ihre Onboarding-Schritte verfolgen.",
        },
        {
          title: "Kommunikation und Status",
          body: "Fragenkanal in BG/RO/DE, Eskalation an HR und eine gemeinsame Statusübersicht pro Vorgang.",
        },
      ],
    },
    process: {
      title: "So läuft der Prozess",
      intro: "HR behält die Kontrolle über Prüfungen, Entscheidungen und nächste Schritte.",
      steps: [
        "HR legt den Kandidaten an und fügt die vorhandenen Unterlagen hinzu.",
        "Die Dokumente werden nach Typ geordnet; extrahierte Informationen bleiben prüfpflichtig.",
        "HR prüft die Originale, bestätigt die Prüfung und hinterlegt bei Bedarf eine Notiz.",
        "Nach einer Einstellungsentscheidung wird der Kandidat mit einem Onboarding-Fall und einer Checkliste verknüpft.",
        "Mitarbeitende erhalten einen persönlichen Link und reichen fehlende Unterlagen ein.",
        "HR verfolgt den Status und bestätigt die nächsten Schritte.",
      ],
    },
    pilot: {
      title: "Pilot für einen Standort",
      badge: "30 Tage",
      price: "0 €",
      unit: "für 30 Tage · ein Standort",
      intro: "Testen Sie den Ablauf mit bis zu 15 Personen aus Bulgarien und Rumänien.",
      bullets: [
        "Ein Standort, bis zu 15 Personen",
        "30 Tage ohne Gebühr",
        "Kandidatenunterlagen mit HR-Prüfung",
        "Onboarding-Checkliste und Welcome Pack in BG/RO/DE",
        "Persönliche Einladungen und Fragenkanal",
        "Dokumentenstatus und nachvollziehbare Prüfungen",
      ],
      note:
        "Der Pilot ist kostenlos. Ein mögliches Folgeabo wird separat vereinbart; für die 30 Pilottage fällt keine Gebühr an.",
    },
    data: {
      title: "Daten, Zugriff und Kontrolle",
      intro:
        "Vor dem Start bestätigen wir Organisation, berechtigte Rollen, Verarbeitungszwecke und Speicherfristen. Der Pilot beginnt erst nach Vereinbarung der Regeln und des AVV.",
      items: [
        {
          title: "Nur erforderliche Daten",
          body: "Wir erheben nur Daten und Dokumente, die für den jeweiligen Kandidaten- oder Onboarding-Schritt nötig sind.",
        },
        {
          title: "Zugriff nach Organisation",
          body: "Vor der Aktivierung prüfen wir die Organisation und die Mitgliedschaft jedes Nutzers. Der Zugriff richtet sich nach der Rolle; Datensätze werden nicht anhand von Namen oder Standort zugeordnet.",
        },
        {
          title: "Privater Speicher",
          body: "Kandidatenunterlagen werden in einem privaten Supabase-Storage-Bucket gespeichert. Die Originaldatei bleibt vom extrahierten Text getrennt.",
        },
        {
          title: "KI und menschliche Prüfung",
          body: "Eine externe KI-Verarbeitung von Kandidatenunterlagen ist standardmäßig deaktiviert. HR prüft die Dokumente und trifft die Entscheidungen zu Auswahl und nächsten Schritten.",
        },
      ],
    },
    metrics: {
      title: "Was wir verfolgen",
      intro:
        "Wir vergleichen den Ausgangszustand mit tatsächlich erfassten Dokumenten, Schritten und Anfragen — ohne vorab ein Ergebnis zu versprechen.",
      items: [
        { label: "HR-Zeit pro Onboarding", measure: "Vergleich mit dem Ausgangswert" },
        { label: "Fehlende Unterlagen", measure: "je Person und Dokumenttyp" },
        { label: "Zeit bis zur Vollständigkeit", measure: "von der Einladung bis zur Bestätigung" },
        { label: "Abgeschlossene Checklistenpunkte", measure: "Status je Vorgang" },
        { label: "Anfragen an HR", measure: "eskalierte Nachrichten" },
      ],
    },
    boundaries: {
      title: "Was wir nicht tun",
      intro: "Diese Grenzen sind Teil der Leistung und gelten für jeden Vorgang.",
      items: [
        "Keine Rechtsberatung (RDG §2), keine rechtlichen Schreiben, keine Lohnabrechnung und keine Kündigungen.",
        "Keine Steuerberatung (StBerG §2), keine Steuerklassenwahl, keine Steuererklärung und keine Kindergeld-Anträge.",
        "Keine Zusage der Krankenkasse; wir geben administrative Orientierung und nennen Quellen.",
        "Keine automatische Bewertung, Rangfolge, Ablehnung oder Freigabe von Kandidaten. Die Auswahlentscheidung bleibt bei HR.",
        "Wir stellen niemanden ein, kündigen niemanden und treffen keine Personalentscheidung anstelle des Arbeitgebers.",
        "Keine Übermittlung an Behörden ohne vorherige Zustimmung und Bestätigung.",
        "Bei rechtlichen, steuerlichen oder spezialisierten Fragen verweisen wir an HR oder qualifizierte Fachberatung.",
      ],
    },
    legal: {
      title: "Rechtlicher Rahmen",
      intro: "Vor dem Pilot klären wir die einschlägigen Pflichten und Verantwortlichkeiten.",
      items: [
        {
          title: "UWG §7",
          body: "Telefon- und LinkedIn-Kontakt nur nach Prüfung der geltenden Voraussetzungen; E-Mail nur mit ausdrücklicher Einwilligung.",
        },
        {
          title: "AÜG §11 Abs. 2",
          body: "Wir unterstützen mit einschlägigen Merkblättern und Nachweisen in verständlicher Sprache. Die gesetzlichen Pflichten bleiben beim Arbeitgeber.",
        },
        {
          title: "DSGVO Art. 28, 9, 88",
          body: "Der AVV wird vor dem Start geregelt. Krankenkassendaten verarbeiten wir nur bei geeigneter Rechtsgrundlage und erforderlicher gesonderter Einwilligung; eine Checkbox ersetzt die Rechtsgrundlage nicht.",
        },
        {
          title: "KI und menschliche Kontrolle",
          body: "Wir kennzeichnen die Interaktion mit KI. Das System trifft keine Auswahl-, Einstellungs- oder Ablehnungsentscheidungen.",
        },
      ],
    },
    notice:
      "VZG CONSULT und Tarifberater24 leisten administrative Unterstützung. HORIZON ist kein Versicherer und bietet keine Rechts- oder Steuerberatung. Wir versprechen weder Preis, Ersparnis noch Genehmigung. KI trifft keine Auswahlentscheidungen; wesentliche Aktionen werden von einer verantwortlichen Person bestätigt.",
  },
}
