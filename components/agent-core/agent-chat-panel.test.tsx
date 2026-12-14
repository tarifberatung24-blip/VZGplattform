import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"
import { AgentChatPanel } from "./agent-chat-panel"

describe("AgentChatPanel", () => {
  it("renders an accessible chat in Bulgarian", () => {
    const markup = renderToStaticMarkup(<AgentChatPanel locale="bg" />)
    expect(markup).toContain("HORIZON асистент")
    expect(markup).toContain('role="log"')
    expect(markup).toContain('aria-live="polite"')
    const labelFor = /<label for="([^"]+)"/.exec(markup)?.[1]
    expect(labelFor).toBeTruthy()
    expect(markup).toContain(`<textarea id="${labelFor}"`)
    expect(markup).toContain("Говори с човек")
    expect(markup).toContain("Все още няма съобщения.")
  })

  it("renders German copy and earlier messages", () => {
    const markup = renderToStaticMarkup(<AgentChatPanel locale="de" initialMessages={[{ id: "1", role: "assistant", text: "Hallo!" }]} />)
    expect(markup).toContain("Deine Nachricht")
    expect(markup).toContain("Hallo!")
    expect(markup).toContain('data-role="assistant"')
    expect(markup).not.toContain("Твоето")
  })
})
