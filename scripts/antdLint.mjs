// Runs `antd lint` on the renderer and fails when it reports anything, such
// as deprecated antd usage. The antd CLI reports issues but always exits 0.
import { spawnSync } from 'node:child_process';
import { relative } from 'node:path';

// One command string: npm puts node_modules/.bin on the PATH, and a shell
// finds antd.cmd on Windows.
const result = spawnSync('antd lint src/renderer --format json', {
  encoding: 'utf8',
  shell: true
});

if (result.status !== 0 || !result.stdout) {
  process.stderr.write(result.stderr || 'antd lint failed to run.\n');
  process.exit(result.status || 1);
}

const { issues, skippedFiles } = JSON.parse(result.stdout);

// A file antd couldn't read or parse wasn't checked, so it fails too.
for (const { file, reason, message } of skippedFiles) {
  console.error(
    `${relative(process.cwd(), file)} [skipped: ${reason}] ${message}`
  );
}
for (const { file, line, rule, message } of issues) {
  console.error(
    `${relative(process.cwd(), file)}:${line} [${rule}] ${message}`
  );
}

if (issues.length > 0 || skippedFiles.length > 0) {
  console.error(
    `\n${issues.length} antd lint issue(s), ${skippedFiles.length} skipped file(s).`
  );
  process.exit(1);
}
console.log('antd lint: no issues.');
