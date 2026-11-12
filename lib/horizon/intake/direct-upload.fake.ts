/**
 * Test-only in-memory stand-in for the subset of the Supabase admin client the
 * direct-upload service and sweeper use (PostgREST builder + storage).
 */

type RowData = Record<string, unknown>
type Filter = (row: RowData) => boolean
type DbError = { message: string; code?: string }

export type FakeState = {
  tables: Record<string, RowData[]>
  objects: Map<string, Uint8Array>
  fail: Partial<Record<string, DbError>>
  removeError: DbError | null
  signUploadError: DbError | null
  removed: string[][]
  signedUploads: { path: string; options: unknown }[]
}

const UNIQUE_PATH_TABLES = new Set(["source_documents", "pending_document_uploads"])

export function createFakeState(): FakeState {
  return {
    tables: { pending_document_uploads: [], source_documents: [] },
    objects: new Map(),
    fail: {},
    removeError: null,
    signUploadError: null,
    removed: [],
    signedUploads: [],
  }
}

class Builder implements PromiseLike<{ data: unknown; error: DbError | null }> {
  private op: "select" | "insert" | "update" | "delete" = "select"
  private filters: Filter[] = []
  private patch: RowData = {}
  private values: RowData[] = []
  private returning = false
  private limitN: number | null = null
  private orderCol: string | null = null

  constructor(private state: FakeState, private table: string) {}

  select() {
    if (this.op === "select") this.op = "select"
    else this.returning = true
    return this
  }
  insert(values: RowData | RowData[]) {
    this.op = "insert"
    this.values = Array.isArray(values) ? values : [values]
    return this
  }
  update(patch: RowData) {
    this.op = "update"
    this.patch = patch
    return this
  }
  delete() {
    this.op = "delete"
    return this
  }
  eq(col: string, value: unknown) {
    this.filters.push((row) => row[col] === value)
    return this
  }
  in(col: string, values: unknown[]) {
    this.filters.push((row) => values.includes(row[col]))
    return this
  }
  lt(col: string, value: string) {
    this.filters.push((row) => String(row[col]) < value)
    return this
  }
  order(col: string) {
    this.orderCol = col
    return this
  }
  limit(n: number) {
    this.limitN = n
    return this
  }
  async maybeSingle() {
    const result = this.execute()
    if (result.error) return { data: null, error: result.error }
    const rows = result.data as RowData[]
    return { data: rows[0] ?? null, error: null }
  }
  then<T1 = { data: unknown; error: DbError | null }, T2 = never>(
    onfulfilled?: ((value: { data: unknown; error: DbError | null }) => T1 | PromiseLike<T1>) | null,
    onrejected?: ((reason: unknown) => T2 | PromiseLike<T2>) | null,
  ): PromiseLike<T1 | T2> {
    return Promise.resolve(this.execute()).then(onfulfilled, onrejected)
  }

  private execute(): { data: unknown; error: DbError | null } {
    const injected = this.state.fail[`${this.table}.${this.op}`]
    if (injected) return { data: null, error: injected }
    const rows = (this.state.tables[this.table] ??= [])
    const matches = rows.filter((row) => this.filters.every((f) => f(row)))
    if (this.op === "insert") {
      for (const value of this.values) {
        if (UNIQUE_PATH_TABLES.has(this.table) && rows.some((r) => r.path === value.path)) {
          return { data: null, error: { message: "duplicate key value violates unique constraint", code: "23505" } }
        }
        rows.push({ status: this.table === "pending_document_uploads" ? "pending" : "UPLOADED", ...value })
      }
      return { data: this.values, error: null }
    }
    if (this.op === "update") {
      for (const row of matches) Object.assign(row, this.patch)
      return { data: this.returning ? matches.map((r) => ({ ...r })) : null, error: null }
    }
    if (this.op === "delete") {
      this.state.tables[this.table] = rows.filter((row) => !matches.includes(row))
      return { data: this.returning ? matches : null, error: null }
    }
    let out = matches
    if (this.orderCol) {
      const col = this.orderCol
      out = [...out].sort((a, b) => String(a[col]).localeCompare(String(b[col])))
    }
    if (this.limitN !== null) out = out.slice(0, this.limitN)
    return { data: out.map((r) => ({ ...r })), error: null }
  }
}

export function createFakeAdmin(state: FakeState) {
  return {
    from: (table: string) => new Builder(state, table),
    storage: {
      from: () => ({
        createSignedUploadUrl: async (path: string, options: unknown) => {
          state.signedUploads.push({ path, options })
          if (state.signUploadError) return { data: null, error: state.signUploadError }
          return { data: { path, token: "tok", signedUrl: `https://fake.supabase.co/upload/${path}?token=tok` }, error: null }
        },
        createSignedUrl: async (path: string) =>
          state.objects.has(path)
            ? { data: { signedUrl: `https://fake.supabase.co/read/${path}` }, error: null }
            : { data: null, error: { message: "Object not found" } },
        remove: async (paths: string[]) => {
          state.removed.push(paths)
          if (state.removeError) return { data: null, error: state.removeError }
          for (const p of paths) state.objects.delete(p)
          return { data: [], error: null }
        },
      }),
    },
  }
}

export function streamOf(bytes: Uint8Array, chunk = 4): ReadableStream<Uint8Array> {
  let offset = 0
  return new ReadableStream({
    pull(controller) {
      if (offset >= bytes.length) return controller.close()
      controller.enqueue(bytes.slice(offset, offset + chunk))
      offset += chunk
    },
  })
}

/** fetch stub that serves objects from the fake storage by signed read URL. */
export function fakeStorageFetch(state: FakeState) {
  return async (url: string | URL | Request) => {
    const path = decodeURIComponent(String(url).replace("https://fake.supabase.co/read/", ""))
    const bytes = state.objects.get(path)
    if (!bytes) return new Response("not found", { status: 404 })
    return new Response(streamOf(bytes, 1024 * 1024), { status: 200 })
  }
}
