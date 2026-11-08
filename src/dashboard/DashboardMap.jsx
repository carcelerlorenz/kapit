import { useContext, useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { LangContext, useT } from '../i18n'
import { clock } from './time'

// Barangay NBBS Dagat-Dagatan, used until there are reports to zoom to.
const CENTER = [14.6505, 120.957]
const COLORS = { critical: '#c62828', high: '#e65100', normal: '#1a5fb4' }

export default function DashboardMap({ reports, checkins, selected, onSelect }) {
  const t = useT()
  const { lang } = useContext(LangContext)
  const boxRef = useRef(null)
  const mapRef = useRef(null)
  const fittedRef = useRef(false)

  // Map and its layers are made together so they always match.
  useEffect(() => {
    const map = L.map(boxRef.current).setView(CENTER, 15)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '© OpenStreetMap',
    }).addTo(map)
    mapRef.current = {
      map,
      safe: L.layerGroup().addTo(map),
      reports: L.layerGroup().addTo(map),
    }
    fittedRef.current = false
    return () => {
      mapRef.current = null
      map.remove()
    }
  }, [])

  useEffect(() => {
    const current = mapRef.current
    if (!current) return
    current.reports.clearLayers()
    const points = []
    for (const r of reports) {
      if (!r.location) continue
      const point = [r.location.lat, r.location.lng]
      const isSelected = r.docId === selected
      L.circleMarker(point, {
        radius: isSelected ? 15 : 10,
        color: isSelected ? '#111' : '#fff',
        weight: 3,
        fillColor: COLORS[r.priority] ?? COLORS.normal,
        fillOpacity: 1,
      })
        .bindTooltip(`${t(`type.${r.type}`)} · #${r.code}`)
        .on('click', () => onSelect(r.docId))
        .addTo(current.reports)
      points.push(point)
    }
    if (!fittedRef.current && points.length) {
      current.map.fitBounds(points, { maxZoom: 17, padding: [30, 30] })
      fittedRef.current = true
    }
  }, [reports, selected, onSelect, t])

  useEffect(() => {
    const current = mapRef.current
    if (!current) return
    current.safe.clearLayers()
    for (const c of checkins) {
      if (!c.location) continue
      L.circleMarker([c.location.lat, c.location.lng], {
        radius: 7,
        color: '#fff',
        weight: 2,
        fillColor: '#1b7a3a',
        fillOpacity: 0.9,
      })
        .bindTooltip(t('dash.safeTooltip', { time: clock(c.createdAt, lang) }))
        .addTo(current.safe)
    }
  }, [checkins, lang, t])

  // Bring the chosen report into view.
  useEffect(() => {
    const current = mapRef.current
    const r = reports.find((x) => x.docId === selected)
    if (current && r?.location) current.map.panTo([r.location.lat, r.location.lng])
    // Only when the selection changes, not on every list update.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected])

  return <div ref={boxRef} className="dash-map" role="img" aria-label={t('dash.mapLabel')} />
}
