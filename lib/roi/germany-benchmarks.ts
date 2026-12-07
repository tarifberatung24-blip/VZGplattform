export type BenchmarkSource = {
  label: string
  url: string
  date: string
}

export type MoneyBenchmark = {
  id: string
  title: { bg: string; de: string }
  /** Conservative range; not a promise. */
  minEur: number
  maxEur: number
  unit: { bg: string; de: string }
  source: BenchmarkSource
  note: { bg: string; de: string }
}

export type DeadlineBenchmark = {
  id: string
  title: { bg: string; de: string }
  rule: { bg: string; de: string }
  source: BenchmarkSource
  appliesTo: string[]
}

export const DELAY_COST_BENCHMARK: MoneyBenchmark = {
  id: "destatis-delay-cost-2025",
  title: {
    bg: "Ориентир за разход от забавяне на строеж",
    de: "Richtwert für Bauverzögerungskosten",
  },
  minEur: 200,
  maxEur: 350,
  unit: { bg: "€ на ден", de: "€ pro Tag" },
  source: {
    label: "Destatis",
    url: "https://www.destatis.de/",
    date: "2025-04",
  },
  note: {
    bg: "Консервативен ориентир за планиране. Реалната стойност зависи от договора и обекта.",
    de: "Konservativer Planungswert. Der tatsächliche Betrag hängt von Vertrag und Projekt ab.",
  },
}

export const ENERGY_SPREAD_BENCHMARK: MoneyBenchmark = {
  id: "bnetza-energy-spread-2025",
  title: {
    bg: "Ориентир за разлика в цената на енергията",
    de: "Richtwert für Energiepreis-Spanne",
  },
  minEur: 120,
  maxEur: 480,
  unit: { bg: "€ на година", de: "€ pro Jahr" },
  source: {
    label: "Bundesnetzagentur",
    url: "https://www.bundesnetzagentur.de/",
    date: "2025",
  },
  note: {
    bg: "Ориентир при разлика между тарифи за домакинство. Не е гаранция за спестяване.",
    de: "Richtwert bei Tarifunterschieden im Haushalt. Keine Einspargarantie.",
  },
}

export const INTEGRATION_SUBSIDY_DEADLINE: DeadlineBenchmark = {
  id: "ba-eingliederungszuschuss-pre-contract",
  title: {
    bg: "Срок за заявление за Eingliederungszuschuss",
    de: "Antragsfrist für Eingliederungszuschuss",
  },
  rule: {
    bg: "Заявлението трябва да е подадено преди сключване на трудовия договор.",
    de: "Der Antrag muss vor Abschluss des Arbeitsvertrags gestellt werden.",
  },
  source: {
    label: "Bundesagentur für Arbeit",
    url: "https://www.arbeitsagentur.de/",
    date: "2025",
  },
  appliesTo: ["employment", "hiring"],
}

export const PAPER_SIGNATURE_BENCHMARK: DeadlineBenchmark = {
  id: "schwarzarbg-nachwg-paper-signature",
  title: {
    bg: "Изискване за подпис на хартия",
    de: "Anforderung an Schriftform auf Papier",
  },
  rule: {
    bg: "За строителство, хотелиерство, логистика и почистване: ключови условия трябва да са подписани на хартия (§ 2a Abs. 1 SchwarzArbG / § 2 Abs. 1 NachwG).",
    de: "Für Bau, Gastgewerbe, Logistik und Reinigung: wesentliche Bedingungen müssen auf Papier unterschrieben sein (§ 2a Abs. 1 SchwarzArbG / § 2 Abs. 1 NachwG).",
  },
  source: {
    label: "SchwarzArbG / NachwG",
    url: "https://www.gesetze-im-internet.de/",
    date: "2025",
  },
  appliesTo: ["construction", "hospitality", "logistics", "cleaning"],
}

export const GERMANY_BENCHMARKS = {
  delayCost: DELAY_COST_BENCHMARK,
  energySpread: ENERGY_SPREAD_BENCHMARK,
  integrationSubsidy: INTEGRATION_SUBSIDY_DEADLINE,
  paperSignature: PAPER_SIGNATURE_BENCHMARK,
} as const

export function formatEurRange(minEur: number, maxEur: number): string {
  return `${minEur}–${maxEur} €`
}
