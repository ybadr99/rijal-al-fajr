const ITEMS = [
  {
    id: 'today',
    label: 'اليوم',
    icon: (
      <>
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
      </>
    ),
  },
  {
    id: 'members',
    label: 'الأعضاء',
    icon: (
      <>
        <circle cx="9" cy="8" r="3.2" />
        <path d="M3.5 19a5.5 5.5 0 0 1 11 0" />
        <path d="M16 5.5a3 3 0 0 1 0 5.8" />
        <path d="M18 19a5.4 5.4 0 0 0-3-4.9" />
      </>
    ),
  },
  {
    id: 'rewards',
    label: 'الجوائز',
    icon: (
      <>
        <path d="M7 4h10v3a5 5 0 0 1-10 0V4Z" />
        <path d="M7 7H5a2 2 0 0 0 0 4h2.2" />
        <path d="M17 7h2a2 2 0 0 1 0 4h-2.2" />
        <path d="M10 12v3" />
        <path d="M14 12v3" />
        <path d="M8 20h8" />
        <path d="M9 15h6v5H9z" />
      </>
    ),
  },
  {
    id: 'history',
    label: 'السجل',
    icon: (
      <>
        <path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1" />
        <path d="M3.5 4.5V9H8" />
        <path d="M12 8v4.5l3 1.8" />
      </>
    ),
  },
]

export default function BottomNav({ activeTab, onChange }) {
  return (
    <nav className="pb-safe fixed inset-x-0 bottom-0 z-50 border-t border-stone-200 bg-white/95 backdrop-blur">
      <div className="mx-auto grid max-w-[640px] grid-cols-4">
        {ITEMS.map((item) => {
          const active = activeTab === item.id
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onChange(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`flex min-h-16 select-none flex-col items-center justify-center gap-1 text-xs font-semibold transition-colors ${
                active ? 'text-green-700' : 'text-stone-500 active:text-stone-700'
              }`}
            >
              <svg
                viewBox="0 0 24 24"
                className={`h-6 w-6 ${active ? 'stroke-[2.1]' : 'stroke-[1.8]'}`}
                fill="none"
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                {item.icon}
              </svg>
              <span>{item.label}</span>
            </button>
          )
        })}
      </div>
    </nav>
  )
}
