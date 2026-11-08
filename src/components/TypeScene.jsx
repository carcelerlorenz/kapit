import {
  Ambulance,
  Beer,
  Car,
  CircleHelp,
  CloudRain,
  Dog,
  Flame,
  Hand,
  MessageSquareWarning,
  MicVocal,
  Moon,
  Music,
  PawPrint,
  TrafficCone,
  Trash2,
  User,
  Wine,
  Zap,
} from 'lucide-react'

// Small flat illustrations for the report and complaint cards, drawn in
// white over the card's color. No photos: they stay sharp, light on data,
// and work offline. viewBox is 160 x 96; the ground line is at y = 82.

const W = '#fff'

function Ground({ opacity = 0.22 }) {
  return <rect x="0" y="82" width="160" height="14" fill={W} opacity={opacity} />
}

function House({ x, y, w = 44, opacity = 0.92, tilt = 0 }) {
  const h = w * 0.62
  return (
    <g transform={`rotate(${tilt} ${x + w / 2} ${y + h})`} opacity={opacity}>
      <polygon points={`${x - 4},${y} ${x + w / 2},${y - w * 0.42} ${x + w + 4},${y}`} fill={W} />
      <rect x={x} y={y} width={w} height={h} fill={W} />
      <rect x={x + w * 0.4} y={y + h * 0.42} width={w * 0.22} height={h * 0.58} fill="var(--c)" opacity="0.55" />
      <rect x={x + w * 0.1} y={y + h * 0.2} width={w * 0.2} height={h * 0.26} fill="var(--c)" opacity="0.45" />
      <rect x={x + w * 0.7} y={y + h * 0.2} width={w * 0.2} height={h * 0.26} fill="var(--c)" opacity="0.45" />
    </g>
  )
}

// A Lucide icon placed inside the scene.
function Icon({ as, x, y, size, opacity = 1, strokeWidth = 2 }) {
  const Shape = as
  return <Shape x={x} y={y} width={size} height={size} color={W} strokeWidth={strokeWidth} opacity={opacity} />
}

function Wave({ y, opacity }) {
  return (
    <path
      d={`M0 ${y} q10 -6 20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 V96 H0 Z`}
      fill={W}
      opacity={opacity}
    />
  )
}

function Moonlight() {
  return <Icon as={Moon} x={124} y={6} size={22} opacity={0.85} />
}

