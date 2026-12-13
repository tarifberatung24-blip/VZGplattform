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
  site: string
  deadlinesTitle: string
  noDeadlines: string
  rulesTitle: string
  rulesEmpty: string
  ruleDue: string
  confirmed: string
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
    documentsMissing: "Отворени стъпки с документи: {n}",
    open: "Отвори",
    conditionsTitle: "Моите условия",
    site: "Работно място",
    deadlinesTitle: "Важни срокове",
    noDeadlines: "Няма записани срокове.",
    rulesTitle: "Правила на фирмата",
    rulesEmpty: "Работодателят още не е публикувал правила.",
    ruleDue: "Прочетете и потвърдете",
    confirmed: "Потвърдено",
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
    documentsMissing: "Pași deschiși cu documente: {n}",
    open: "Deschide",
    conditionsTitle: "Condițiile mele",
    site: "Loc de muncă",
    deadlinesTitle: "Termene importante",
    noDeadlines: "Nu există termene înregistrate.",
    rulesTitle: "Regulile firmei",
    rulesEmpty: "Angajatorul nu a publicat încă reguli.",
    ruleDue: "Citiți și confirmați",
    confirmed: "Confirmat",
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
    documentsMissing: "Offene Schritte mit Unterlagen: {n}",
    open: "Öffnen",
    conditionsTitle: "Meine Bedingungen",
    site: "Einsatzort",
    deadlinesTitle: "Wichtige Fristen",
    noDeadlines: "Keine Fristen erfasst.",
    rulesTitle: "Betriebsregeln",
    rulesEmpty: "Der Arbeitgeber hat noch keine Regeln veröffentlicht.",
    ruleDue: "Lesen und bestätigen",
    confirmed: "Bestätigt",
    deadlineKinds: { work_permit: "Arbeitserlaubnis", a1: "A1-Bescheinigung", contract_end: "Vertragsende", equal_pay: "Equal Pay", hud: "Höchstüberlassungsdauer" },
    notificationsEmpty: "Keine neuen Hinweise.",
    install: "Zum Startbildschirm hinzufügen",
    installIos: "iPhone: Teilen → „Zum Home-Bildschirm“.",
    companyDocsSoon: "Verträge und Firmendokumente erscheinen hier.",
  },
}
