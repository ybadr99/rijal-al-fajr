import { collapseSpaces, normalizeArabic } from './arabic'
import { supabase } from './supabase'

const SAVE_ERROR = 'تعذر الحفظ، حاول مرة أخرى'
const LEGACY_MEMBERS_KEY = 'rijal-al-fajr:members'
const LEGACY_ATTENDANCE_KEY = 'rijal-al-fajr:attendance'
const MEMBER_COLUMNS = 'id, name, sort_order, active, reward_claimed, created_at'
const LEGACY_MEMBER_COLUMNS = 'id, name, sort_order, active'

function mapMember(row, index) {
  return {
    id: String(row.id),
    name: row.name,
    sortOrder: row.sort_order ?? index + 1,
    active: row.active !== false,
    rewardClaimed: row.reward_claimed === true,
    createdAt: row.created_at ?? null,
  }
}

async function fetchMembers(activeOnly) {
  let query = supabase
    .from('members')
    .select(MEMBER_COLUMNS)
    .order('sort_order', { ascending: true })
    .order('id', { ascending: true })

  if (activeOnly) {
    query = query.eq('active', true)
  }

  const { data, error } = await query

  // Older/partial schemas may not have sort_order/active/reward_claimed yet. Fall back
  // to the insertion order (id) so the app keeps working.
  if (error) {
    const fallback = await supabase
      .from('members')
      .select('id, name')
      .order('id', { ascending: true })
    if (fallback.error) throw fallback.error
    return fallback.data.map((row, index) => ({
      id: String(row.id),
      name: row.name,
      sortOrder: index + 1,
      active: true,
      rewardClaimed: false,
      createdAt: null,
    }))
  }

  return data.map(mapMember)
}

export function getMembers() {
  return fetchMembers(true)
}

export function getAllMembers() {
  return fetchMembers(false)
}

export async function getAttendanceForDate(date) {
  const { data, error } = await supabase
    .from('attendance')
    .select('member_id')
    .eq('date', date)
    .eq('present', true)

  if (error) throw error

  return data.map((row) => String(row.member_id))
}

export async function getAttendanceCounts() {
  const counts = {}
  const pageSize = 1000
  let from = 0

  while (true) {
    const { data, error } = await supabase
      .from('attendance')
      .select('member_id')
      .eq('present', true)
      .order('member_id', { ascending: true })
      .order('date', { ascending: true })
      .range(from, from + pageSize - 1)

    if (error) throw error
    if (data.length === 0) break

    for (const row of data) {
      const id = String(row.member_id)
      counts[id] = (counts[id] ?? 0) + 1
    }

    from += data.length
  }

  return counts
}

export async function getAttendanceForRange(startDate, endDate) {
  const byDate = {}
  const pageSize = 1000
  let from = 0

  while (true) {
    const { data, error } = await supabase
      .from('attendance')
      .select('member_id, date, present')
      .gte('date', startDate)
      .lte('date', endDate)
      .order('date', { ascending: true })
      .order('member_id', { ascending: true })
      .range(from, from + pageSize - 1)

    if (error) throw error
    if (data.length === 0) break

    for (const row of data) {
      if (!row.present) continue
      if (!byDate[row.date]) byDate[row.date] = []
      byDate[row.date].push(String(row.member_id))
    }

    if (data.length < pageSize) break
    from += data.length
  }

  return byDate
}

export async function getAttendanceSummary() {
  const counts = {}
  const firstPresentDates = {}
  const presentDatesByMember = {}
  const recordedDates = new Set()
  const pageSize = 1000
  let from = 0

  while (true) {
    const { data, error } = await supabase
      .from('attendance')
      .select('member_id, date')
      .eq('present', true)
      .order('date', { ascending: true })
      .order('member_id', { ascending: true })
      .range(from, from + pageSize - 1)

    if (error) throw error
    if (data.length === 0) break

    for (const row of data) {
      const id = String(row.member_id)
      counts[id] = (counts[id] ?? 0) + 1
      recordedDates.add(row.date)
      if (firstPresentDates[id] === undefined) firstPresentDates[id] = row.date
      if (!presentDatesByMember[id]) presentDatesByMember[id] = []
      presentDatesByMember[id].push(row.date)
    }

    if (data.length < pageSize) break
    from += data.length
  }

  return {
    counts,
    recordedDates: [...recordedDates].sort(),
    firstPresentDates,
    presentDatesByMember,
  }
}

