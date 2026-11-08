import { useEffect, useState } from 'react'

// Shows the photo or video the resident picked, straight from the phone.
export default function MediaPreview({ file, label }) {
  const [url, setUrl] = useState(null)

  useEffect(() => {
    if (!file) return
    const next = URL.createObjectURL(file)
    setUrl(next)
    return () => URL.revokeObjectURL(next)
  }, [file])

  if (!file || !url) return null
  return file.type.startsWith('video/') ? (
    <video className="media-preview" src={url} controls playsInline preload="metadata" aria-label={label} />
  ) : (
    <img className="media-preview" src={url} alt={label} />
  )
}
