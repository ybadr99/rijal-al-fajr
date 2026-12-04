import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createClient } from '@supabase/supabase-js'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

function loadEnvFile() {
  const env = {}
  try {
    const raw = readFileSync(join(root, '.env.local'), 'utf8')
    for (const line of raw.split(/\r?\n/)) {
      const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
      if (match) env[match[1]] = match[2].replace(/^["']|["']$/g, '')
    }
  } catch {
    // .env.local is optional if the values are exported in the shell
  }
  return env
}

const env = loadEnvFile()
const supabaseUrl =
  env.VITE_SUPABASE_URL ||
  env.SUPABASE_URL ||
  process.env.VITE_SUPABASE_URL ||
  process.env.SUPABASE_URL
const supabaseAnonKey =
  env.VITE_SUPABASE_ANON_KEY ||
  env.SUPABASE_ANON_KEY ||
  process.env.VITE_SUPABASE_ANON_KEY ||
  process.env.SUPABASE_ANON_KEY

if (!supabaseUrl || !supabaseAnonKey) {
  console.error(
    'إعدادات Supabase غير موجودة. أضف VITE_SUPABASE_URL و VITE_SUPABASE_ANON_KEY إلى ملف .env.local',
  )
  process.exit(1)
}

const names = readFileSync(join(root, 'src/data/members.txt'), 'utf8')
  .split(/\r?\n/)
  .map((line) => line.trim())
  .filter((line) => line.length > 0)

const supabase = createClient(supabaseUrl, supabaseAnonKey)

const { count, error: countError } = await supabase
  .from('members')
  .select('id', { count: 'exact', head: true })

if (countError) {
  console.error('تعذر قراءة جدول الأعضاء:', countError.message)
  process.exit(1)
}

if (count > 0) {
  console.log(`جدول الأعضاء يحتوي بالفعل على ${count} عضو، تم تخطي الإضافة.`)
  process.exit(0)
}

const rows = names.map((name, index) => ({
  name,
  sort_order: index + 1,
}))

const { error } = await supabase.from('members').insert(rows)

if (error) {
  console.error('تعذر إضافة الأعضاء:', error.message)
  process.exit(1)
}

console.log(`تمت إضافة ${rows.length} عضوًا بنجاح.`)
