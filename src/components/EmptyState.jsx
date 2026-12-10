function Icon({ name }) {
  const common = {
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.7,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
  }

  if (name === 'search') {
    return (
      <svg viewBox="0 0 24 24" className="h-10 w-10" {...common}>
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.5-3.5" />
      </svg>
    )
  }

  if (name === 'users') {
    return (
      <svg viewBox="0 0 24 24" className="h-10 w-10" {...common}>
        <circle cx="9" cy="8" r="3.2" />
        <path d="M3.5 19a5.5 5.5 0 0 1 11 0" />
        <path d="M16 5.5a3 3 0 0 1 0 5.8" />
        <path d="M18 19a5.4 5.4 0 0 0-3-4.9" />
      </svg>
    )
  }

  if (name === 'cloud-off') {
    return (
      <svg viewBox="0 0 24 24" className="h-10 w-10" {...common}>
        <path d="M6 18a4 4 0 0 1-1-7.9A5.5 5.5 0 0 1 15.6 7" />
        <path d="M17.5 9.2A4 4 0 0 1 18 18H9" />
        <path d="m3 3 18 18" />
      </svg>
    )
  }

  if (name === 'calendar') {
    return (
      <svg viewBox="0 0 24 24" className="h-10 w-10" {...common}>
        <rect x="3.5" y="5" width="17" height="15" rx="2.5" />
        <path d="M8 3v4M16 3v4M3.5 10h17" />
      </svg>
    )
  }

  return (
    <svg viewBox="0 0 24 24" className="h-10 w-10" {...common}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 8h.01M11 12h1v4h1" />
    </svg>
  )
}

export default function EmptyState({ title, description, action, icon = 'info' }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-stone-300 bg-white/60 px-5 py-10 text-center">
      <span className="mb-3 text-stone-400">
        <Icon name={icon} />
      </span>
      <p className="text-base font-bold text-stone-700">{title}</p>
      {description && <p className="mt-1 max-w-xs text-sm text-stone-500">{description}</p>}
      {action && <div className="mt-4 w-full max-w-xs">{action}</div>}
    </div>
  )
}
