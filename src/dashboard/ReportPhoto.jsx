import { useEffect, useRef, useState } from 'react'
import { Camera, EyeOff, Maximize2, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react'
import { useT } from '../i18n'
import { getReportPhoto } from '../services/staff'
import Modal from './Modal'

const MIN_ZOOM = 1
const MAX_ZOOM = 5
const clamp = (z) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z))

// The photo a resident sent with a report. Loaded only when staff ask for it,
// so the report list stays fast. "Itago" hides it again; tapping it opens a
// big view with zoom (buttons, mouse wheel, double-click) and drag to move.
export default function ReportPhoto({ docId }) {
  const t = useT()
  const [state, setState] = useState('idle') // idle | loading | shown | none | failed
  const [src, setSrc] = useState(null)
  const [big, setBig] = useState(false)

  const load = async () => {
    if (src) return setState('shown') // already loaded once
    setState('loading')
    try {
      const data = await getReportPhoto(docId)
      if (data) {
        setSrc(data)
        setState('shown')
      } else {
        setState('none')
      }
    } catch (err) {
      console.error('Kapit: hindi ma-load ang litrato', err)
      setState('failed')
    }
  }

  if (state === 'shown') {
    return (
      <div className="dash-photo-wrap" onClick={(e) => e.stopPropagation()}>
        <button className="dash-photo" onClick={() => setBig(true)} aria-label={t('dash.photoBigger')}>
          <img src={src} alt={t('dash.photoAlt')} />
        </button>
        <div className="dash-photo-bar">
          <span className="dash-muted">{t('dash.photoTapHint')}</span>
          <button className="dash-btn" onClick={() => setBig(true)}>
            <Maximize2 size={16} aria-hidden="true" /> {t('dash.photoBigger')}
          </button>
          <button className="dash-btn" onClick={() => setState('idle')}>
            <EyeOff size={16} aria-hidden="true" /> {t('dash.photoHide')}
          </button>
        </div>
        {big && <PhotoViewer src={src} onClose={() => setBig(false)} />}
      </div>
    )
  }

  if (state === 'none') return <p className="dash-muted dash-line"><Camera size={18} aria-hidden="true" /> {t('dash.photoNone')}</p>

  return (
    <p className="dash-line">
      <Camera size={18} aria-hidden="true" />
      <button
        className="dash-link"
        disabled={state === 'loading'}
        onClick={(e) => {
          e.stopPropagation()
          load()
        }}
      >
        {state === 'loading' ? t('dash.photoLoading') : t('dash.viewPhoto')}
      </button>
      {state === 'failed' && <span className="dash-error">{t('dash.photoFailed')}</span>}
    </p>
  )
}

// Big view: zoom with the buttons, the mouse wheel or a double-click; drag to
// move around a zoomed photo. Esc, "Isara" or a click outside closes it.
function PhotoViewer({ src, onClose }) {
  const t = useT()
  const [zoom, setZoom] = useState(1)
  const boxRef = useRef(null)
  const drag = useRef(null)

  // Zoom around the middle of what's on screen, so the spot being looked at stays put.
  const zoomTo = (next) => {
    const box = boxRef.current
    const z = clamp(typeof next === 'function' ? next(zoom) : next)
    if (!box || z === zoom) return setZoom(z)
    const cx = (box.scrollLeft + box.clientWidth / 2) / zoom
    const cy = (box.scrollTop + box.clientHeight / 2) / zoom
    setZoom(z)
    requestAnimationFrame(() => {
      box.scrollLeft = cx * z - box.clientWidth / 2
      box.scrollTop = cy * z - box.clientHeight / 2
    })
  }

  // Mouse wheel zooms instead of scrolling the page (needs a non-passive listener).
  const zoomToRef = useRef(zoomTo)
  useEffect(() => {
    zoomToRef.current = zoomTo
  })
  useEffect(() => {
    const box = boxRef.current
    const onWheel = (e) => {
      e.preventDefault()
      zoomToRef.current((z) => z + (e.deltaY < 0 ? 0.25 : -0.25))
    }
    box.addEventListener('wheel', onWheel, { passive: false })
    return () => box.removeEventListener('wheel', onWheel)
  }, [])

  return (
    <Modal label={t('dash.photoAlt')} onClose={onClose}>
      <div className="dash-encode dash-photo-big">
        <div className="dash-login-top">
          <h2>{t('dash.photoAlt')}</h2>
          <div className="dash-zoom" role="group" aria-label={t('dash.photoZoom')}>
            <button className="dash-btn" onClick={() => zoomTo(zoom - 0.5)} disabled={zoom <= MIN_ZOOM} aria-label={t('dash.zoomOut')}>
              <ZoomOut size={18} aria-hidden="true" />
            </button>
            <span className="dash-zoom-level">{Math.round(zoom * 100)}%</span>
            <button className="dash-btn" onClick={() => zoomTo(zoom + 0.5)} disabled={zoom >= MAX_ZOOM} aria-label={t('dash.zoomIn')}>
              <ZoomIn size={18} aria-hidden="true" />
            </button>
            <button className="dash-btn" onClick={() => zoomTo(1)} disabled={zoom === 1}>
              <RotateCcw size={16} aria-hidden="true" /> {t('dash.zoomReset')}
            </button>
            <button className="dash-btn primary" onClick={onClose}>{t('close')}</button>
          </div>
        </div>
        <div
          ref={boxRef}
          className={`dash-photo-stage ${zoom > 1 ? 'zoomed' : ''}`}
          onDoubleClick={() => zoomTo(zoom > 1 ? 1 : 2.5)}
          onPointerDown={(e) => {
            if (zoom === 1) return
            drag.current = { x: e.clientX, y: e.clientY, left: boxRef.current.scrollLeft, top: boxRef.current.scrollTop }
            e.currentTarget.setPointerCapture(e.pointerId)
          }}
          onPointerMove={(e) => {
            if (!drag.current) return
            boxRef.current.scrollLeft = drag.current.left - (e.clientX - drag.current.x)
            boxRef.current.scrollTop = drag.current.top - (e.clientY - drag.current.y)
          }}
          onPointerUp={() => {
            drag.current = null
          }}
        >
          <img src={src} alt={t('dash.photoAlt')} draggable={false} style={{ width: `${zoom * 100}%` }} />
        </div>
        <p className="dash-muted">{t('dash.photoZoomHint')}</p>
      </div>
    </Modal>
  )
}
