#!/usr/bin/env node
// Checks the agent plugins and generates Codex custom agents from the Claude ones.
// node plugins/check.mjs          validate; fails if codex-agents/ is stale
// node plugins/check.mjs --write  regenerate codex-agents/*.toml
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const plugin = join(root, 'plugins/legalized');
const errors = [];
const json = (p) => JSON.parse(readFileSync(join(root, p), 'utf8'));
const frontmatter = (text) => {
  const m = text.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!m) return null;
  const fields = Object.fromEntries(m[1].split('\n').map((l) => [l.slice(0, l.indexOf(':')), l.slice(l.indexOf(':') + 1).trim()]));
  return { fields, body: m[2].trim() };
};

// Manifests and marketplaces
const claude = json('plugins/legalized/.claude-plugin/plugin.json');
const codex = json('plugins/legalized/.codex-plugin/plugin.json');
if (claude.version !== codex.version) errors.push(`plugin versions differ: claude ${claude.version}, codex ${codex.version}`);
if (claude.name !== codex.name) errors.push('plugin names differ');
json('plugins/legalized/.mcp.json');
for (const p of [codex.skills, codex.mcpServers]) if (!existsSync(join(plugin, p))) errors.push(`codex manifest path missing: ${p}`);
const cm = json('.claude-plugin/marketplace.json');
const xm = json('.agents/plugins/marketplace.json');
for (const src of [cm.plugins[0].source, xm.plugins[0].source.path]) if (!existsSync(join(root, src, '.claude-plugin/plugin.json'))) errors.push(`marketplace source missing: ${src}`);

// Skills: shared by both agents
const skills = readdirSync(join(plugin, 'skills'));
for (const s of skills) {
  const fm = frontmatter(readFileSync(join(plugin, 'skills', s, 'SKILL.md'), 'utf8'));
  if (!fm) { errors.push(`skills/${s}: no frontmatter`); continue; }
  if (fm.fields.name !== s) errors.push(`skills/${s}: name "${fm.fields.name}" does not match folder`);
  if (!fm.fields.description || fm.fields.description.length > 1024) errors.push(`skills/${s}: description missing or over 1024 chars`);
  const yaml = join(plugin, 'skills', s, 'agents/openai.yaml');
  if (!existsSync(yaml) || !readFileSync(yaml, 'utf8').includes(`$legalized:${s}`)) errors.push(`skills/${s}: agents/openai.yaml missing or does not name $legalized:${s}`);
}

// Commands must point at a real skill
for (const c of readdirSync(join(plugin, 'commands'))) {
  const text = readFileSync(join(plugin, 'commands', c), 'utf8');
  const used = [...text.matchAll(/`([a-z0-9-]+)` skill/g)].map((m) => m[1]);
  if (!used.length) errors.push(`commands/${c}: names no skill`);
  for (const u of used) if (!skills.includes(u)) errors.push(`commands/${c}: unknown skill ${u}`);
}

// Agents: Claude markdown is the source, Codex TOML is generated
const write = process.argv.includes('--write');
for (const a of readdirSync(join(plugin, 'agents'))) {
  const fm = frontmatter(readFileSync(join(plugin, 'agents', a), 'utf8'));
  const name = a.replace(/\.md$/, '');
  if (!fm || fm.fields.name !== name || !fm.fields.description) { errors.push(`agents/${a}: bad frontmatter`); continue; }
  if (fm.body.includes("'''")) { errors.push(`agents/${a}: body contains ''' which TOML literal strings cannot hold`); continue; }
  const toml = `# Generated from agents/${a} by plugins/check.mjs --write. Do not edit.\nname = ${JSON.stringify(name)}\ndescription = ${JSON.stringify(fm.fields.description)}\ndeveloper_instructions = '''\n${fm.body}\n'''\n`;
  const out = join(plugin, 'codex-agents', `${name}.toml`);
  if (write) writeFileSync(out, toml);
  else if (!existsSync(out) || readFileSync(out, 'utf8') !== toml) errors.push(`codex-agents/${name}.toml is stale: run node plugins/check.mjs --write`);
}

if (errors.length) {
  console.error(errors.map((e) => `✗ ${e}`).join('\n'));
  process.exit(1);
}
console.log(`✓ plugins ok: ${skills.length} skills, ${readdirSync(join(plugin, 'commands')).length} commands, ${readdirSync(join(plugin, 'agents')).length} agents`);
