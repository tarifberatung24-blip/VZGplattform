import type { ReadinessState, TaskFilter } from "./worker-readiness"

/** Staff copy for the readiness board and the task list (People view). */
export const readinessCopy = {
  de: {
    states: { risk: "Risiko", action: "Aktion nötig", ready: "Bereit" } satisfies Record<ReadinessState, string>,
    stateHint: {
      risk: "Blockiert oder überfällig",
      action: "Offene Schritte",
      ready: "Alle Schritte erledigt",
    } satisfies Record<ReadinessState, string>,
    all: "Alle",
    status: "Status",
    tabWorkers: "Mitarbeitende",
    tabTasks: "Aufgaben",
    filters: { all: "Alle", overdue: "Überfällig", mine: "Meine", unassigned: "Ohne Zuständige" } satisfies Record<TaskFilter, string>,
    columnWorker: "Person",
    columnStep: "Schritt",
    columnDue: "Fällig",
    columnOwner: "Zuständig",
    noDue: "Kein Datum",
    me: "Ich",
    assigned: "Zugewiesen",
    unassigned: "Offen",
    overdue: "Überfällig",
    blocked: "Blockiert",
    noTasks: "Keine offenen Aufgaben.",
    noWorkers: "Niemand in diesem Status.",
    readyNote: "„Bereit“ heißt: alle Schritte sind als erledigt markiert. Es ist keine rechtliche Prüfung.",
  },
  bg: {
    states: { risk: "Риск", action: "Нужно действие", ready: "Готов" } satisfies Record<ReadinessState, string>,
    stateHint: {
      risk: "Блокирано или просрочено",
      action: "Отворени стъпки",
      ready: "Всички стъпки са готови",
    } satisfies Record<ReadinessState, string>,
    all: "Всички",
    status: "Статус",
    tabWorkers: "Служители",
    tabTasks: "Задачи",
    filters: { all: "Всички", overdue: "Просрочени", mine: "Мои", unassigned: "Без отговорник" } satisfies Record<TaskFilter, string>,
    columnWorker: "Служител",
    columnStep: "Стъпка",
    columnDue: "Срок",
    columnOwner: "Отговорник",
    noDue: "Без срок",
    me: "Аз",
    assigned: "Възложено",
    unassigned: "Няма",
    overdue: "Просрочено",
    blocked: "Блокирано",
    noTasks: "Няма отворени задачи.",
    noWorkers: "Няма служители с този статус.",
    readyNote: "„Готов“ означава, че всички стъпки са отбелязани като готови. Това не е правна проверка.",
  },
} as const

export type ReadinessCopy = (typeof readinessCopy)["de"] | (typeof readinessCopy)["bg"]

export function readinessCopyFor(locale: string): ReadinessCopy {
  return locale === "bg" ? readinessCopy.bg : readinessCopy.de
}