export async function getFirstPresentDates() {
  const { firstPresentDates } = await getAttendanceSummary()
  return firstPresentDates
}

export async function setAttendance(memberId, date, present) {
  if (present) {
    const { error } = await supabase
      .from('attendance')
      .upsert(
        { member_id: Number(memberId), date, present: true },
        { onConflict: 'member_id,date' },
      )
    if (error) throw new Error(SAVE_ERROR)
    return
  }

  const { error } = await supabase
    .from('attendance')
    .delete()
    .eq('member_id', Number(memberId))
    .eq('date', date)

  if (error) throw new Error(SAVE_ERROR)
}

export async function createMember(rawName) {
  const name = collapseSpaces(rawName)
  if (!name) throw new Error('الاسم مطلوب')

  const { data: last, error: lastError } = await supabase
    .from('members')
    .select('sort_order')
    .order('sort_order', { ascending: false, nullsFirst: false })
    .limit(1)
    .maybeSingle()

  if (lastError) throw new Error(SAVE_ERROR)

  const sortOrder = (last?.sort_order ?? 0) + 1
  const { data, error } = await supabase
    .from('members')
    .insert({ name, sort_order: sortOrder, active: true })
    .select(MEMBER_COLUMNS)
    .single()

  if (error) throw new Error(SAVE_ERROR)
  return mapMember(data, 0)
}

export async function renameMember(memberId, rawName) {
  const name = collapseSpaces(rawName)
  if (!name) throw new Error('الاسم مطلوب')

  const { data, error } = await supabase
    .from('members')
    .update({ name })
    .eq('id', Number(memberId))
    .select(MEMBER_COLUMNS)
    .single()

  if (error) throw new Error(SAVE_ERROR)
  return mapMember(data, 0)
}

export async function setMemberActive(memberId, active) {
  const { data, error } = await supabase
    .from('members')
    .update({ active })
    .eq('id', Number(memberId))
    .select(MEMBER_COLUMNS)
    .single()

  if (error) throw new Error(SAVE_ERROR)
  return mapMember(data, 0)
}

export async function setMemberRewardClaimed(memberId, claimed) {
  const { data, error } = await supabase
    .from('members')
    .update({ reward_claimed: claimed })
    .eq('id', Number(memberId))
    .select(MEMBER_COLUMNS)
    .single()

  // Backward compatible with schemas that don't have reward_claimed yet.
  if (error) {
    const fallback = await supabase
      .from('members')
      .select(LEGACY_MEMBER_COLUMNS)
      .eq('id', Number(memberId))
      .single()
    if (fallback.error) throw new Error(SAVE_ERROR)
    return { ...mapMember(fallback.data, 0), rewardClaimed: claimed }
  }

  return mapMember(data, 0)
}

export async function deleteMember(memberId) {
  const { error } = await supabase
    .from('members')
    .delete()
    .eq('id', Number(memberId))

  if (error) throw new Error(SAVE_ERROR)
}

export function hasLegacyAttendance() {
  try {
    const raw = localStorage.getItem(LEGACY_ATTENDANCE_KEY)
    if (!raw) return false
    const attendance = JSON.parse(raw)
    return Object.keys(attendance).length > 0
  } catch {
    return false
  }
}

export async function migrateLegacyAttendance(members) {
  let oldMembers
  let attendance
  try {
    oldMembers = JSON.parse(localStorage.getItem(LEGACY_MEMBERS_KEY) ?? '[]')
    attendance = JSON.parse(localStorage.getItem(LEGACY_ATTENDANCE_KEY) ?? '{}')
  } catch {
    return false
  }

  if (!Array.isArray(oldMembers) || oldMembers.length === 0) return false

  const nameById = new Map(oldMembers.map((m) => [String(m.id), m.name]))
  const idByName = new Map()
  for (const member of members) {
    const key = normalizeArabic(member.name)
    if (!idByName.has(key)) idByName.set(key, member.id)
  }

  for (const [date, ids] of Object.entries(attendance)) {
    for (const id of ids) {
      const name = nameById.get(String(id))
      if (!name) continue
      const newId = idByName.get(normalizeArabic(name))
      if (!newId) continue
      await setAttendance(newId, date, true)
    }
  }

  localStorage.removeItem(LEGACY_ATTENDANCE_KEY)
  localStorage.removeItem(LEGACY_MEMBERS_KEY)
  return true
}
