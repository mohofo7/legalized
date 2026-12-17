import { execSync } from 'node:child_process';
import { join } from 'node:path';

// Build dist/ once for all test files (they run in parallel).
export default function setup() {
  execSync('node build.mjs', { cwd: join(__dirname, '..') });
}
