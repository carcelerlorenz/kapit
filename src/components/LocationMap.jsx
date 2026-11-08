import { useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

// Small read-only map showing the resident where their report will point.
// No dragging or zooming so it can't be moved by accident.
export default function LocationMap({ location, label }) {
  const boxRef = useRef(null)
  const mapRef = useRef(null)

  // Create the map, the accuracy ring and the red dot together, so they
  // always belong to the same map (React may run this twice in development).
  useEffect(() => {
    const map = L.map(boxRef.current, {
      zoomControl: false,
      dragging: false,
      scrollWheelZoom: false,
      touchZoom: false,
      doubleClickZoom: false,
      boxZoom: false,
      keyboard: false,
      zoomAnimation: false,
      fadeAnimation: false,
    })
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '© OpenStreetMap',
    }).addTo(map)
    const start = [location.lat, location.lng]
    map.setView(start, 17, { animate: false })
    const ring = L.circle(start, { radius: 10, color: '#1a5fb4', weight: 2, fillOpacity: 0.12 }).addTo(map)
    const dot = L.circleMarker(start, { radius: 10, color: '#fff', weight: 3, fillColor: '#c62828', fillOpacity: 1 }).addTo(map)
    mapRef.current = { map, ring, dot }
    return () => {
      mapRef.current = null
      map.remove()
    }
    // Created once; later positions are applied by the effect below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const current = mapRef.current
    if (!current) return
    const point = L.latLng(location.lat, location.lng)
    const radius = Math.max(location.accuracy ?? 0, 10)
    current.ring.setLatLng(point).setRadius(radius)
    current.dot.setLatLng(point)
    // toBounds() is plain math, so it works even before the map is drawn.
    current.map.fitBounds(point.toBounds(radius * 2), { maxZoom: 18, padding: [16, 16], animate: false })
  }, [location])

  return <div ref={boxRef} className="loc-map" role="img" aria-label={label} />
}
