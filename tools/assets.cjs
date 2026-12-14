'use strict';

const os = require('node:os');
const path = require('node:path');

const skills = [
  'discover', 'prototype', 'verify', 'init', 'task', 'knowledge', 'architecture',
  'skill-discovery', 'check-health',
];
const roles = ['implementer', 'researcher', 'reviewer'];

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
  if (platform === 'codex') {
    const prefix = scope === 'project' ? '.agents/' : '';
    return [
      { source: 'skills/yhostack/SKILL.md', destination: `${prefix}skills/yhostack/SKILL.md` },
      { source: 'skills/yhostack/references/readme.md', destination: `${prefix}skills/yhostack/references/readme.md` },
      { source: 'tools/yhostack.py', destination: `${prefix}skills/yhostack/tools/yhostack.py` },
      ...skills.map(name => ({
        source: `skills/yhostack-${name}/SKILL.md`,
        destination: `${prefix}skills/yhostack-${name}/SKILL.md`,
      })),
    ];
  }
  const prefix = scope === 'project' ? '.claude/' : '';
  if (platform === 'omp') {
    const agentRoot = scope === 'project' ? '.omp/' : '';
    return [
      { source: 'skills/yhostack/SKILL.md', destination: `${agentRoot}skills/yhostack/SKILL.md` },
      { source: 'skills/yhostack/references/readme.md', destination: `${agentRoot}skills/yhostack/references/readme.md` },
      ...skills.map(name => ({
        source: `skills/yhostack-${name}/SKILL.md`,
        destination: `${agentRoot}skills/yhostack-${name}/SKILL.md`,
      })),
      { source: 'commands/yhostack.md', destination: `${agentRoot}commands/yhostack.md` },
      { source: 'tools/yhostack.py', destination: `${agentRoot}yhostack/tools/yhostack.py` },
      ...(includeAgents ? roles.map(name => ({
        source: `agents/yhostack-${name}.md`,
        destination: `${agentRoot}agents/yhostack-${name}.md`,
      })) : []),
    ];
  }
  if (platform !== 'claude') throw new Error(`Unsupported platform: ${platform}`);

  return [
    { source: 'skills/yhostack/SKILL.md', destination: `${prefix}skills/yhostack/SKILL.md` },
    { source: 'skills/yhostack/references/readme.md', destination: `${prefix}skills/yhostack/references/readme.md` },
    { source: 'tools/yhostack.py', destination: `${prefix}skills/yhostack/tools/yhostack.py` },
    ...skills.map(name => ({
      source: `skills/yhostack-${name}/SKILL.md`,
      destination: `${prefix}skills/yhostack-${name}/SKILL.md`,
    })),
    ...(includeAgents ? roles.map(name => ({
      source: `agents/yhostack-${name}.md`,
      destination: `${prefix}agents/yhostack-${name}.md`,
    })) : []),
  ];
}

module.exports = { getAssets, resolveRoot };
