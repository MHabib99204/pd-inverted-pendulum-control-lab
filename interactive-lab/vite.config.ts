import { readFile } from 'node:fs/promises';
import tailwindcss from '@tailwindcss/postcss';
import vinext from 'vinext';
import { defineConfig } from 'vite';

const SITE_CREATOR_PLACEHOLDER_DATABASE_ID =
  '00000000-0000-4000-8000-000000000000';

// macOS Seatbelt blocks FSEvents, so Codex previews need polling for HMR.
const isCodexSeatbeltSandbox = process.env.CODEX_SANDBOX === 'seatbelt';

function localBindingConfig({ d1, r2 }: { d1?: string; r2?: string }) {
  return {
    main: 'vinext/server/app-router-entry',
    compatibility_flags: ['nodejs_compat'],
    d1_databases: d1
      ? [
          {
            binding: d1,
            database_name: 'site-creator-d1',
            database_id: SITE_CREATOR_PLACEHOLDER_DATABASE_ID,
          },
        ]
      : [],
    r2_buckets: r2
      ? [
          {
            binding: r2,
            bucket_name: 'site-creator-r2',
          },
        ]
      : [],
  };
}

export default defineConfig(async () => {
  let hostingConfig: { d1?: string; r2?: string } | undefined;
  try {
    hostingConfig = JSON.parse(await readFile(new URL('./.openai/hosting.json', import.meta.url), 'utf8'));
  } catch (error) {
    // A fresh checkout has no publishing metadata. Other errors must stay visible.
    if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT')) throw error;
  }
  // Keep Wrangler and Miniflare state project-local. These are non-secret tool
  // settings; application environment belongs in ignored `.env*` files.
  process.env.WRANGLER_WRITE_LOGS ??= 'false';
  process.env.WRANGLER_LOG_PATH ??= '.wrangler/logs';
  process.env.MINIFLARE_REGISTRY_PATH ??= '.wrangler/registry';

  // Wrangler snapshots its log path while the Cloudflare plugin is imported.
  const hostingPlugins = [];
  if (hostingConfig) {
    const [{ cloudflare }, { sites }] = await Promise.all([
      import('@cloudflare/vite-plugin'), import('@openai/sites-vite-plugin'),
    ]);
    hostingPlugins.push(sites(), cloudflare({
      viteEnvironment: { name: 'rsc', childEnvironments: ['ssr'] },
      config: localBindingConfig(hostingConfig),
    }));
  }

  return {
    css: { postcss: { plugins: [tailwindcss()] } },
    server: isCodexSeatbeltSandbox
      ? { watch: { useFsEvents: false, usePolling: true } }
      : undefined,
    plugins: [
      vinext(),
      ...hostingPlugins,
    ],
  };
});

