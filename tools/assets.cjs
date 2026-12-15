'use strict';

const os = require('node:os');
const path = require('node:path');
const snapshots = require('../skills/yhostack/references/.upstream/sources.json');

const skills = [
  'discover', 'prototype', 'verify', 'init', 'task', 'knowledge', 'architecture',
  'skill-discovery', 'check-health',
];
const roles = ['implementer', 'researcher', 'reviewer'];

const references = ['readme.md', 'routes.md', '.upstream/sources.json'];
const upstreamFiles = Object.values(snapshots).flatMap(snapshot => Object.keys(snapshot.files));

function resolveRoot(platform, scope = 'project', rootArg) {
  if (!['claude', 'omp', 'codex'].includes(platform)) throw new Error(`Unsupported platform: ${platform}`);
  if (!['project', 'user'].includes(scope)) throw new Error(`Unsupported scope: ${scope}`);
  if (rootArg) return path.resolve(rootArg);
  if (scope === 'project') return process.cwd();
  if (platform === 'claude') return path.resolve(process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude'));
  if (platform === 'codex') return path.resolve(os.homedir(), '.agents');
  const configRoot = process.env.PI_CONFIG_DIR || path.join(os.homedir(), '.omp');
  const profile = (process.env.OMP_PROFILE ?? process.env.PI_PROFILE ?? '').trim();
  if (profile && profile !== 'default') {
    if (!/^[a-zA-Z0-9_-]+$/.test(profile)) throw new Error(`Invalid OMP profile: ${profile}`);
    return path.resolve(configRoot, 'profiles', profile, 'agent');
  }
  return path.resolve(process.env.PI_CODING_AGENT_DIR || path.join(configRoot, 'agent'));
}

function getAssets(includeAgents = true, platform = 'claude', scope = 'project') {
  if (!['project', 'user'].includes(scope)) throw new Error(`Unsupported scope: ${scope}`);
  if (!['claude', 'omp', 'codex'].includes(platform)) throw new Error(`Unsupported platform: ${platform}`);
  const prefix = scope === 'user' ? '' : platform === 'codex' ? '.agents/' : `.${platform}/`;
  const asset = source => ({ source, destination: `${prefix}${source}` });
  const helper = platform === 'omp' ? 'yhostack' : 'skills/yhostack';
  return [
    asset('skills/yhostack/SKILL.md'),
    ...references.map(file => asset(`skills/yhostack/references/${file}`)),
    ...upstreamFiles.map(file => asset(`skills/${file}`)),
    ...skills.map(name => asset(`skills/yhostack-${name}/SKILL.md`)),
    ...(platform === 'omp' ? [asset('commands/yhostack.md')] : []),
    { source: 'tools/yhostack.py', destination: `${prefix}${helper}/tools/yhostack.py` },
    ...(includeAgents && platform !== 'codex' ? roles.map(name => asset(`agents/yhostack-${name}.md`)) : []),
  ];
}

module.exports = { getAssets, resolveRoot };
