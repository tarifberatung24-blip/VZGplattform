import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, extname, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const ignoredDirectories = new Set(['.git', '.next', 'node_modules'])
const sourceExtensions = new Set(['.ts', '.tsx'])
const sourceFiles = []

function walk(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const absolutePath = join(directory, entry.name)
    if (entry.isSymbolicLink()) continue
    if (entry.isDirectory()) {
      if (!ignoredDirectories.has(entry.name)) walk(absolutePath)
      continue
    }
    if (!entry.isFile() || !sourceExtensions.has(extname(entry.name))) continue
    if (entry.name.endsWith('.test.ts')) continue
    sourceFiles.push(absolutePath)
  }
}

function lineCount(contents) {
  if (!contents.length) return 0
  const breaks = contents.match(/\r\n|\n|\r/g)?.length ?? 0
  return breaks + (/(?:\r\n|\n|\r)$/.test(contents) ? 0 : 1)
}

function skipTrivia(source, start) {
  let index = start
  while (index < source.length) {
    if (/\s/.test(source[index])) {
      index += 1
    } else if (source.startsWith('//', index)) {
      const end = source.indexOf('\n', index + 2)
      index = end === -1 ? source.length : end + 1
    } else if (source.startsWith('/*', index)) {
      const end = source.indexOf('*/', index + 2)
      index = end === -1 ? source.length : end + 2
    } else {
      break
    }
  }
  return index
}

function readString(source, start) {
  const quote = source[start]
  let value = ''
  let index = start + 1
  while (index < source.length) {
    const character = source[index]
    if (character === quote) return { value, end: index + 1 }
    if (character === '\\' && index + 1 < source.length) {
      value += source[index + 1]
      index += 2
    } else {
      value += character
      index += 1
    }
  }
  return null
}

function skipTemplate(source, start) {
  let index = start + 1
  while (index < source.length) {
    if (source[index] === '\\') index += 2
    else if (source[index] === '`') return index + 1
    else index += 1
  }
  return source.length
}

function readIdentifier(source, start) {
  let end = start + 1
  while (/[\w$]/.test(source[end] ?? '')) end += 1
  return { value: source.slice(start, end), end }
}

function findFromSpecifier(source, start) {
  let index = start
  let depth = 0
  let previousEnd = start
  const nextStatement = new Set(['import', 'export', 'const', 'let', 'var', 'function', 'class', 'interface', 'type'])

  while (index < source.length) {
    index = skipTrivia(source, index)
    const character = source[index]
    if (!character || (character === ';' && depth === 0)) return null
    if (character === '"' || character === "'") {
      const literal = readString(source, index)
      if (!literal) return null
      index = literal.end
      previousEnd = index
      continue
    }
    if (character === '`') {
      index = skipTemplate(source, index)
      previousEnd = index
      continue
    }
    if ('{[('.includes(character)) depth += 1
    if ('}])'.includes(character)) depth = Math.max(0, depth - 1)
    if (/[A-Za-z_$]/.test(character)) {
      const token = readIdentifier(source, index)
      const crossedLine = /\r|\n/.test(source.slice(previousEnd, index))
      if (depth === 0 && crossedLine && nextStatement.has(token.value)) return null
      if (token.value === 'from') {
        const literalStart = skipTrivia(source, token.end)
        if (source[literalStart] === '"' || source[literalStart] === "'") return readString(source, literalStart)
      }
      index = token.end
    } else {
      index += 1
    }
    previousEnd = index
  }
  return null
}

