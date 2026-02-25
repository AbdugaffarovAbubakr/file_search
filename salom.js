const fs = require('fs');
const path = require('path');

function parseBool(value) {
  if (!value) return false;
  const v = value.trim().toLowerCase();
  return v === '1' || v === 'true' || v === 'yes';
}

function loadEnvFile(envPath) {
  if (!fs.existsSync(envPath)) return {};
  const content = fs.readFileSync(envPath, 'utf8');
  const env = {};

  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    const cleaned = trimmed.startsWith('export ') ? trimmed.slice(7).trim() : trimmed;
    const eq = cleaned.indexOf('=');
    if (eq === -1) continue;

    const key = cleaned.slice(0, eq).trim();
    let val = cleaned.slice(eq + 1).trim();

    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }

    env[key] = val;
  }

  return env;
}

function parseArgs(argv) {
  const positional = [];
  let recursive;

  for (const arg of argv) {
    if (arg === '--recursive') {
      recursive = true;
    } else if (arg === '--no-recursive') {
      recursive = false;
    } else {
      positional.push(arg);
    }
  }

  return {
    dir: positional[0] ? path.resolve(positional[0]) : undefined,
    output: positional[1] ? path.resolve(positional[1]) : undefined,
    recursive,
  };
}

async function listNames(dir, root, recursive, out) {
  const entries = await fs.promises.readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    const relPath = path.relative(root, fullPath);
    out.push(relPath);
    if (recursive && entry.isDirectory()) {
      await listNames(fullPath, root, recursive, out);
    }
  }
}

(async () => {
  try {
    const env = loadEnvFile(path.join(process.cwd(), '.env'));

    const opts = {
      dir: process.cwd(),
      output: path.join(process.cwd(), 'txt.json'),
      recursive: false,
    };

    if (env.FOLDER_PATH) opts.dir = path.resolve(env.FOLDER_PATH);
    if (env.OUTPUT_FILE) opts.output = path.resolve(env.OUTPUT_FILE);
    if (env.RECURSIVE) opts.recursive = parseBool(env.RECURSIVE);

    const cli = parseArgs(process.argv.slice(2));
    if (cli.dir !== undefined) opts.dir = cli.dir;
    if (cli.output !== undefined) opts.output = cli.output;
    if (cli.recursive !== undefined) opts.recursive = cli.recursive;

    const items = [];
    await listNames(opts.dir, opts.dir, opts.recursive, items);
    await fs.promises.writeFile(opts.output, JSON.stringify(items, null, 2), 'utf8');
    console.log(`Wrote ${items.length} item(s) to ${opts.output}`);
  } catch (err) {
    console.error('Error:', err.message);
    process.exit(1);
  }
})();
