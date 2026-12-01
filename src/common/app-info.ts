import { readFileSync } from 'fs';
import { join } from 'path';

/**
 * Reads the version from package.json so it is defined in exactly one place.
 * The relative path is the same from src/common (dev) and dist/common (build).
 */
function readVersion(): string {
  try {
    const packageJson = JSON.parse(
      readFileSync(join(__dirname, '..', '..', 'package.json'), 'utf8'),
    ) as { version?: string };
    return packageJson.version ?? 'unknown';
  } catch {
    // package.json is not shipped in every deployment layout; the version is informational only
    return 'unknown';
  }
}

export const APP_VERSION = readVersion();
