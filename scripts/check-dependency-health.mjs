import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

const execFileAsync = promisify(execFile)

export function validateDependencyReport(report) {
  if (!report?.dependencies || typeof report.dependencies !== 'object') {
    throw new Error('npm ls did not return a dependency tree')
  }
  if (report.problems?.length) {
    throw new Error(
      `Unexpected npm dependency problems: ${report.problems.join('; ')}`,
    )
  }
}

export function resolveNpmLsInvocation(options = {}) {
  const nodeExecPath = options.nodeExecPath ?? process.execPath
  const npmExecPath = Object.hasOwn(options, 'npmExecPath')
    ? options.npmExecPath
    : process.env.npm_execpath
  if (!npmExecPath) {
    throw new Error(
      'npm_execpath is unavailable. Run this check through npm run deps:check.',
    )
  }
  return {
    file: nodeExecPath,
    arguments: [npmExecPath, 'ls', '--json', '--all'],
  }
}

async function readDependencyReport() {
  const invocation = resolveNpmLsInvocation()
  const { stdout } = await execFileAsync(invocation.file, invocation.arguments)
  return JSON.parse(stdout)
}

async function main() {
  const report = await readDependencyReport()
  validateDependencyReport(report)
  console.log('Dependency tree is healthy')
}

if (process.argv[1] && import.meta.filename === process.argv[1]) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : error)
    process.exitCode = 1
  })
}
