import { BERLIN_WINDOW_WEBP_BASE64 } from "@/lib/control-tower/berlin-window-data"

// Decorative background photo for the Control Tower (see berlin-window-data.ts).
export const dynamic = "force-static"

export function GET() {
  const bytes = Buffer.from(BERLIN_WINDOW_WEBP_BASE64, "base64")
  return new Response(bytes, {
    headers: {
      "Content-Type": "image/webp",
      "Content-Length": String(bytes.length),
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  })
}
