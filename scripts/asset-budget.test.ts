import { execFile } from 'node:child_process'
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { promisify } from 'node:util'
import { afterEach, describe, expect, it } from 'vitest'

const execFileAsync = promisify(execFile)
const checker = path.resolve('scripts/check-asset-budget.mjs')
const workspaces: string[] = []

afterEach(async () => {
  await Promise.all(
    workspaces
      .splice(0)
      .map((workspace) => rm(workspace, { recursive: true, force: true })),
  )
})

const workspaceWithChunk = async (
  bytes: number,
  options: {
    missingRoute?: string
    preloadRoute?: string
    staticImportRoute?: string
    minifiedNamedImportRoute?: string
    staticBareImport?: string
  } = {},
) => {
  const workspace = await mkdtemp(path.join(tmpdir(), 'rozbirka-budget-'))
  workspaces.push(workspace)
  await mkdir(path.join(workspace, 'dist', 'assets'), { recursive: true })
  const routeChunks = {
    team: 'TeamScreen-fixture.js',
    reports: 'ReportsScreen-fixture.js',
    business: 'business-settings-screen-fixture.js',
  }
  const preloadedRoute = options.preloadRoute
    ? routeChunks[options.preloadRoute as keyof typeof routeChunks]
    : null
  const entryImports = [
    options.staticImportRoute
      ? `import './${routeChunks[options.staticImportRoute as keyof typeof routeChunks]}'`
      : '',
    options.minifiedNamedImportRoute
      ? `import{screen as s}from'./${routeChunks[options.minifiedNamedImportRoute as keyof typeof routeChunks]}'`
      : '',
    options.staticBareImport ? `import '${options.staticBareImport}'` : '',
  ].filter(Boolean)
  await writeFile(
    path.join(workspace, 'dist', 'index.html'),
    `<main></main><script type="module" src="/assets/cabinet.js"></script>${
      preloadedRoute
        ? `<link rel="modulepreload" href="/assets/${preloadedRoute}">`
        : ''
    }`,
  )
  await writeFile(
    path.join(workspace, 'dist', 'assets', 'cabinet.js'),
    entryImports.length > 0 ? entryImports.join('\n') : Buffer.alloc(bytes),
  )
  await Promise.all(
    Object.entries(routeChunks)
      .filter(([route]) => route !== options.missingRoute)
      .map(([, filename]) =>
        writeFile(path.join(workspace, 'dist', 'assets', filename), 'export{}'),
      ),
  )
  return workspace
}

const expectBudgetFailure = async (workspace: string, message: string) => {
  let stderr = ''
  try {
    await execFileAsync(process.execPath, [checker], { cwd: workspace })
  } catch (error: unknown) {
    if (
      error !== null &&
      typeof error === 'object' &&
      'stderr' in error &&
      typeof error.stderr === 'string'
    ) {
      stderr = error.stderr
    }
  }

  expect(stderr).toContain(message)
}

describe('production asset budget', () => {
  it('accepts a JavaScript route chunk at the 350 KiB boundary', async () => {
    const workspace = await workspaceWithChunk(350 * 1024)

    await expect(
      execFileAsync(process.execPath, [checker], { cwd: workspace }),
    ).resolves.toMatchObject({ stderr: '' })
  })

  it('rejects a JavaScript route chunk above 350 KiB', async () => {
    const workspace = await workspaceWithChunk(350 * 1024 + 1)

    await expectBudgetFailure(workspace, 'exceeds 350 KiB JavaScript budget')
  })

  it('requires every released access screen to remain a separate route chunk', async () => {
    const workspace = await workspaceWithChunk(1, { missingRoute: 'team' })

    await expectBudgetFailure(
      workspace,
      'missing lazy route chunk for released screen: team',
    )
  })

  it('rejects a released access route chunk preloaded by an HTML entry', async () => {
    const workspace = await workspaceWithChunk(1, { preloadRoute: 'reports' })

    await expectBudgetFailure(
      workspace,
      'released route chunk must stay lazy: ReportsScreen-fixture.js',
    )
  })

  it('rejects a released route chunk reached through the static entry import graph', async () => {
    const workspace = await workspaceWithChunk(1, {
      staticImportRoute: 'business',
    })

    await expectBudgetFailure(
      workspace,
      'released route chunk must stay lazy: business-settings-screen-fixture.js',
    )
  })

  it('follows minified named imports in the static entry graph', async () => {
    const workspace = await workspaceWithChunk(1, {
      minifiedNamedImportRoute: 'team',
    })

    await expectBudgetFailure(
      workspace,
      'released route chunk must stay lazy: TeamScreen-fixture.js',
    )
  })

  it('counts only the largest landing language document toward the critical budget', async () => {
    const workspace = await workspaceWithChunk(1)
    const landing = Buffer.alloc(1.2 * 1024 * 1024)
    for (const locale of ['en', 'pl']) {
      await mkdir(path.join(workspace, 'dist', locale))
      await writeFile(
        path.join(workspace, 'dist', locale, 'index.html'),
        landing,
      )
    }
    await writeFile(path.join(workspace, 'dist', 'index.html'), landing)

    const { stdout } = await execFileAsync(process.execPath, [checker], {
      cwd: workspace,
    })
    const documents = stdout
      .split('\n')
      .filter((line) => /(?:^|\/)index\.html /.test(line))
    expect(documents).toHaveLength(1)
    expect(stdout).toMatch(/critical-total 1258\d{3}\n/)
  })

  it('budgets the heaviest public document including its lazy legal text', async () => {
    const workspace = await workspaceWithChunk(1)
    const dist = path.join(workspace, 'dist')
    await mkdir(path.join(dist, 'terms'))
    await writeFile(path.join(dist, 'terms/index.html'), Buffer.alloc(500))
    await writeFile(
      path.join(dist, 'assets/terms-fixture.js'),
      Buffer.alloc(800),
    )
    await writeFile(path.join(dist, 'index.html'), Buffer.alloc(1000))
    const { stdout } = await execFileAsync(process.execPath, [checker], {
      cwd: workspace,
    })
    expect(stdout).toContain('terms/index.html 500')
    expect(stdout).toContain('assets/terms-fixture.js 800')
    expect(stdout).not.toContain('index.html 1000')
  })

  it('ignores bare imports that are not emitted JavaScript files', async () => {
    const workspace = await workspaceWithChunk(1, {
      staticBareImport: 'react-router/dom',
    })

    await expect(
      execFileAsync(process.execPath, [checker], { cwd: workspace }),
    ).resolves.toMatchObject({ stderr: '' })
  })
})
