import { randomUUID } from 'node:crypto'
import { mkdir, writeFile, unlink } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { fail } from './auth.js'

export const directory = fileURLToPath(new URL('../uploads/', import.meta.url))

export async function storePhoto({ buffer }) {
  let extension
  if (buffer.subarray(0, 3).toString('hex') === 'ffd8ff') extension = 'jpg'
  if (buffer.subarray(0, 8).toString('hex') === '89504e470d0a1a0a') extension = 'png'
  if (buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') extension = 'webp'
  if (!extension) fail(400, 'Please upload a JPEG, PNG or WebP photo.')
  await mkdir(directory, { recursive: true })
  const name = randomUUID() + '.' + extension
  const path = join(directory, name)
  await writeFile(path, buffer, { flag: 'wx' })
  return { url: '/uploads/' + name, remove: () => unlink(path) }
}
