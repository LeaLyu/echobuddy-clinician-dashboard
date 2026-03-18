import type { ReactNode } from 'react'

type Props = {
  title?: string
  subtitle?: string
  right?: ReactNode
  children: ReactNode
  className?: string
}

export default function Panel({ title, subtitle, right, children, className }: Props) {
  return (
    <section className={`cd-panel ${className ?? ''}`}>
      {(title || right || subtitle) && (
        <header className="cd-panelHeader">
          <div className="cd-panelHeaderLeft">
            {title && <div className="cd-panelTitle">{title}</div>}
            {subtitle && <div className="cd-panelSubtitle">{subtitle}</div>}
          </div>
          {right && <div className="cd-panelHeaderRight">{right}</div>}
        </header>
      )}
      <div className="cd-panelBody">{children}</div>
    </section>
  )
}

