type Option = {
  value: string
  label: string
}

export default function SegmentedControl(props: {
  value: string
  options: Option[]
  onChange: (value: string) => void
  ariaLabel: string
}) {
  const { value, options, onChange, ariaLabel } = props

  return (
    <div className="cd-segmented" role="radiogroup" aria-label={ariaLabel}>
      {options.map((opt) => {
        const active = opt.value === value
        return (
          <button
            key={opt.value}
            type="button"
            className={`cd-segmentedBtn ${active ? 'isActive' : ''}`}
            role="radio"
            aria-checked={active}
            onClick={() => onChange(opt.value)}
          >
            {opt.label}
          </button>
        )
      })}
    </div>
  )
}

