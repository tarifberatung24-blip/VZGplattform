"use client"

import { Puck, type Data } from "@puckeditor/core"
import "@puckeditor/core/puck.css"
import { editorCopy } from "@/lib/puck/copy"
import { puckConfig } from "@/lib/puck/config"
import { savePageAction } from "@/lib/puck/actions"

const empty: Data = { content: [], root: { props: {} } }

export function EditorClient({ locale, slug, initial, published }: { locale: "bg" | "de"; slug: string; initial: Data | null; published: boolean }) {
  const copy = editorCopy(locale)
  const path = `/${locale}/p/${slug}`
  return (
    <Puck
      config={puckConfig}
      data={initial ?? empty}
      onPublish={async (data) => {
        const res = await savePageAction(locale, slug, data, true)
        window.alert("error" in res ? copy.error(res.error ?? copy.unknown) : copy.published(path))
      }}
      overrides={{
        headerActions: ({ children }) => (
          <>
            <span style={{ fontSize: 12, opacity: 0.7 }}>
              {path} · {published ? copy.statePublished : copy.stateDraft}
            </span>
            {children}
          </>
        ),
      }}
    />
  )
}
