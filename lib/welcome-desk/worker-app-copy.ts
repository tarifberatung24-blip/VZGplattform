import type { TrainingLanguage } from "./training"

/** Worker app copy in the worker's own language. Headings are short; one action per card. */
export const workerAppCopy: Record<TrainingLanguage, {
  tabs: { home: string; documents: string; trainings: string; chat: string; conditions: string; notifications: string }
  hello: string
  allDone: string
  allDoneHint: string
  tasksTitle: string
  trainingDue: string
  trainingNoDue: string
  overdue: string
  deadlineTitle: string
  messageNew: string
  documentsMissing: string
  open: string
  conditionsTitle: string
  employer: string
  site: string
  deadlinesTitle: string
  noDeadlines: string
  rulesSoon: string
  deadlineKinds: Record<string, string>
  notificationsEmpty: string
  install: string
  installIos: string
  companyDocsSoon: string
}> = {
  bg: {
    tabs: { home: "Начало", documents: "Документи", trainings: "Обучения", chat: "Чат", conditions: "Условия", notifications: "Известия" },
    hello: "Здравейте",
    allDone: "Всичко е наред",
    allDoneHint: "Нямате открити задачи.",
    tasksTitle: "Задачи",
    trainingDue: "Обучение до {date}",
    trainingNoDue: "Ново обучение",
    overdue: "Просрочено",
    deadlineTitle: "Срок: {date}",
    messageNew: "Ново съобщение от работодателя",
    documentsMissing: "Липсват документи: {n}",
    open: "Отвори",
    conditionsTitle: "Моите условия",
    employer: "Работодател",
    site: "Работно място",
    deadlinesTitle: "Важни срокове",
    noDeadlines: "Няма записани срокове.",
    rulesSoon: "Фирмените правила и работното време ще се появят тук, щом работодателят ги публикува.",
    deadlineKinds: { work_permit: "Разрешение за работа", a1: "Удостоверение A1", contract_end: "Край на договора", equal_pay: "Equal Pay (равно заплащане)", hud: "Максимален срок на отстъпване" },
    notificationsEmpty: "Няма нови известия.",
    install: "Добави на началния екран",
    installIos: "iPhone: Сподели → „Добави към началния екран“.",
    companyDocsSoon: "Договорите и фирмените документи ще се появят тук.",
  },
  ro: {
    tabs: { home: "Acasă", documents: "Documente", trainings: "Instruiri", chat: "Chat", conditions: "Condiții", notifications: "Notificări" },
    hello: "Bună ziua",
    allDone: "Totul este în regulă",
    allDoneHint: "Nu aveți sarcini deschise.",
    tasksTitle: "Sarcini",
    trainingDue: "Instruire până la {date}",
    trainingNoDue: "Instruire nouă",
    overdue: "Întârziat",
    deadlineTitle: "Termen: {date}",
    messageNew: "Mesaj nou de la angajator",
    documentsMissing: "Documente lipsă: {n}",
    open: "Deschide",
    conditionsTitle: "Condițiile mele",
    employer: "Angajator",
    site: "Loc de muncă",
    deadlinesTitle: "Termene importante",
    noDeadlines: "Nu există termene înregistrate.",
    rulesSoon: "Regulile firmei și programul de lucru vor apărea aici după ce angajatorul le publică.",
    deadlineKinds: { work_permit: "Permis de muncă", a1: "Certificat A1", contract_end: "Sfârșitul contractului", equal_pay: "Equal Pay (salarizare egală)", hud: "Durata maximă de detașare" },
    notificationsEmpty: "Nu există notificări noi.",
    install: "Adaugă pe ecranul principal",
    installIos: "iPhone: Partajare → „Adaugă pe ecranul principal”.",
    companyDocsSoon: "Contractele și documentele firmei vor apărea aici.",
  },
  de: {
    tabs: { home: "Start", documents: "Dokumente", trainings: "Unterweisungen", chat: "Chat", conditions: "Bedingungen", notifications: "Hinweise" },
    hello: "Hallo",
    allDone: "Alles erledigt",
    allDoneHint: "Keine offenen Aufgaben.",
    tasksTitle: "Aufgaben",
    trainingDue: "Unterweisung bis {date}",
    trainingNoDue: "Neue Unterweisung",
    overdue: "Überfällig",
    deadlineTitle: "Frist: {date}",
    messageNew: "Neue Nachricht vom Arbeitgeber",
    documentsMissing: "Fehlende Unterlagen: {n}",
    open: "Öffnen",
    conditionsTitle: "Meine Bedingungen",
    employer: "Arbeitgeber",
    site: "Einsatzort",
    deadlinesTitle: "Wichtige Fristen",
    noDeadlines: "Keine Fristen erfasst.",
    rulesSoon: "Betriebsregeln und Arbeitszeiten erscheinen hier, sobald der Arbeitgeber sie veröffentlicht.",
    deadlineKinds: { work_permit: "Arbeitserlaubnis", a1: "A1-Bescheinigung", contract_end: "Vertragsende", equal_pay: "Equal Pay", hud: "Höchstüberlassungsdauer" },
    notificationsEmpty: "Keine neuen Hinweise.",
    install: "Zum Startbildschirm hinzufügen",
    installIos: "iPhone: Teilen → „Zum Home-Bildschirm“.",
    companyDocsSoon: "Verträge und Firmendokumente erscheinen hier.",
  },
}
