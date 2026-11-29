type Props = {
  categories: readonly string[]
  active: string | null
  onChange: (category: string | null) => void
}

export function GenreFilterChips({ categories, active, onChange }: Props) {
  return (
    <div className="genre-filter" role="group" aria-label="カテゴリで絞り込み">
      <button
        type="button"
        className={`genre-filter__chip${active === null ? ' genre-filter__chip--active' : ''}`}
        onClick={() => onChange(null)}
      >
        すべて
      </button>
      {categories.map((name) => (
        <button
          key={name}
          type="button"
          className={`genre-filter__chip${active === name ? ' genre-filter__chip--active' : ''}`}
          onClick={() => onChange(name)}
        >
          {name}
        </button>
      ))}
    </div>
  )
}
