/**
 * A brand photo from `public/brand/`, served as AVIF with a WebP fallback.
 *
 * The files are pre-encoded at several widths (see `public/brand/README.md`), so the
 * page never ships the original JPEG and the browser picks the file that matches
 * the rendered size and pixel density, never one it has to stretch. A plain <picture> rather than next/image: the assets are already
 * optimised and the hero needs `object-fit` inside an absolutely positioned frame.
 */
export type BrandImage =
  | "hero-berlin-night"
  | "hero-berlin-day"
  | "globe-network"
  | "documents-desk"
  | "finance-dashboard"
  | "mobile-app"
  | "scanner-letter"
  | "radar-dark"
  | "radar-light"
  | "scanner-daylight"
  | "tax-benefits-dark"
  | "tax-benefits-light"
  | "document-intelligence-dark"
  | "document-intelligence-light"

const widths: Record<BrandImage, readonly number[]> = {
  "hero-berlin-night": [960, 1440, 1920, 2560],
  "hero-berlin-day": [960, 1440, 1920],
  "globe-network": [800, 1400],
  "documents-desk": [640, 1024, 1600],
  "finance-dashboard": [640, 1024, 1600],
  "mobile-app": [640, 1024, 1600],
  "scanner-letter": [640, 1024, 1344],
  "radar-dark": [640, 1024, 1600],
  "radar-light": [640, 1024, 1600],
  "scanner-daylight": [640, 1024, 1600],
  "tax-benefits-dark": [640, 1024, 1600],
  "tax-benefits-light": [640, 1024, 1600],
  "document-intelligence-dark": [640, 1024, 1600],
  "document-intelligence-light": [640, 1024, 1600],
}

/** Intrinsic size of the largest file, so the <img> reserves the right box. */
const ratio: Record<BrandImage, [number, number]> = {
  "hero-berlin-night": [2560, 1440],
  "hero-berlin-day": [1920, 1080],
  "globe-network": [1400, 882],
  "documents-desk": [1600, 1008],
  "finance-dashboard": [1600, 1008],
  "mobile-app": [1600, 1008],
  "scanner-letter": [1344, 756],
  "radar-dark": [1600, 1605],
  "radar-light": [1600, 1605],
  "scanner-daylight": [1600, 900],
  "tax-benefits-dark": [1600, 1067],
  "tax-benefits-light": [1600, 1067],
  "document-intelligence-dark": [1600, 1067],
  "document-intelligence-light": [1600, 1067],
}

export function BrandPicture({
  name,
  alt,
  sizes,
  priority = false,
  className,
  imgClassName,
}: {
  name: BrandImage
  alt: string
  sizes: string
  priority?: boolean
  className?: string
  imgClassName?: string
}) {
  const list = widths[name]
  const [w, h] = ratio[name]
  const set = (ext: "avif" | "webp") => list.map((width) => `/brand/${name}-${width}.${ext} ${width}w`).join(", ")
  const fallback = list[Math.min(1, list.length - 1)]
  return (
    <picture className={className}>
      <source type="image/avif" srcSet={set("avif")} sizes={sizes} />
      <source type="image/webp" srcSet={set("webp")} sizes={sizes} />
      <img
        src={`/brand/${name}-${fallback}.webp`}
        alt={alt}
        width={w}
        height={h}
        loading={priority ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : "auto"}
        decoding={priority ? "sync" : "async"}
        className={imgClassName}
      />
    </picture>
  )
}
