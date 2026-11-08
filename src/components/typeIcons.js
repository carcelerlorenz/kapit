import {
  Activity,
  Angry,
  Bandage,
  Beer,
  Car,
  CircleHelp,
  Dog,
  Flame,
  LifeBuoy,
  MessageSquareWarning,
  MicVocal,
  Mountain,
  Trash2,
  Volume2,
  Waves,
} from 'lucide-react'

// One line icon per report and complaint type (same look on every phone).
// Lindol uses a seismograph line; there is no earthquake icon in the set.
export const TYPE_ICONS = {
  baha: Waves,
  sunog: Flame,
  naiipit: LifeBuoy,
  sugatan: Bandage,
  guho: Mountain,
  lindol: Activity,
  iba: CircleHelp,
  // Complaints
  ingay: Volume2,
  videoke: MicVocal,
  inuman: Beer,
  away: Angry,
  basura: Trash2,
  harang: Car,
  hayop: Dog,
  reklamo: MessageSquareWarning,
}

// Tile colors on the "Ano ang nangyari?" and complaint screens.
export const TYPE_COLORS = {
  baha: '#1e63c4',
  sunog: '#d4451a',
  naiipit: '#b3261e',
  sugatan: '#c2185b',
  guho: '#7a5230',
  lindol: '#6a3fb5',
  iba: '#4a5568',
  ingay: '#0f7c80',
  videoke: '#a1307a',
  inuman: '#9a5b00',
  away: '#b3261e',
  basura: '#2e7d32',
  harang: '#455a64',
  hayop: '#7a5230',
  reklamo: '#4a5568',
}
