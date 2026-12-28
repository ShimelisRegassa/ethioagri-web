import { describe, expect, it } from 'vitest';
import { getWorkspaceNavLinks, type CanonicalRole } from './workspaces';

const ALL_STAKEHOLDER_ROLES: CanonicalRole[] = [
  'FARMER',
  'BUYER',
  'INPUT_SUPPLIER',
  'TRANSPORT_PROVIDER',
  'WAREHOUSE_PROVIDER',
  'MACHINERY_PROVIDER',
  'COOPERATIVE_MANAGER',
  'CONSULTANT',
  'AGRICULTURAL_COORDINATOR',
  'USER_ADMIN',
  'CONSULTANT_ADMIN',
  'HR_ADMIN',
  'MARKETPLACE_ADMIN',
  'CONTENT_ADMIN',
  'FINANCE_ADMIN',
  'SUPPORT_ADMIN',
  'LOGISTICS_ADMIN',
  'TECH_ADMIN',
  'SUPER_ADMIN',
];

describe('Stakeholder workspace navigation', () => {
  it('exposes the AI Assistant (/ai) in every stakeholder portal sidebar', () => {
    for (const role of ALL_STAKEHOLDER_ROLES) {
      const links = getWorkspaceNavLinks(role);
      const hasAi = links.some((item) => item.href === '/ai' && item.key === 'aiAssistant');
      expect(hasAi, `Missing AI Assistant link for role ${role}`).toBe(true);
    }
  });
});
