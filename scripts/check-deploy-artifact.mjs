import { readdir, readFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const environments = {
  qa: {
    expected: 'https://qaapi.rozbirka.pro',
    forbidden: 'https://api.rozbirka.pro',
    success: 'QA API origin verified',
    missing: 'QA API origin was not found',
    forbiddenMessage: 'production API origin',
  },
  production: {
    expected: 'https://rozbirka.pro',
    forbidden: 'https://qaapi.rozbirka.pro',
    success: 'Production API origin verified',
    missing: 'Production API origin was not found',
    forbiddenMessage: 'QA API origin',
  },
}

const environment = process.argv[2]
const contract = environments[environment]

if (!contract) {
  throw new Error('Usage: check-deploy-artifact.mjs <qa|production>')
}

const dist = resolve('dist')
const files = await readdir(dist, { recursive: true, withFileTypes: true })
const deployFiles = files.filter((entry) => entry.isFile())

const available = new Set(
  deployFiles.map((file) => resolve(file.parentPath ?? file.path, file.name)),
)
let expectedFound = false
const forbiddenFiles = []

for (const file of deployFiles) {
  const parentPath = file.parentPath ?? file.path
  const path = resolve(parentPath, file.name)
  const contents = await readFile(path)

  // Vite emits relative imports plus a preload list of JS and CSS paths.
  // Check all chunks, including transitive imports outside the initial HTML.
  if (/\.(?:js|html)$/.test(path)) {
    const references = contents
      .toString()
      .matchAll(/["'`](?:\/?assets\/|\.\/)([\w.-]+\.(?:js|css))["'`]/g)
    for (const [, name] of references) {
      if (!available.has(resolve(dist, 'assets', name)))
        throw new Error(`Missing asset ${name} referenced by ${file.name}`)
    }
  }
  // The landing origin alone does not establish the API target.
  // Verify the actual Vite API setting rather than any matching site URL.
  if (environment === 'production') {
    if (
      path.endsWith('.js') &&
      /\bVITE_API_URL["']?\s*:\s*["'`]https:\/\/rozbirka\.pro["'`]/.test(
        contents.toString(),
      )
    )
      expectedFound = true
  } else if (contents.includes(contract.expected)) expectedFound = true
  if (
    environment === 'production' &&
    contents.includes('https://api.rozbirka.pro')
  )
    throw new Error(
      'Production client must use rozbirka.pro for both /auth and /api/v1',
    )
  if (contents.includes(contract.forbidden)) forbiddenFiles.push(path)
}

if (forbiddenFiles.length > 0) {
  throw new Error(
    `Refusing ${environment} deployment: ${contract.forbiddenMessage} found in ${forbiddenFiles.join(', ')}`,
  )
}

if (!expectedFound) {
  throw new Error(`Refusing ${environment} deployment: ${contract.missing}`)
}

console.log(`${contract.success}: ${contract.expected}`)