function importsFrom(source) {
  const imports = []
  let index = 0
  while (index < source.length) {
    if (/\s/.test(source[index])) {
      index += 1
      continue
    }
    if (source.startsWith('//', index) || source.startsWith('/*', index)) {
      index = skipTrivia(source, index)
      continue
    }
    if (source[index] === '"' || source[index] === "'") {
      index = readString(source, index)?.end ?? source.length
      continue
    }
    if (source[index] === '`') {
      index = skipTemplate(source, index)
      continue
    }
    if (!/[A-Za-z_$]/.test(source[index])) {
      index += 1
      continue
    }

    const token = readIdentifier(source, index)
    const previous = source[index - 1]
    if ((token.value === 'import' || token.value === 'export') && previous !== '.') {
      const next = skipTrivia(source, token.end)
      if (token.value === 'import' && source[next] === '.') {
        index = token.end
        continue
      }
      let literal = null
      if (token.value === 'import' && source[next] === '(') {
        const argument = skipTrivia(source, next + 1)
        if (source[argument] === '"' || source[argument] === "'") literal = readString(source, argument)
      } else if (source[next] === '"' || source[next] === "'") {
        literal = readString(source, next)
      } else {
        literal = findFromSpecifier(source, next)
      }
      if (literal?.value) imports.push(literal.value)
    }
    index = token.end
  }
  return imports
}

function loadAliases() {
  const config = JSON.parse(readFileSync(join(root, 'tsconfig.json'), 'utf8'))
  const options = config.compilerOptions ?? {}
  const baseUrl = resolve(root, options.baseUrl ?? '.')
  return { baseUrl, paths: options.paths ?? {} }
}

function resolveImport(importer, specifier, aliases, knownFiles) {
  const bases = []
  if (specifier.startsWith('.')) {
    bases.push(resolve(dirname(importer), specifier))
  } else {
    for (const [pattern, targets] of Object.entries(aliases.paths)) {
      const wildcard = pattern.indexOf('*')
      let match = null
      if (wildcard === -1 && specifier === pattern) match = ''
      if (wildcard !== -1) {
        const prefix = pattern.slice(0, wildcard)
        const suffix = pattern.slice(wildcard + 1)
        if (specifier.startsWith(prefix) && specifier.endsWith(suffix)) {
          match = specifier.slice(prefix.length, specifier.length - suffix.length || undefined)
        }
      }
      if (match === null) continue
      for (const target of targets) bases.push(resolve(aliases.baseUrl, target.replace('*', match)))
    }
  }

  for (const base of bases) {
    const extension = extname(base)
    const candidates = extension
      ? [base, ...(extension === '.js' ? [`${base.slice(0, -3)}.ts`, `${base.slice(0, -3)}.tsx`] : [])]
      : [`${base}.ts`, `${base}.tsx`, join(base, 'index.ts'), join(base, 'index.tsx')]
    for (const candidate of candidates) {
      if (knownFiles.has(candidate)) return relative(root, candidate).split(sep).join('/')
    }
  }
  return null
}

function statusFor(lines) {
  if (lines < 400) return 'healthy'
  if (lines <= 500) return 'warning'
  return 'critical'
}

function shortNeighbors(paths) {
  const visible = paths.slice(0, 3).map((path) => `\`${path}\``)
  if (paths.length > visible.length) visible.push(`+${paths.length - visible.length}`)
  return visible.length ? visible.join(', ') : 'none'
}

walk(root)
sourceFiles.sort()
const knownFiles = new Set(sourceFiles)
const aliases = loadAliases()
const fileContent = new Map(sourceFiles.map((path) => [path, readFileSync(path, 'utf8')]))
const nodes = sourceFiles.map((absolutePath) => {
  const path = relative(root, absolutePath).split(sep).join('/')
  const folder = dirname(path).split(sep).join('/')
  const lines = lineCount(fileContent.get(absolutePath))
  return {
    id: path,
    path,
    folder: folder === '.' ? 'root' : folder,
    cluster: folder === '.' ? 'root' : folder.split('/')[0],
    lines,
    status: statusFor(lines),
  }
})
const nodeByAbsolutePath = new Map(sourceFiles.map((path, index) => [path, nodes[index]]))
const links = []
const linkIds = new Set()
for (const importer of sourceFiles) {
  const sourceNode = nodeByAbsolutePath.get(importer)
  for (const specifier of importsFrom(fileContent.get(importer))) {
    const targetPath = resolveImport(importer, specifier, aliases, knownFiles)
    if (!targetPath) continue
    const key = `${sourceNode.id}\0${targetPath}`
    if (linkIds.has(key)) continue
    linkIds.add(key)
    links.push({ source: sourceNode.id, target: targetPath, kind: 'import' })
  }
}

