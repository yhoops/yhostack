'use strict';

const path = require('node:path');
const snapshots = require('../skills/yhostack/references/.upstream/sources.json');

const skills = [
  'discover', 'prototype', 'verify', 'init', 'task', 'knowledge', 'architecture',
  'skill-discovery', 'check-health',
];
const roles = ['implementer', 'researcher', 'reviewer'];

const references = ['readme.md', 'routes.md', '.upstream/sources.json'];
const upstreamFiles = Object.values(snapshots).flatMap(snapshot => Object.keys(snapshot.files));

const platforms = ['claude', 'codex', 'omp', 'pi'];

function resolveRoot(platform, scope = 'project', rootArg) {
  if (!platforms.includes(platform)) throw new Error('Unsupported platform: ' + platform);
  if (scope !== 'project') throw new Error('--scope must be project. Reinstall with init -u NAME and a platform flag.');
  return path.resolve(rootArg || '.');
}

function getAssets(includeAgents = true, platform = 'claude', scope = 'project', hooks = true) {
  resolveRoot(platform, scope);
  const shared = platform === 'codex' || platform === 'pi';
  const prefix = shared ? '.agents/' : '.' + platform + '/';
  const asset = source => ({ source, destination: `${prefix}${source}` });
  const helper = platform === 'omp' ? 'yhostack' : 'skills/yhostack';
  return [
    asset('skills/yhostack/SKILL.md'),
    ...(hooks ? [{ source: 'tools/session-context.cjs', destination: (platform === 'pi' ? '.pi' : prefix + helper) + '/tools/session-context.cjs' }] : []),
    ...(hooks && platform === 'pi' ? [{ source: 'extensions/yhostack.ts', destination: '.pi/extensions/yhostack.ts' }] : []),
    ...(hooks && platform === 'omp' ? [asset('extensions/omp-session-context.ts')] : []),
    ...references.map(file => asset(`skills/yhostack/references/${file}`)),
    ...upstreamFiles.map(file => asset(`skills/${file}`)),
    ...skills.map(name => asset(`skills/yhostack-${name}/SKILL.md`)),
    ...(platform === 'omp' ? [asset('commands/yhostack.md')] : []),
    { source: 'tools/yhostack.py', destination: `${prefix}${helper}/tools/yhostack.py` },
    ...(includeAgents && !shared ? roles.map(name => asset(`agents/yhostack-${name}.md`)) : []),
  ];
}

module.exports = { getAssets, resolveRoot, platforms };