const SCENES = {
  baha: (
    <>
      <Icon as={CloudRain} x={14} y={4} size={30} opacity={0.75} />
      <House x={58} y={42} w={44} />
      <Wave y={66} opacity={0.4} />
      <Wave y={74} opacity={0.55} />
    </>
  ),
  sunog: (
    <>
      <circle cx="40" cy="20" r="9" fill={W} opacity="0.25" />
      <circle cx="28" cy="12" r="6" fill={W} opacity="0.18" />
      <Ground />
      <House x={58} y={50} w={44} />
      <Icon as={Flame} x={52} y={10} size={30} strokeWidth={2.4} />
      <Icon as={Flame} x={84} y={2} size={36} strokeWidth={2.4} />
    </>
  ),
  naiipit: (
    <>
      <Ground />
      <rect x="38" y="66" width="56" height="9" fill={W} opacity="0.75" transform="rotate(-14 66 70)" />
      <rect x="72" y="62" width="52" height="9" fill={W} opacity="0.6" transform="rotate(18 98 66)" />
      <rect x="50" y="74" width="62" height="10" fill={W} opacity="0.85" />
      <Icon as={Hand} x={70} y={26} size={34} strokeWidth={2.2} />
    </>
  ),
  sugatan: (
    <>
      <Ground />
      <Icon as={Ambulance} x={34} y={22} size={64} strokeWidth={1.8} />
      <circle cx="122" cy="34" r="16" fill={W} opacity="0.9" />
      <rect x="118" y="24" width="8" height="20" fill="var(--c)" />
      <rect x="112" y="30" width="20" height="8" fill="var(--c)" />
    </>
  ),
  guho: (
    <>
      <polygon points="0,20 70,40 130,96 0,96" fill={W} opacity="0.35" />
      <circle cx="70" cy="50" r="6" fill={W} opacity="0.8" />
      <circle cx="88" cy="62" r="8" fill={W} opacity="0.75" />
      <circle cx="104" cy="74" r="5" fill={W} opacity="0.7" />
      <Ground opacity={0.18} />
      <House x={112} y={62} w={30} tilt={12} />
    </>
  ),
  lindol: (
    <>
      <Ground />
      <g transform="rotate(-7 50 82)" opacity="0.9">
        <rect x="36" y="30" width="28" height="52" fill={W} />
        {[38, 50, 62].map((y) => (
          <rect key={y} x="41" y={y} width="18" height="6" fill="var(--c)" opacity="0.45" />
        ))}
      </g>
      <g transform="rotate(6 108 82)" opacity="0.8">
        <rect x="94" y="40" width="26" height="42" fill={W} />
        {[46, 58].map((y) => (
          <rect key={y} x="99" y={y} width="16" height="6" fill="var(--c)" opacity="0.45" />
        ))}
      </g>
      <polyline points="70,82 76,72 72,64 80,54 76,46" fill="none" stroke={W} strokeWidth="2.5" />
    </>
  ),
  iba: (
    <>
      <circle cx="30" cy="70" r="14" fill={W} opacity="0.18" />
      <circle cx="132" cy="24" r="10" fill={W} opacity="0.2" />
      <Icon as={CircleHelp} x={56} y={16} size={50} strokeWidth={2.2} />
    </>
  ),
  // Complaints
  ingay: (
    <>
      <Ground />
      <House x={36} y={46} w={40} />
      <path d="M90 50 q8 8 0 16 M98 44 q14 14 0 28 M106 38 q20 20 0 40" fill="none" stroke={W} strokeWidth="3" strokeLinecap="round" opacity="0.85" />
      <Icon as={Music} x={118} y={10} size={22} opacity={0.8} />
    </>
  ),
  videoke: (
    <>
      <Moonlight />
      <rect x="28" y="22" width="62" height="42" rx="4" fill={W} opacity="0.9" />
      <rect x="34" y="28" width="50" height="30" rx="2" fill="var(--c)" opacity="0.6" />
      <text x="59" y="48" textAnchor="middle" fill={W} fontSize="12" fontWeight="700" fontFamily="Inter Variable, system-ui">10 PM</text>
      <Ground />
      <Icon as={MicVocal} x={98} y={36} size={40} strokeWidth={2.2} />
      <Icon as={Music} x={12} y={8} size={18} opacity={0.7} />
    </>
  ),
  inuman: (
    <>
      <Moonlight />
      <rect x="30" y="62" width="100" height="8" rx="2" fill={W} opacity="0.9" />
      <rect x="40" y="70" width="6" height="14" fill={W} opacity="0.8" />
      <rect x="114" y="70" width="6" height="14" fill={W} opacity="0.8" />
      <Icon as={Beer} x={44} y={28} size={34} />
      <Icon as={Wine} x={82} y={26} size={34} />
      <Ground opacity={0.15} />
    </>
  ),
  away: (
    <>
      <Ground />
      <Icon as={User} x={22} y={30} size={50} strokeWidth={2.2} />
      <Icon as={User} x={88} y={30} size={50} strokeWidth={2.2} />
      <Icon as={Zap} x={66} y={14} size={28} strokeWidth={2.4} />
    </>
  ),
  basura: (
    <>
      <Ground />
      <Icon as={Trash2} x={54} y={22} size={56} strokeWidth={2} />
      <circle cx="40" cy="76" r="9" fill={W} opacity="0.7" />
      <circle cx="122" cy="74" r="11" fill={W} opacity="0.6" />
      <circle cx="108" cy="22" r="1.8" fill={W} />
      <circle cx="116" cy="16" r="1.8" fill={W} />
      <circle cx="46" cy="18" r="1.8" fill={W} />
    </>
  ),
  harang: (
    <>
      <rect x="0" y="58" width="160" height="38" fill={W} opacity="0.2" />
      <path d="M8 78 H30 M44 78 H66 M80 78 H102 M116 78 H138" stroke={W} strokeWidth="3" opacity="0.7" />
      <Icon as={Car} x={40} y={30} size={54} strokeWidth={2} />
      <Icon as={TrafficCone} x={104} y={40} size={34} />
    </>
  ),
  hayop: (
    <>
      <Ground />
      <Icon as={Dog} x={52} y={22} size={58} strokeWidth={2} />
      <Icon as={PawPrint} x={14} y={62} size={16} opacity={0.7} />
      <Icon as={PawPrint} x={30} y={52} size={16} opacity={0.55} />
      <Icon as={PawPrint} x={122} y={14} size={16} opacity={0.55} />
    </>
  ),
  reklamo: (
    <>
      <circle cx="28" cy="70" r="12" fill={W} opacity="0.18" />
      <circle cx="136" cy="24" r="9" fill={W} opacity="0.2" />
      <Icon as={MessageSquareWarning} x={54} y={16} size={52} strokeWidth={2} />
    </>
  ),
}

export default function TypeScene({ type }) {
  return (
    <svg className="type-scene" viewBox="0 0 160 96" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false">
      {SCENES[type] ?? SCENES.iba}
    </svg>
  )
}
