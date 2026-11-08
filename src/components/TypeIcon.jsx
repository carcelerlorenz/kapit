import { TYPE_ICONS } from './typeIcons'

export default function TypeIcon({ type, size = 32, strokeWidth = 2.25 }) {
  const Icon = TYPE_ICONS[type] ?? TYPE_ICONS.iba
  return <Icon size={size} strokeWidth={strokeWidth} aria-hidden="true" />
}
