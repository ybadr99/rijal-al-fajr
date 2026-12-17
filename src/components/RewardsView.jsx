import { useMemo, useState } from 'react'

export const REWARD_MIN_DAYS = 10

export default function RewardsView({ members, attendanceCounts = {}, onToggleClaimed }) {
  const [busyId, setBusyId] = useState('')
  const [showClaimed, setShowClaimed] = useState(true)

  const eligible = useMemo(
    () =>
      members
        .map((member) => ({ ...member, days: attendanceCounts[member.id] ?? 0 }))
        .filter((member) => member.days >= REWARD_MIN_DAYS)
        .sort((a, b) => b.days - a.days || a.sortOrder - b.sortOrder),
    [members, attendanceCounts],
  )

  const pending = eligible.filter((member) => !member.rewardClaimed)
  const claimed = eligible.filter((member) => member.rewardClaimed)
  const visible = showClaimed ? eligible : pending

  async function toggle(member) {
    setBusyId(member.id)
    try {
      await onToggleClaimed(member.id, !member.rewardClaimed)
    } catch {
      /* App shows the error toast */
    } finally {
      setBusyId('')
    }
  }

  return (
    <section className="mx-auto max-w-xl">
      <div className="mb-3">
        <h2 className="text-xl font-bold">الجوائز</h2>
        <p className="mt-1 text-sm text-stone-500">
          الأعضاء الذين حضروا {REWARD_MIN_DAYS} أيام فأكثر. علّم من استلم الجائزة.
        </p>
      </div>

      <div className="mb-3 grid grid-cols-3 gap-2">
        <Stat label="مستحقون" value={eligible.length} />
        <Stat label="بانتظار الاستلام" value={pending.length} tone="amber" />
        <Stat label="تم الاستلام" value={claimed.length} tone="green" />
      </div>

      <label className="mb-3 flex min-h-11 items-center gap-2 text-sm font-semibold text-stone-700">
        <input
          type="checkbox"
          checked={showClaimed}
          onChange={(event) => setShowClaimed(event.target.checked)}
          className="h-4 w-4 accent-green-700"
        />
        إظهار الذين استلموا الجائزة
      </label>

      {visible.length === 0 ? (
        <div className="rounded-xl border border-dashed border-stone-300 bg-white/60 px-5 py-10 text-center">
          <p className="text-base font-bold text-stone-700">
            {pending.length === 0 && eligible.length > 0
              ? 'تم تسليم جميع الجوائز'
              : 'لا يوجد مستحقون بعد'}
          </p>
          <p className="mt-1 text-sm text-stone-500">
            {pending.length === 0 && eligible.length > 0
              ? 'جميع الأعضاء المستحقين تم تعليمهم كمستلمين.'
              : `سيظهر هنا من يصل إلى ${REWARD_MIN_DAYS} أيام حضور.`}
          </p>
        </div>
      ) : (
        <ul className="space-y-2">
          {visible.map((member) => (
            <li
              key={member.id}
              className={`flex min-h-14 items-center gap-3 rounded-xl border px-3 py-2 ${
                member.rewardClaimed
                  ? 'border-green-200 bg-green-50'
                  : 'border-stone-200 bg-white'
              }`}
            >
              <button
                type="button"
                role="checkbox"
                aria-checked={member.rewardClaimed}
                aria-label={`استلم ${member.name} الجائزة`}
                disabled={busyId === member.id}
                onClick={() => toggle(member)}
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md border text-sm font-bold transition ${
                  member.rewardClaimed
                    ? 'border-green-700 bg-green-700 text-white'
                    : 'border-stone-300 bg-white text-transparent active:bg-stone-100'
                } disabled:opacity-50`}
              >
                ✓
              </button>

              <span className="min-w-0 flex-1">
                <span className="block truncate text-[17px] font-semibold leading-6 text-stone-900">
                  {member.name}
                </span>
                <span className="text-xs text-stone-500">
                  {member.rewardClaimed ? 'استلم الجائزة' : 'بانتظار الاستلام'}
                </span>
              </span>

              <span
                className={`shrink-0 rounded-full px-2 py-1 text-xs font-bold ${
                  member.rewardClaimed
                    ? 'bg-green-100 text-green-800'
                    : 'bg-amber-100 text-amber-900'
                }`}
              >
                {member.days} يوم
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function Stat({ label, value, tone = 'stone' }) {
  const tones = {
    stone: 'bg-white border-stone-200 text-stone-900',
    amber: 'bg-amber-50 border-amber-200 text-amber-900',
    green: 'bg-green-50 border-green-200 text-green-900',
  }
  return (
    <div className={`rounded-xl border px-2 py-2 text-center ${tones[tone]}`}>
      <div className="text-lg font-extrabold">{value}</div>
      <div className="text-[11px] font-semibold opacity-80">{label}</div>
    </div>
  )
}
