import fs from 'fs';
import path from 'path';

import {POCKET_ROUTES} from '../pocketRoutes';
import {ROUTES} from '../../utils/navigationConstants';

const appSource = fs.readFileSync(
  path.join(__dirname, '../../../App.tsx'),
  'utf8',
);

describe('POCKET navigation configuration', () => {
  it('uses unique route names for every POCKET entry', () => {
    const values = Object.values(POCKET_ROUTES);
    expect(new Set(values).size).toBe(values.length);
    for (const value of values) {
      expect(typeof value).toBe('string');
      expect(value.length).toBeGreaterThan(0);
    }
  });

  it('registers every POCKET route in the root stack', () => {
    for (const key of Object.keys(POCKET_ROUTES) as Array<
      keyof typeof POCKET_ROUTES
    >) {
      const registered =
        appSource.includes(`POCKET_ROUTES.${key}`) ||
        appSource.includes(`ROUTES.${key}`) ||
        appSource.includes(`name="${POCKET_ROUTES[key]}"`);
      expect({key, registered}).toEqual({key, registered: true});
    }
  });

  it('keeps the five main tabs and legacy routes reachable', () => {
    expect(appSource).toContain('initialRouteName={POCKET_ROUTES.HOME}');
    expect(POCKET_ROUTES.HOME).toBe('PocketHome');
    expect(POCKET_ROUTES.CODE).toBe('PocketCode');
    expect(POCKET_ROUTES.MORE).toBe('PocketMore');
    expect(ROUTES.CHAT).toBe('Chat');
    expect(ROUTES.MODELS).toBe('Models');
    expect(appSource).toContain('name={ROUTES.CHAT}');
    expect(appSource).toContain('name={ROUTES.MODELS}');
    expect(appSource).toContain('name={POCKET_ROUTES.CODE}');
    expect(appSource).toContain('name={POCKET_ROUTES.MORE}');
    expect(appSource).toContain('PocketApprovalSheet');
    expect(appSource).toContain('PocketLockScreen');
  });

  it('maps every secondary POCKET route to a unique screen component', () => {
    const routeToComponent = new Map<string, string>();
    const pattern =
      /<Stack\.Screen\s+name=\{(?:POCKET_ROUTES|ROUTES)\.(\w+)\}\s+component=\{(\w+)\}/g;
    let match = pattern.exec(appSource);
    while (match) {
      routeToComponent.set(match[1], match[2]);
      match = pattern.exec(appSource);
    }
    for (const key of [
      'HOME',
      'CODE',
      'MORE',
      'CHAT_SESSIONS',
      'AGENTS',
      'AGENT_EDIT',
      'MCP',
      'WORKSPACE',
      'VOICE',
      'FILES',
      'RESEARCH',
      'WORKFLOWS',
      'WORKFLOW_EDIT',
      'PERFORMANCE',
      'PRIVACY',
      'SETTINGS',
      'ABOUT_POCKET',
    ]) {
      expect(routeToComponent.get(key)).toMatch(/^Pocket\w+Screen$/);
    }
  });
});
