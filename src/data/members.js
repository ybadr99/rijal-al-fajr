import raw from './members.txt?raw'

const names = raw
  .split(/\r?\n/)
  .map((line) => line.trim())
  .filter((line) => line.length > 0)

export const members = names.map((name, index) => ({
  id: String(index + 1),
  name,
}))
