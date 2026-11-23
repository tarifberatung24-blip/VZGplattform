/**
 * A brand photo from `public/brand/`, served as AVIF with a WebP fallback.
 *
 * The files are pre-encoded at two widths (see `public/brand/README.md`), so the
 * page never ships the original JPEG and the browser picks the smaller file on a
 * phone. A plain <picture> rather than next/image: the assets are already
 * optimised and the hero needs `object-fit` inside an absolutely positioned frame.
 */
export type BrandImage =
  | "hero-berlin-night"
  | "globe-network"
  | "documents-desk"
  | "finance-dashboard"
  | "mobile-app"

const widths: Record<BrandImage, [number, number]> = {
  "hero-berlin-night": [960, 1920],
  "globe-network": [800, 1400],
  "documents-desk": [640, 1200],
  "finance-dashboard": [640, 1200],
  "mobile-app": [640, 1200],
}

const ratio: Record<BrandImage, [number, number]> = {
  "hero-berlin-night": [1920, 1200],
  "globe-network": [1600, 1008],
  "documents-desk": [1600, 1008],
  "finance-dashboard": [1600, 1008],
  "mobile-app": [1600, 1008],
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
  const [small, large] = widths[name]
  const [w, h] = ratio[name]
  const set = (ext: "avif" | "webp") => `/brand/${name}-${small}.${ext} ${small}w, /brand/${name}-${large}.${ext} ${large}w`
  return (
    <picture className={className}>
      <source type="image/avif" srcSet={set("avif")} sizes={sizes} />
      <source type="image/webp" srcSet={set("webp")} sizes={sizes} />
      <img
        src={`/brand/${name}-${small}.webp`}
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
