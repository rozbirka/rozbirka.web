// @vitest-environment node
import { execFile } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { promisify } from 'node:util'
import { describe, expect, it } from 'vitest'

const execFileAsync = promisify(execFile)
const repositoryRoot = resolve(import.meta.dirname, '..')
const healthScript = join(repositoryRoot, 'scripts/check-dependency-health.mjs')
const packageManifest = join(repositoryRoot, 'package.json')
const deployWorkflow = join(
  repositoryRoot,
  '.github/workflows/deploy-node-static-template.yml',
)

it('requires a healthy dependency tree', async () => {
  const { stdout } = await execFileAsync(process.execPath, [healthScript], {
    cwd: repositoryRoot,
  })

  expect(stdout).toContain('Dependency tree is healthy')
})

it('pins the lockfile npm version in every CI install job', async () => {
  const manifest: unknown = JSON.parse(await readFile(packageManifest, 'utf8'))
  const workflow = await readFile(deployWorkflow, 'utf8')
  const npmPins = workflow.match(/npm install --global npm@11\.16\.0/g) ?? []
  const cleanInstalls = workflow.match(/\bnpm ci\b/g) ?? []

  expect(manifest).toMatchObject({ packageManager: 'npm@11.16.0' })
  expect(cleanInstalls.length).toBeGreaterThan(0)
  expect(npmPins).toHaveLength(cleanInstalls.length)
})

describe('dependency report validation', () => {
  it.each([
    'invalid: typescript@6.0.3 /repo/node_modules/typescript',
    'missing: example@1.0.0, required by app@1.0.0',
  ])('rejects an npm dependency problem: %s', async (problem) => {
    const { validateDependencyReport } =
      await import('./check-dependency-health.mjs')
    expect(() =>
      validateDependencyReport({ dependencies: {}, problems: [problem] }),
    ).toThrow(problem)
  })

  it('rejects a report with no dependency tree', async () => {
    const { validateDependencyReport } =
      await import('./check-dependency-health.mjs')
    expect(() => validateDependencyReport({})).toThrow('dependency tree')
  })
})

describe('npm CLI invocation', () => {
  it('uses Node to execute the npm CLI JavaScript path on Windows', async () => {
    const { resolveNpmLsInvocation } =
      await import('./check-dependency-health.mjs')

    expect(
      resolveNpmLsInvocation({
        nodeExecPath: 'C:\\Program Files\\nodejs\\node.exe',
        npmExecPath:
          'C:\\Program Files\\nodejs\\node_modules\\npm\\bin\\npm-cli.js',
      }),
    ).toEqual({
      file: 'C:\\Program Files\\nodejs\\node.exe',
      arguments: [
        'C:\\Program Files\\nodejs\\node_modules\\npm\\bin\\npm-cli.js',
        'ls',
        '--json',
        '--all',
      ],
    })
  })

  it('fails actionably when npm_execpath is unavailable', async () => {
    const { resolveNpmLsInvocation } =
      await import('./check-dependency-health.mjs')

    expect(() =>
      resolveNpmLsInvocation({
        nodeExecPath: process.execPath,
        npmExecPath: undefined,
      }),
    ).toThrow('Run this check through npm run deps:check')
  })
})
