import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

// The Vitest config is the only thing that keeps the integration files from running in parallel.
// They share one PostgreSQL database and every test truncates it, so parallel files delete each
// other's rows mid-test. In CI that showed up as a different failing test on every run
// (ADR 0011). These tests read the config as text: importing it would run the SWC plugin.
const config = readFileSync(path.join(process.cwd(), 'vitest.config.mts'), 'utf8');

describe('vitest.config.mts', () => {
  it('runs the integration files one at a time, because they share one database', () => {
    expect(config).toMatch(/name: 'integration'[\s\S]*?fileParallelism: false/);
  });

  it('keeps the integration files out of the parallel unit project', () => {
    expect(config).toMatch(/name: 'unit'[\s\S]*?exclude: \[[^\]]*INTEGRATION/);
  });
});
