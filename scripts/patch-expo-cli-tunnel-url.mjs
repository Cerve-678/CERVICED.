import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

const require = createRequire(import.meta.url);
const packagePath = require.resolve('@expo/cli/package.json');
const { version } = JSON.parse(readFileSync(packagePath, 'utf8'));

// Expo CLI 58.1.18 loses HTTPS when building tunnel URLs. Expo fixed this in
// https://github.com/expo/expo/pull/52750; remove this patch after upgrading.
if (version === '58.1.18') {
  const filePath = join(dirname(packagePath), 'build/src/start/server/UrlCreator.js');
  let source = readFileSync(filePath, 'utf8');

  const changes = [
    [
      `        return withDevMenuLaunchParams(this.constructUrl({
            ...options,
            scheme
        }));`,
      `        const url = this.constructUrl({
            ...options,
            scheme: scheme === 'exps' ? 'https' : (options?.forwarded?.protocol ?? 'http')
        });
        return withDevMenuLaunchParams(url.replace(/^http/, 'exp'));`,
    ],
    [
      `            protocol: options.scheme ?? 'http'
        };
    }
    getUrlComponents(options)`,
      `            protocol: parsed.protocol === 'https:' && (options.scheme == null || options.scheme === 'http') ? 'https' : (options.scheme ?? 'http')
        };
    }
    getUrlComponents(options)`,
    ],
  ];

  for (const [before, after] of changes) {
    if (source.includes(after)) continue;
    if (!source.includes(before)) {
      throw new Error(`Cannot safely patch Expo CLI ${version}: UrlCreator.js has changed`);
    }
    source = source.replace(before, after);
  }

  writeFileSync(filePath, source);
  console.log(`Patched Expo CLI ${version} tunnel URLs to preserve HTTPS`);
}