const incoming = new Map(nodes.map((node) => [node.id, []]))
const outgoing = new Map(nodes.map((node) => [node.id, []]))
for (const link of links) {
  outgoing.get(link.source).push(link.target)
  incoming.get(link.target).push(link.source)
}
for (const node of nodes) {
  node.inDegree = incoming.get(node.id).length
  node.outDegree = outgoing.get(node.id).length
}

const critical = nodes.filter((node) => node.status === 'critical').sort((a, b) => b.lines - a.lines)
const stats = {
  modules: nodes.length,
  links: links.length,
  criticalFiles: critical.length,
  warningFiles: nodes.filter((node) => node.status === 'warning').length,
  healthyFiles: nodes.filter((node) => node.status === 'healthy').length,
}
const graph = { generatedAt: new Date().toISOString(), stats, nodes, links }
const graphDirectory = join(root, 'public/code-map')
mkdirSync(graphDirectory, { recursive: true })
writeFileSync(join(graphDirectory, 'graph.json'), `${JSON.stringify(graph)}\n`)

const hubs = [...nodes]
  .filter((node) => node.inDegree > 0)
  .sort((a, b) => b.inDegree - a.inDegree || b.outDegree - a.outDegree || a.path.localeCompare(b.path))
  .slice(0, 10)
const foldersByCluster = new Map()
for (const node of nodes) {
  if (!foldersByCluster.has(node.cluster)) foldersByCluster.set(node.cluster, new Map())
  const folders = foldersByCluster.get(node.cluster)
  if (!folders.has(node.folder)) folders.set(node.folder, [])
  folders.get(node.folder).push(node)
}

const markdown = [
  '# Codebase Map',
  '',
  `Generated from TypeScript imports. Graph data: [public/code-map/graph.json](../public/code-map/graph.json).`,
  '',
  `Modules: **${stats.modules}** · Internal import links: **${stats.links}** · Critical (>500 lines): **${stats.criticalFiles}** · Warning (400–500): **${stats.warningFiles}**`,
  '',
  '## Top 10 Hubs',
  '',
  ...hubs.map((node) => `- \`${node.path}\` — in ${node.inDegree}: ${shortNeighbors(incoming.get(node.id))}; out ${node.outDegree}: ${shortNeighbors(outgoing.get(node.id))}`),
  '',
  '## Folders and Domains',
  '',
]
for (const [cluster, folders] of [...foldersByCluster].sort(([a], [b]) => a.localeCompare(b))) {
  const folderEntries = [...folders.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([folder, items]) => `\`${folder}\` ${items.length}`)
  const total = [...folders.values()].reduce((sum, items) => sum + items.length, 0)
  for (let index = 0; index < folderEntries.length; index += 6) {
    const chunk = folderEntries.slice(index, index + 6).join(' · ')
    markdown.push(`${index === 0 ? `- **${cluster}** (${total}): ` : '  '}${chunk}`)
  }
}
markdown.push('', '## Critical Files (>500 lines)', '')
if (critical.length) {
  markdown.push(...critical.map((node) => `- \`${node.path}\` — ${node.lines} lines`))
} else {
  markdown.push('- None')
}
const mapText = `${markdown.join('\n')}\n`
const mapLines = lineCount(mapText)
if (mapLines > 200) throw new Error(`Generated CODEBASE-MAP.md has ${mapLines} lines; maximum is 200.`)
writeFileSync(join(root, 'docs/CODEBASE-MAP.md'), mapText)

console.log(`Built code map: ${stats.modules} modules, ${stats.links} import links, ${stats.criticalFiles} critical files, ${mapLines} Markdown lines.`)