import { useState } from 'react'

const STORAGE_KEY = 'rijal-alfajr-unlocked'

export function isUnlocked(expected) {
  if (!expected) return true
  try {
    return sessionStorage.getItem(STORAGE_KEY) === expected
  } catch {
    return false
  }
}

function markUnlocked(expected) {
  try {
    sessionStorage.setItem(STORAGE_KEY, expected)
  } catch {
    /* ignore */
  }
}

export default function PasscodeGate({ expected, onUnlock }) {
  const [value, setValue] = useState('')
  const [error, setError] = useState('')

  function submit(event) {
    event.preventDefault()
    if (value === expected) {
      markUnlocked(expected)
      setError('')
      onUnlock()
      return
    }
    setError('رمز الدخول غير صحيح')
    setValue('')
  }

  return (
    <main className="flex min-h-[100dvh] items-center justify-center bg-stone-50 px-4 text-stone-900">
      <form
        onSubmit={submit}
        className="w-full max-w-sm rounded-2xl border border-stone-200 bg-white p-5 shadow-sm"
      >
        <h1 className="text-center text-2xl font-extrabold">رجال الفجر</h1>
        <p className="mt-2 text-center text-sm text-stone-500">أدخل رمز الدخول للمتابعة</p>

        <label className="mt-5 block text-sm font-semibold text-stone-700">
          رمز الدخول
          <input
            type="password"
            inputMode="numeric"
            autoFocus
            value={value}
            onChange={(event) => {
              setValue(event.target.value)
              if (error) setError('')
            }}
            className="mt-1 min-h-12 w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-center text-lg tracking-[0.3em] text-stone-900 outline-none focus:border-stone-500"
            autoComplete="current-password"
          />
        </label>

        {error && <p className="mt-2 text-center text-sm font-semibold text-red-600">{error}</p>}

        <button
          type="submit"
          className="mt-4 min-h-12 w-full rounded-xl bg-green-700 px-4 py-2 font-bold text-white active:bg-green-800"
        >
          دخول
        </button>
      </form>
    </main>
  )
}
