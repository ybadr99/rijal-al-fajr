import { todayCairo } from './dates'

export function getJoinDate(member, firstPresentDates = {}) {
  const candidates = []
  const createdAt = member.createdAt ?? member.created_at
  if (createdAt) {
    const timestamp = Date.parse(createdAt)
    if (!Number.isNaN(timestamp)) {
      candidates.push(todayCairo(new Date(timestamp)))
    }
  }
  const firstPresent = firstPresentDates[member.id]
  if (firstPresent) candidates.push(firstPresent)
  return candidates.length > 0 ? candidates.sort()[0] : null
}

export function getRegistrationDate(member, firstPresentDates = {}) {
  const createdAt = member.createdAt ?? member.created_at
  if (createdAt) {
    const timestamp = Date.parse(createdAt)
    if (!Number.isNaN(timestamp)) return todayCairo(new Date(timestamp))
  }
  return firstPresentDates[member.id] ?? null
}

export function getAbsenceCounts(
  members,
  recordedDates = [],
  presentDatesByMember = {},
  firstPresentDates = {},
) {
  const absences = {}
  for (const member of members) {
    const id = String(member.id)
    const startDate = getRegistrationDate(member, firstPresentDates)
    const eligibleDates = startDate
      ? recordedDates.filter((date) => date >= startDate).length
      : recordedDates.length
    const presentDates = presentDatesByMember[id] ?? []
    const presentDays = startDate
      ? presentDates.filter((date) => date >= startDate).length
      : presentDates.length
    absences[id] = Math.max(0, eligibleDates - presentDays)
  }
  return absences
}
