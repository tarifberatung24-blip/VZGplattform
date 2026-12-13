import { describe, expect, it } from "vitest"
import { dataUrlToBlob } from "./data-url"

describe("dataUrlToBlob", () => {
  it("decodes a base64 image without fetch", async () => {
    const blob = dataUrlToBlob("data:image/jpeg;base64,/9j/AA==")
    expect(blob?.type).toBe("image/jpeg")
    expect(Array.from(new Uint8Array(await blob!.arrayBuffer()))).toEqual([0xff, 0xd8, 0xff, 0x00])
  })

  it("returns null for anything that is not a data URL", () => {
    expect(dataUrlToBlob("blob:https://example.test/1")).toBeNull()
    expect(dataUrlToBlob("data:image/png;base64,%%%")).toBeNull()
  })
})
