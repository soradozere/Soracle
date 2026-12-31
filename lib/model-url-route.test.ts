import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const createSignedUrls = vi.fn()
vi.mock("@/lib/supabase/admin", () => ({
  createServiceClient: () => ({ storage: { from: () => ({ createSignedUrls }) } }),
}))

import { GET } from "@/app/api/model-url/route"

const get = async (query: string) => {
  const res = await GET(new Request(`http://localhost/api/model-url?${query}`))
  return { status: res.status, cache: res.headers.get("cache-control"), body: await res.json() }
}

beforeEach(() => {
  createSignedUrls.mockReset()
  createSignedUrls.mockImplementation(async (files: string[]) => ({
    data: files.map((f) => ({ signedUrl: `https://supabase.test/${f}`, error: null })),
    error: null,
  }))
  vi.stubEnv("R2_ACCOUNT_ID", "acct")
  vi.stubEnv("R2_MODELS_ACCESS_KEY_ID", "test-id")
  vi.stubEnv("R2_MODELS_SECRET_ACCESS_KEY", "test-secret")
})
afterEach(() => vi.unstubAllEnvs())

describe("/api/model-url with the R2 keys", () => {
  it("signs an expiring link to the private R2 bucket", async () => {
    const { status, cache, body } = await get("id=kyle")
    const url = new URL(body.url)
    expect(status).toBe(200)
    expect(url.host).toContain("acct.r2.cloudflarestorage.com")
    expect(url.href.split("?")[0]).toMatch(/jk2models.*\/kyle\.glb$/)
    expect(url.searchParams.get("X-Amz-Expires")).toBe("3600")
    expect(url.searchParams.get("X-Amz-Signature")).toBeTruthy()
    expect(cache).toBe("private, max-age=1800")
    expect(createSignedUrls).not.toHaveBeenCalled()
  })

  it("answers a batch with each id against its own file", async () => {
    const { body } = await get("ids=kyle,saber-hilt,masthead-logo")
    expect(body.urls["kyle"]).toContain("/kyle.glb?")
    expect(body.urls["saber-hilt"]).toContain("/saber-hilt.glb?")
    expect(body.urls["masthead-logo"]).toContain("/masthead/jk2logo.glb?")
    expect(body.source).toBe("storage")
  })

  it("never signs anything outside the catalogue", async () => {
    expect((await get("id=../secrets")).status).toBe(404)
    expect((await get("ids=kyle,nope")).status).toBe(404)
  })
})

describe("/api/model-url without the R2 keys", () => {
  beforeEach(() => vi.stubEnv("R2_MODELS_SECRET_ACCESS_KEY", ""))

  it("keeps using Supabase", async () => {
    expect((await get("id=kyle")).body.url).toBe("https://supabase.test/kyle.glb")
    expect((await get("ids=kyle,saber-hilt")).body.urls["saber-hilt"]).toBe("https://supabase.test/saber-hilt.glb")
  })

  it("falls back to the local file, uncached, if one can't be signed", async () => {
    createSignedUrls.mockResolvedValue({ data: [{ signedUrl: null, error: "not found" }], error: null })
    const { body, cache } = await get("id=kyle")
    expect(body).toEqual({ url: "/models/kyle.glb", source: "local", reason: "not found" })
    expect(cache).toBe("no-store")
  })
})
