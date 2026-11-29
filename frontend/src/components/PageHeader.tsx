type Props = {
  title: string
  badge?: string
  id?: string
}

export function PageHeader({ title, badge, id }: Props) {
  return (
    <header className="page-header" id={id}>
      <div className="page-header__titles">
        {badge && <span className="page-header__badge">{badge}</span>}
        <h1 className="page-header__title">{title}</h1>
      </div>
    </header>
  )
}
