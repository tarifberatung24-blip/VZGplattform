"use client"

import Link from "next/link"
import { useLocale, useTranslations } from "next-intl"
import { useRouter } from "next/navigation"
import { useEffect, useRef, useState, type FormEvent } from "react"

type Language = "BG" | "DE"
type PersonaKey = "core" | "licensed" | "hero"
type ZoneKey = "estate" | "b2b" | "cars" | "dating" | "heroes" | "horizon"
type RecognitionLike = {
  lang: string
  interimResults: boolean
  maxAlternatives: number
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null
  onerror: (() => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
}
type SpeechWindow = Window & {
  SpeechRecognition?: new () => RecognitionLike
  webkitSpeechRecognition?: new () => RecognitionLike
}
type Proposal = { mode: string; response: string; original: string }
type Split = {
  status: string
  currency: string
  dealValue: number
  split: {
    platformOperations: { percentage: number; amount: number }
    salesPartner: { percentage: number; amount: number }
    licensedModelRoyalty: { percentage: number; amount: number }
  }
}

function formatEur(amount: number, locale: string) {
  return new Intl.NumberFormat(locale === "de" ? "de-DE" : "bg-BG", {
    style: "currency",
    currency: "EUR",
  }).format(amount)
}

export default function VpVersePage() {
  const locale = useLocale()
  const router = useRouter()
  const t = useTranslations("vp-verse")
  const isGerman = locale === "de"
  const language: Language = isGerman ? "DE" : "BG"
  const [selectedZone, setSelectedZone] = useState<ZoneKey>("b2b")
  const [selectedPersona, setSelectedPersona] = useState<PersonaKey>("core")
  const [aiEnabled, setAiEnabled] = useState(true)
  const [aiConsent, setAiConsent] = useState(false)
  const [message, setMessage] = useState("")
  const [proposal, setProposal] = useState<Proposal | null>(null)
  const [chatError, setChatError] = useState("")
  const [chatBusy, setChatBusy] = useState(false)
  const [listening, setListening] = useState(false)
  const [speechError, setSpeechError] = useState("")
  const [dealValue, setDealValue] = useState("")
  const [split, setSplit] = useState<Split | null>(null)
  const [splitError, setSplitError] = useState("")
  const [splitBusy, setSplitBusy] = useState(false)
  const recognitionRef = useRef<RecognitionLike | null>(null)

  useEffect(() => () => recognitionRef.current?.stop(), [])

  const zones: { key: ZoneKey; title: string; description: string; tag: string; terms: string[] }[] = [
    { key: "estate", title: t("estateTitle"), description: t("estateDescription"), tag: "#ESTATE", terms: ["estate", "immobilien", "имот", "недвижим"] },
    { key: "b2b", title: t("b2bTitle"), description: t("b2bDescription"), tag: "#B2B", terms: ["business", "unternehmen", "бизнес", "фирм", "startup", "start-up", "стартъп"] },
    { key: "cars", title: t("carsTitle"), description: t("carsDescription"), tag: "#CARS", terms: ["auto", "fahrzeug", "car", "автомобил", "кола", "автопарк"] },
    { key: "dating", title: t("datingTitle"), description: t("datingDescription"), tag: "#DATING", terms: ["social", "dating", "match", "запознан", "срещ", "общност"] },
    { key: "heroes", title: t("heroesTitle"), description: t("heroesDescription"), tag: "15% Royalty", terms: ["hero", "model", "avatar", "модел", "аватар", "герой"] },
    { key: "horizon", title: t("horizonTitle"), description: t("horizonDescription"), tag: "VZG", terms: ["horizon", "germany", "deutschland", "германия", "команден център"] },
  ]

  const personas: { key: PersonaKey; label: string }[] = [
    { key: "core", label: t("personaCore") },
    { key: "licensed", label: t("personaLicensed") },
    { key: "hero", label: t("personaHero") },
  ]

  function speak(text: string) {
    const synthesis = window.speechSynthesis
    if (!synthesis) return
    synthesis.cancel()
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = isGerman ? "de-DE" : "bg-BG"
    utterance.pitch = selectedPersona === "hero" ? 1.12 : selectedPersona === "licensed" ? 0.92 : 1
    const voices = synthesis.getVoices()
    utterance.voice = voices.find((voice) => voice.lang.toLowerCase() === utterance.lang.toLowerCase()) ?? null
    synthesis.speak(utterance)
  }

  async function submitProposal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setChatError("")
    setProposal(null)
    if (!message.trim() || (aiEnabled && !aiConsent)) {
      setChatError(aiEnabled && !aiConsent ? t("aiConsent") : t("chatError"))
      return
    }
    setChatBusy(true)
    try {
      const response = await fetch("/api/vp-verse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "CHAT", message, aiEnabled, language, persona: selectedPersona }),
      })
      const payload: { mode?: string; response?: string; code?: string } = await response.json()
      if (!response.ok || !payload.mode || typeof payload.response !== "string") {
        throw new Error(payload.code ?? "REQUEST_FAILED")
      }
      setProposal({ mode: payload.mode, response: payload.response, original: message })
    } catch {
      setChatError(t("chatError"))
    } finally {
      setChatBusy(false)
    }
  }

  function toggleSpeech() {
    setSpeechError("")
    if (recognitionRef.current) {
      recognitionRef.current.stop()
      recognitionRef.current = null
      setListening(false)
      return
    }
    const speechWindow = window as SpeechWindow
    const Recognition = speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition
    if (!Recognition) {
      setSpeechError(t("noSpeech"))
      return
    }
    const recognition = new Recognition()
    recognition.lang = isGerman ? "de-DE" : "bg-BG"
    recognition.interimResults = false
    recognition.maxAlternatives = 1
    recognition.onresult = (event) => {
      const transcript = Array.from(event.results, (result) => result[0]?.transcript ?? "").join(" ").trim()
      if (!transcript) return
      setMessage((current) => current ? `${current} ${transcript}` : transcript)
      const normalized = transcript.toLocaleLowerCase(isGerman ? "de-DE" : "bg-BG")
      const zone = zones.find((candidate) => candidate.terms.some((term) => normalized.includes(term)))
      if (zone) {
        setSelectedZone(zone.key)
        if (zone.key === "horizon") router.push(`/${locale}`)
        speak(`${zone.title}. ${t("selectedZone")}.`)
      } else {
        speak(t("voiceHint"))
      }
    }
    recognition.onerror = () => {
      setSpeechError(t("speechError"))
      setListening(false)
      recognitionRef.current = null
    }
    recognition.onend = () => {
      setListening(false)
      recognitionRef.current = null
    }
    recognitionRef.current = recognition
    setListening(true)
    try {
      recognition.start()
    } catch {
      recognitionRef.current = null
      setListening(false)
      setSpeechError(t("speechError"))
    }
  }

  async function calculateSplit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSplitError("")
    setSplit(null)
    const amount = Number(dealValue)
    if (!dealValue || !Number.isFinite(amount) || amount < 0) {
      setSplitError(t("calculatorError"))
      return
    }
    setSplitBusy(true)
    try {
      const response = await fetch("/api/vp-verse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "CALCULATE_SPLIT", dealValue: amount }),
      })
      const payload: Split | { code?: string } = await response.json()
      if (!response.ok || !("split" in payload)) throw new Error("SPLIT_FAILED")
      setSplit(payload)
    } catch {
      setSplitError(t("calculatorError"))
    } finally {
      setSplitBusy(false)
    }
  }

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#040914] text-[#eef2f6] [color-scheme:dark]">
      <header className="relative z-10 border-b border-white/10 bg-[#040914]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-4">
          <div className="flex flex-wrap items-center gap-4">
            <span className="rounded border border-[#d8ae5b]/50 px-3 py-2 text-xs font-semibold tracking-[0.12em] text-[#e2bd76]">{t("eyebrow")}</span>
            <span className="font-[family-name:var(--font-geist-sans)] text-sm font-semibold tracking-wide">
              VP VERSE <span className="text-[#d8ae5b]">/</span> by Tarifberater24 · VZG CONSULT
            </span>
          </div>
          <nav className="flex flex-wrap items-center gap-4 text-sm">
            <a className="rounded border border-white/20 px-4 py-3 text-[#e2bd76] transition-transform hover:border-[#d8ae5b] active:scale-[0.98]" href="tel:+436704037747">
              {t("call")} · +43 670 403 7747
            </a>
            <Link className="rounded border border-[#d8ae5b] bg-[#d8ae5b] px-4 py-3 font-semibold text-[#040914] transition-transform active:scale-[0.98]" href={`/${locale}`}>
              {t("back")} →
            </Link>
          </nav>
        </div>
      </header>

      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-24 h-96 overflow-hidden">
        <div className="absolute left-[12%] top-12 size-24 rounded-full border border-white/10" />
        <div className="absolute right-[10%] top-24 size-16 rounded-full border border-white/10" />
      </div>

      <div className="relative z-[1] mx-auto max-w-7xl px-6">
        <section className="relative isolate grid items-center gap-8 overflow-hidden py-16 md:grid-cols-[minmax(0,1fr)_minmax(280px,0.7fr)]">
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-48 origin-bottom opacity-25" style={{ backgroundImage: "repeating-linear-gradient(90deg, #7890a0 0 1px, transparent 1px 48px), repeating-linear-gradient(0deg, #7890a0 0 1px, transparent 1px 48px)", transform: "perspective(500px) rotateX(62deg)" }} />
          <div className="max-w-3xl">
            <p className="mb-6 text-sm uppercase tracking-[0.16em] text-[#d8ae5b]">{t("avatarStage")}</p>
            <h1 className="font-[family-name:var(--font-geist-sans)] text-5xl font-medium leading-[1.05] tracking-tight md:text-7xl">{t("title")}</h1>
            <p className="mt-6 max-w-2xl text-lg leading-8 text-[#b8c2ce]">{t("intro")}</p>
            <div className="mt-8">
              <p className="mb-4 text-xs uppercase tracking-[0.12em] text-[#9ba8b7]">{t("personas")}</p>
              <div className="flex flex-wrap gap-4">
                {personas.map((persona) => (
                  <button
                    aria-pressed={selectedPersona === persona.key}
                    className={`rounded border px-4 py-3 text-sm transition-transform active:scale-[0.98] ${selectedPersona === persona.key ? "border-[#d8ae5b] bg-[#111c2a] text-[#f4f1e9]" : "border-white/15 text-[#9ba8b7] hover:border-white/40 hover:text-[#f4f1e9]"}`}
                    key={persona.key}
                    onClick={() => setSelectedPersona(persona.key)}
                    type="button"
                  >
                    {persona.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div className="flex flex-col items-center justify-center border-y border-white/10 bg-[#08111d]/80 px-6 py-8 text-center [transform:perspective(900px)_rotateY(-2deg)]">
            <div aria-hidden="true" className="relative mb-6 flex size-24 items-center justify-center rounded-full border border-white/30 [transform:rotateX(16deg)]">
              <div className="absolute inset-4 rounded-full border border-white/20" />
              <div className="absolute inset-6 rounded-full border border-white/15" />
              <span className="font-[family-name:var(--font-geist-sans)] text-4xl font-semibold tracking-tight text-[#e2bd76]">VP</span>
            </div>
            <p className="text-sm uppercase tracking-[0.12em] text-[#9ba8b7]">{t("selectedZone")}</p>
            <p className="mt-2 text-xl font-semibold">{zones.find((zone) => zone.key === selectedZone)?.title}</p>
            <p className="mt-2 text-sm text-[#9ba8b7]">{personas.find((persona) => persona.key === selectedPersona)?.label}</p>
            <div aria-hidden="true" className={`my-6 flex h-8 items-center justify-center gap-2 ${listening ? "animate-pulse motion-reduce:animate-none" : ""}`}>
              {[1, 2, 3, 4, 5, 6, 7].map((bar) => <span className="w-1 rounded bg-[#d8ae5b]" key={bar} style={{ height: `${8 + (bar % 3) * 6}px` }} />)}
            </div>
            <button
              aria-label={listening ? t("voiceStop") : t("voiceStart")}
              className={`flex size-16 items-center justify-center rounded-full border-2 transition-transform active:scale-95 ${listening ? "border-[#d8ae5b] bg-[#192335]" : "border-white/30 bg-[#101b29] hover:-translate-y-1 hover:border-[#d8ae5b]"}`}
              onClick={toggleSpeech}
              type="button"
            >
              <svg aria-hidden="true" className="size-8" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" viewBox="0 0 24 24">
                <rect height="11" rx="5.5" width="6" x="9" y="2" /><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3m-4 0h8" />
              </svg>
            </button>
            <p className="mt-4 text-sm text-[#b8c2ce]">{listening ? t("listening") : t("voiceOrb")}</p>
            <p className="mt-2 max-w-sm text-xs leading-5 text-[#8492a2]">{t("voiceHint")}</p>
          </div>
          {speechError && <p className="text-sm text-[#e5b7a8]" role="status">{speechError}</p>}
        </section>

        <section aria-labelledby="world-zones-title" className="border-t border-white/10 py-12">
          <h2 className="mb-6 font-[family-name:var(--font-geist-sans)] text-2xl font-medium tracking-tight" id="world-zones-title">{t("zonesHeading")}</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {zones.map((zone, index) => (
              <button
                aria-pressed={selectedZone === zone.key}
                className={`group min-h-24 rounded border p-6 text-left transition-transform [transform-style:preserve-3d] hover:-translate-y-1 hover:border-[#d8ae5b]/70 hover:[transform:perspective(900px)_rotateX(3deg)] active:scale-[0.99] ${selectedZone === zone.key ? "border-[#d8ae5b] bg-[#101b29]" : "border-white/10 bg-[#08111d]"}`}
                key={zone.key}
                onClick={() => {
                  if (zone.key === "horizon") router.push(`/${locale}`)
                  else setSelectedZone(zone.key)
                }}
                type="button"
              >
                <span className="flex items-center justify-between gap-4">
                  <span className="font-semibold">{zone.title}</span>
                  <span className="text-xs tracking-wide text-[#d8ae5b]">{zone.tag}</span>
                </span>
                <span className="mt-4 block text-sm text-[#aeb9c5]">{zone.description}</span>
                <span className="mt-4 block text-xs text-[#728296]">0{index + 1} <span aria-hidden="true">/</span> {zone.key === "horizon" ? `${t("enterZone")} →` : t("enterZone")}</span>
              </button>
            ))}
          </div>
        </section>

        <section className="border-t border-white/10 py-12">
          <h2 className="mb-8 font-[family-name:var(--font-geist-sans)] text-2xl font-medium tracking-tight">{t("consoleTitle")}</h2>
          <div className="grid gap-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(320px,0.9fr)]">
          <div className="border border-white/10 bg-[#08111d] p-6 md:p-8">
            <div className="mb-8 flex flex-wrap items-end justify-between gap-6">
              <div>
                <h3 className="font-[family-name:var(--font-geist-sans)] text-2xl font-medium tracking-tight">{t("chatTitle")}</h3>
                <p className="mt-4 max-w-xl leading-7 text-[#b8c2ce]">{t("chatIntro")}</p>
              </div>
              <button
                className="rounded border border-white/20 px-4 py-3 text-sm transition-transform hover:border-[#d8ae5b] active:scale-[0.98]"
                onClick={() => {
                  setAiEnabled((enabled) => !enabled)
                  setProposal(null)
                  setChatError("")
                }}
                type="button"
              >
                {aiEnabled ? t("toggleOff") : t("toggleOn")}
              </button>
            </div>
            <p className="mb-6 text-sm text-[#d8ae5b]">{aiEnabled ? t("aiMode") : t("directMode")}</p>
            <form className="flex flex-col gap-6" onSubmit={submitProposal}>
              <label className="flex flex-col gap-4 text-sm">
                <span>{t("language")}</span>
                <select
                  className="w-full rounded border border-white/20 bg-[#0b192a] px-4 py-4 text-base text-[#f4f1e9]"
                  onChange={(event) => {
                    if (event.target.value === "DE" || event.target.value === "BG") {
                      router.push(`/${event.target.value === "DE" ? "de" : "bg"}/vp-verse`)
                    }
                  }}
                  value={language}
                >
                  <option value="BG">{t("bgLanguage")}</option>
                  <option value="DE">{t("deLanguage")}</option>
                </select>
              </label>
              <label className="flex flex-col gap-4 text-sm">
                <span>{t("chatTitle")}</span>
                <textarea
                  className="min-h-32 w-full resize-y rounded border border-white/20 bg-[#0b192a] px-4 py-4 text-base leading-7 text-[#f4f1e9] placeholder:text-[#748295] focus:border-[#d8ae5b] focus:outline-none"
                  maxLength={4000}
                  onChange={(event) => setMessage(event.target.value)}
                  placeholder={t("placeholder")}
                  value={message}
                />
              </label>
              {aiEnabled && (
                <label className="flex items-start gap-4 text-sm leading-6 text-[#b8c2ce]">
                  <input className="mt-1 size-4 accent-[#d8ae5b]" checked={aiConsent} onChange={(event) => setAiConsent(event.target.checked)} type="checkbox" />
                  <span>{t("aiConsent")}</span>
                </label>
              )}
              <div className="flex flex-wrap items-center gap-4">
                <button className="rounded bg-[#d8ae5b] px-6 py-4 font-semibold text-[#07111f] transition-transform hover:bg-[#e2bd76] active:scale-[0.98] disabled:cursor-wait disabled:opacity-70" disabled={chatBusy} type="submit">
                  {chatBusy ? t("pending") : t("send")}
                </button>
                {proposal && <button className="rounded border border-white/20 px-4 py-4 text-sm transition-transform hover:border-[#d8ae5b] active:scale-[0.98]" onClick={() => speak(proposal.response)} type="button">{t("readAloud")}</button>}
              </div>
              {speechError && <p className="text-sm text-[#e5b7a8]" role="status">{speechError}</p>}
              {chatError && <p className="text-sm text-[#e5b7a8]" role="alert">{chatError}</p>}
            </form>

            {proposal && (
              <div className="mt-8 border-t border-white/10 pt-8" aria-live="polite">
                <p className="mb-4 text-sm uppercase tracking-wide text-[#d8ae5b]">{t("refined")} · {proposal.mode === "AI_MEDIATED" ? t("aiMode") : t("directMode")}</p>
                <p className="whitespace-pre-wrap text-base leading-7 text-[#f4f1e9]">{proposal.response}</p>
                <div className="mt-8 border-t border-white/10 pt-6">
                  <p className="mb-3 text-xs uppercase tracking-wide text-[#9ba8b7]">{t("raw")}</p>
                  <p className="whitespace-pre-wrap text-sm leading-6 text-[#9ba8b7]">{proposal.original}</p>
                </div>
              </div>
            )}
          </div>

          <aside className="border-t border-white/10 pt-8 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
            <h2 className="font-[family-name:var(--font-geist-sans)] text-3xl font-medium tracking-tight">{t("splitTitle")}</h2>
            <p className="mt-4 leading-7 text-[#b8c2ce]">{t("splitIntro")}</p>
            <form className="mt-8 flex flex-col gap-6" onSubmit={calculateSplit}>
              <label className="flex flex-col gap-4 text-sm">
                <span>{t("amount")}</span>
                <input
                  className="w-full rounded border border-white/20 bg-[#0b192a] px-4 py-4 text-base text-[#f4f1e9] focus:border-[#d8ae5b] focus:outline-none"
                  inputMode="decimal"
                  min="0"
                  onChange={(event) => setDealValue(event.target.value)}
                  placeholder="0.00"
                  step="0.01"
                  type="number"
                  value={dealValue}
                />
              </label>
              <button className="self-start rounded bg-[#d8ae5b] px-6 py-4 font-semibold text-[#07111f] transition-transform hover:bg-[#e2bd76] active:scale-[0.98] disabled:cursor-wait disabled:opacity-70" disabled={splitBusy} type="submit">
                {splitBusy ? t("pending") : t("calculate")}
              </button>
              {splitError && <p className="text-sm text-[#e5b7a8]" role="alert">{splitError}</p>}
            </form>
            {split && (
              <dl className="mt-8 flex flex-col gap-6 border-y border-white/10 py-6">
                <div className="flex items-baseline justify-between gap-4">
                  <dt className="text-[#b8c2ce]">{t("platformOperations")}</dt>
                  <dd className="font-semibold tabular-nums">{formatEur(split.split.platformOperations.amount, locale)}</dd>
                </div>
                <div className="flex items-baseline justify-between gap-4">
                  <dt className="text-[#b8c2ce]">{t("salesPartner")}</dt>
                  <dd className="font-semibold tabular-nums">{formatEur(split.split.salesPartner.amount, locale)}</dd>
                </div>
                <div className="flex items-baseline justify-between gap-4">
                  <dt className="text-[#b8c2ce]">{t("royalty")}</dt>
                  <dd className="font-semibold tabular-nums">{formatEur(split.split.licensedModelRoyalty.amount, locale)}</dd>
                </div>
                <div className="flex items-baseline justify-between gap-4 border-t border-white/10 pt-6">
                  <dt className="font-semibold">{t("total")} · {t("pending")}</dt>
                  <dd className="font-semibold tabular-nums text-[#d8ae5b]">{formatEur(split.dealValue, locale)}</dd>
                </div>
              </dl>
            )}
            <p className="mt-8 text-sm leading-6 text-[#b8c2ce]">{t("approval")}</p>
            <a className="mt-4 inline-flex rounded border border-[#d8ae5b] bg-[#d8ae5b] px-4 py-4 text-sm font-semibold text-[#040914] transition-transform active:scale-[0.98]" href="tel:+436704037747">
              {t("callApproval")}
            </a>
          </aside>
          </div>
        </section>
      </div>
    </main>
  )
}
