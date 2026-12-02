import { useState } from 'react'

interface Props {
  /** URL or data: URI of the question diagram. Rendered via <img> (never inline HTML) so server content cannot inject markup. */
  src: string
  alt: string
}

export function DiagramView({ src, alt }: Props) {
  const [failed, setFailed] = useState(false)
  if (failed) return null // a missing picture must never block the child from answering
  return (
    <figure className="glass mx-auto flex w-full max-w-[28rem] items-center justify-center rounded-3xl p-4">
      <img
        src={src}
        alt={alt}
        loading="eager"
        onError={() => setFailed(true)}
        className="max-h-64 w-full rounded-2xl bg-white/70 object-contain"
      />
    </figure>
  )
}
