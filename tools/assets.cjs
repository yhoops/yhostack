'use strict';

const skills = [
  'discover', 'prototype', 'verify', 'init', 'task', 'knowledge', 'architecture',
];
const roles = ['implementer', 'researcher', 'reviewer'];

function getAssets(includeAgents = true, platform = 'claude') {
  if (platform === 'omp') {
    return [
      { source: 'skills/yhostack/SKILL.md', destination: '.omp/skills/yhostack/SKILL.md' },
      { source: 'skills/yhostack/references/readme.md', destination: '.omp/skills/yhostack/references/readme.md' },
      ...skills.map(name => ({
        source: `skills/yhostack-${name}/SKILL.md`,
        destination: `.omp/skills/yhostack-${name}/SKILL.md`,
      })),
      { source: 'commands/yhostack.md', destination: '.omp/commands/yhostack.md' },
      { source: 'tools/yhostack.py', destination: '.omp/yhostack/tools/yhostack.py' },
      ...(includeAgents ? roles.map(name => ({
        source: `agents/yhostack-${name}.md`,
        destination: `.omp/agents/yhostack-${name}.md`,
      })) : []),
    ];
  }
  if (platform !== 'claude') throw new Error(`Unsupported platform: ${platform}`);

  return [
    { source: 'skills/yhostack/SKILL.md', destination: '.claude/skills/yhostack/SKILL.md' },
    { source: 'skills/yhostack/references/readme.md', destination: '.claude/skills/yhostack/references/readme.md' },
    { source: 'tools/yhostack.py', destination: '.claude/skills/yhostack/tools/yhostack.py' },
    ...skills.map(name => ({
      source: `skills/yhostack-${name}/SKILL.md`,
      destination: `.claude/skills/yhostack-${name}/SKILL.md`,
    })),
    ...(includeAgents ? roles.map(name => ({
      source: `agents/yhostack-${name}.md`,
      destination: `.claude/agents/yhostack-${name}.md`,
    })) : []),
  ];
}

module.exports = { getAssets };
