import { readdirSync, readFileSync } from 'node:fs';
import { extname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const lineLimit = 500;
const ignoredDirectories = new Set([
  '.git',
  '.next',
  '.turbo',
  'build',
  'coverage',
  'dist',
  'node_modules',
  'out',
  'playwright-report',
  'test-results',
]);
const LEGACY_MAX_LINES = Object.freeze({
  'components/guide/case-workspace.tsx': 545,
  'components/inkasso/inkasso-wizard.tsx': 541,
  'components/marketing/letter-envelope.tsx': 533,
  'components/ui/sidebar.tsx': 726,
  'components/vollmacht/vollmacht-center.tsx': 683,
  'components/welcome-desk/standort-panel.tsx': 693,
  'lib/admin/ui-copy.ts': 578,
  'lib/horizon/agent-runs/repository.ts': 645,
  'lib/horizon/ai/operating-agents.ts': 586,
  'lib/horizon/business-consultant/health-score.ts': 534,
  'lib/horizon/business-consultant/service.ts': 612,
  'lib/ratgeber/topics-authorities.ts': 696,
  'lib/ratgeber/topics-everyday.ts': 555,
  'lib/scanner/vision.ts': 743,
  'scripts/steward/report.mjs': 542,
});
const codeExtensions = new Set([
  '.c',
  '.cc',
  '.cpp',
  '.cs',
  '.cts',
  '.cjs',
  '.h',
  '.hpp',
  '.java',
  '.js',
  '.jsx',
  '.kt',
  '.kts',
  '.less',
  '.mjs',
  '.mts',
  '.php',
  '.py',
  '.rb',
  '.rs',
  '.sass',
  '.scss',
  '.swift',
  '.svelte',
  '.ts',
  '.tsx',
  '.vue',
  '.go',
]);

function collectCodeFiles(directory) {
  const files = [];

  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isSymbolicLink()) continue;

    if (entry.isDirectory()) {
      if (!ignoredDirectories.has(entry.name)) files.push(...collectCodeFiles(path));
    } else if (
      entry.isFile() &&
      codeExtensions.has(extname(entry.name).toLowerCase()) &&
      !entry.name.endsWith('.test.ts')
    ) {
      files.push(path);
    }
  }

  return files;
}

function countLines(path) {
  const contents = readFileSync(path, 'utf8');
  if (contents.length === 0) return 0;

  const breaks = contents.match(/\r\n|\n|\r/g)?.length ?? 0;
  const endsWithLineBreak = /(?:\r\n|\n|\r)$/.test(contents);
  return breaks + (endsWithLineBreak ? 0 : 1);
}

const files = collectCodeFiles(root);
const violations = files
  .map((path) => {
    const relativePath = relative(root, path).split(sep).join('/');
    return {
      path,
      relativePath,
      lines: countLines(path),
      limit: LEGACY_MAX_LINES[relativePath] ?? lineLimit,
    };
  })
  .filter(({ lines, limit }) => lines > limit)
  .sort((left, right) => left.path.localeCompare(right.path));

if (violations.length === 0) {
  console.log(`Architecture check passed: ${files.length} code files meet their line limits.`);
} else {
  console.error(`Architecture check failed: ${violations.length} code files exceed their line limits:`);
  for (const { relativePath, lines, limit } of violations) {
    console.error(`${lines}\t${relativePath}\t(limit ${limit})`);
  }
  process.exitCode = 1;
}