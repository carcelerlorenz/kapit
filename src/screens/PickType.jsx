import { useT } from '../i18n'
import TopBar from '../components/TopBar'
import TypeIcon from '../components/TypeIcon'
import TypeScene from '../components/TypeScene'
import { TYPE_COLORS } from '../components/typeIcons'

// Grid of big picture cards: emergency types or complaint types. Each card
// has its own color and a small illustration on top, and the name underneath.
export default function PickType({ types, title, onPick, onBack }) {
  const t = useT()

  return (
    <>
      <TopBar onBack={onBack} />
      <section className="screen">
        <h2 className="title">{title}</h2>
        <div className="type-grid">
          {types.map((type) => (
            <button
              key={type.id}
              className="type-card"
              style={{ '--c': TYPE_COLORS[type.id] ?? '#4a5568' }}
              onClick={() => onPick(type.id)}
            >
              <span className="type-art" aria-hidden="true">
                <TypeScene type={type.id} />
              </span>
              <span className="type-name">
                <span className="type-badge" aria-hidden="true">
                  <TypeIcon type={type.id} size={18} strokeWidth={2.5} />
                </span>
                {t(`type.${type.id}`)}
              </span>
            </button>
          ))}
        </div>
      </section>
    </>
  )
}
