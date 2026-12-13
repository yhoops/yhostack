'use strict';

const skills = [
  'discover', 'prototype', 'verify', 'init', 'task', 'knowledge', 'architecture',
];
const roles = ['implementer', 'researcher', 'reviewer'];

function getAssets(includeAgents = true) {
  return [
    { source: 'SKILL.md', destination: '.claude/skills/yhostack/SKILL.md' },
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
