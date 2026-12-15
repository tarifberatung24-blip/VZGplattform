import { describe, expect, it } from "vitest"
import { gateEnabled, isBuildMode, parseFlag } from "./build-mode"

describe("parseFlag", () => {
  it("reads explicit on/off values case-insensitively", () => {
    for (const v of ["on", "ON", "1", "true", " True "]) expect(parseFlag(v)).toBe(true)
    for (const v of ["off", "OFF", "0", "false", " False "]) expect(parseFlag(v)).toBe(false)
  })
  it("returns undefined when unset or unrecognised", () => {
    for (const v of [undefined, null, "", "  ", "maybe"]) expect(parseFlag(v)).toBeUndefined()
  })
})

describe("isBuildMode", () => {
  it("is on when HORIZON_BUILD_MODE is on/1/true, even in production", () => {
    for (const v of ["on", "1", "true"]) expect(isBuildMode({ HORIZON_BUILD_MODE: v, NODE_ENV: "production" })).toBe(true)
  })
  it("is off when HORIZON_BUILD_MODE is off/0/false, even in dev and test", () => {
    for (const v of ["off", "0", "false"]) {
      expect(isBuildMode({ HORIZON_BUILD_MODE: v, NODE_ENV: "development" })).toBe(false)
      expect(isBuildMode({ HORIZON_BUILD_MODE: v, NODE_ENV: "test" })).toBe(false)
    }
  })
  it("defaults to on in dev, test and when NODE_ENV is unset", () => {
    expect(isBuildMode({ NODE_ENV: "development" })).toBe(true)
    expect(isBuildMode({ NODE_ENV: "test" })).toBe(true)
    expect(isBuildMode({})).toBe(true)
  })
  it("defaults to off in production", () => {
    expect(isBuildMode({ NODE_ENV: "production" })).toBe(false)
    expect(isBuildMode({ NODE_ENV: "production", HORIZON_BUILD_MODE: "" })).toBe(false)
    expect(isBuildMode({ NODE_ENV: "production", VERCEL_ENV: "production" })).toBe(false)
  })
  it("defaults to on for preview deployments", () => {
    expect(isBuildMode({ NODE_ENV: "production", VERCEL_ENV: "preview" })).toBe(true)
    expect(isBuildMode({ NODE_ENV: "production", VERCEL_ENV: "development" })).toBe(true)
    expect(isBuildMode({ NODE_ENV: "production", IS_PULL_REQUEST: "true" })).toBe(true)
  })
  it("VERCEL_ENV=production is production even if NODE_ENV is not", () => {
    expect(isBuildMode({ NODE_ENV: "development", VERCEL_ENV: "production" })).toBe(false)
  })
})

describe("gateEnabled", () => {
  it("is open when the flag is explicitly on, in any mode", () => {
    expect(gateEnabled("true", { NODE_ENV: "production" })).toBe(true)
    expect(gateEnabled("1", { NODE_ENV: "production", HORIZON_BUILD_MODE: "off" })).toBe(true)
  })
  it("is closed when the flag is explicitly off, even in build mode", () => {
    expect(gateEnabled("false", { NODE_ENV: "test" })).toBe(false)
    expect(gateEnabled("0", { HORIZON_BUILD_MODE: "on", NODE_ENV: "production" })).toBe(false)
    expect(gateEnabled("off", { HORIZON_BUILD_MODE: "on" })).toBe(false)
  })
  it("follows build mode when the flag is unset", () => {
    expect(gateEnabled(undefined, { NODE_ENV: "test" })).toBe(true)
    expect(gateEnabled("", { NODE_ENV: "development" })).toBe(true)
    expect(gateEnabled(undefined, { NODE_ENV: "production" })).toBe(false)
    expect(gateEnabled(undefined, { NODE_ENV: "production", HORIZON_BUILD_MODE: "on" })).toBe(true)
    expect(gateEnabled(undefined, { NODE_ENV: "test", HORIZON_BUILD_MODE: "off" })).toBe(false)
  })
})
