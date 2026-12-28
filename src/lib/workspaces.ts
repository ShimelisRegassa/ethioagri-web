import type { UserSession } from './auth';

export type CanonicalRole =
  | 'FARMER'
  | 'BUYER'
  | 'INPUT_SUPPLIER'
  | 'TRANSPORT_PROVIDER'
  | 'WAREHOUSE_PROVIDER'
  | 'MACHINERY_PROVIDER'
  | 'COOPERATIVE_MANAGER'
  | 'CONSULTANT'
  | 'AGRICULTURAL_COORDINATOR'
  | 'USER_ADMIN'
  | 'CONSULTANT_ADMIN'
  | 'HR_ADMIN'
  | 'MARKETPLACE_ADMIN'
  | 'CONTENT_ADMIN'
  | 'FINANCE_ADMIN'
  | 'SUPPORT_ADMIN'
  | 'LOGISTICS_ADMIN'
  | 'TECH_ADMIN'
  | 'SUPER_ADMIN';

export function normalizeRole(role?: string | null): CanonicalRole | null {
  if (!role) return null;
  const upper = role.toUpperCase();
  if (upper === 'SUPPLIER') return 'INPUT_SUPPLIER';
  if (upper === 'EXPERT') return 'CONSULTANT';
  if (upper === 'ADMIN') return 'SUPER_ADMIN';
  return upper as CanonicalRole;
}

export function getActiveRole(user: UserSession | null): CanonicalRole | null {
  if (!user) return null;
  return normalizeRole(user.activeRole || user.roles[0]);
}

export const ADMIN_STAFF_ROLES: CanonicalRole[] = [
  'SUPER_ADMIN',
  'USER_ADMIN',
  'CONSULTANT_ADMIN',
  'HR_ADMIN',
  'MARKETPLACE_ADMIN',
  'CONTENT_ADMIN',
  'FINANCE_ADMIN',
  'SUPPORT_ADMIN',
  'LOGISTICS_ADMIN',
  'TECH_ADMIN',
  'AGRICULTURAL_COORDINATOR',
];

export function isStaffPortalRole(role: CanonicalRole | null): boolean {
  return role !== null && ADMIN_STAFF_ROLES.includes(role);
}

export type WorkspaceNavKey =
  | 'dashboard'
  | 'farms'
  | 'myListings'
  | 'marketplace'
  | 'offers'
  | 'orders'
  | 'consultations'
  | 'supplierPortal'
  | 'supplierRequests'
  | 'orderInputs'
  | 'bookMachinery'
  | 'bookWarehouse'
  | 'transportPortal'
  | 'warehousePortal'
  | 'warehouseRequests'
  | 'warehouseStored'
  | 'cooperativePortal'
  | 'machineryPortal'
  | 'machineryRequests'
  | 'services'
  | 'aiAssistant'
  | 'admin'
  | 'complaints'
  | 'notifications'
  | 'profile'
  | 'payments'
  | 'bankAccounts'
  | 'settings'
  | 'mgmtOverview'
  | 'mgmtUsers'
  | 'mgmtOperations'
  | 'mgmtJobs'
  | 'mgmtWebsite'
  | 'mgmtSecurity';

export interface SidebarLinkSpec {
  href: string;
  key: WorkspaceNavKey;
}

export function getWorkspaceNavLinks(role: CanonicalRole | null): SidebarLinkSpec[] {
  switch (role) {
    case 'FARMER':
      return [
        { href: '/dashboard', key: 'dashboard' },
        { href: '/farms', key: 'farms' },
        { href: '/listings', key: 'myListings' },
        { href: '/orders', key: 'orders' },
        { href: '/payments', key: 'payments' },
        { href: '/consultations', key: 'consultations' },
        { href: '/services', key: 'services' },
        { href: '/ai', key: 'aiAssistant' },
        { href: '/bank-accounts', key: 'bankAccounts' },
        { href: '/complaints', key: 'complaints' },
        { href: '/notifications', key: 'notifications' },
        { href: '/profile', key: 'profile' },
        { href: '/settings', key: 'settings' },
      ];
    case 'BUYER':
      return [
        { href: '/dashboard', key: 'dashboard' },
        { href: '/marketplace', key: 'marketplace' },
        { href: '/orders', key: 'orders' },
        { href: '/payments', key: 'payments' },
        { href: '/services', key: 'services' },
        { href: '/ai', key: 'aiAssistant' },
        { href: '/bank-accounts', key: 'bankAccounts' },
        { href: '/complaints', key: 'complaints' },
        { href: '/notifications', key: 'notifications' },
        { href: '/profile', key: 'profile' },
        { href: '/settings', key: 'settings' },
      ];
    case 'INPUT_SUPPLIER':
      return [
        { href: '/dashboard', key: 'dashboard' },
        { href: '/supplier?tab=products', key: 'supplierPortal' },
        { href: '/supplier?tab=requests', key: 'supplierRequests' },
        { href: '/payments', key: 'payments' },
        { href: '/ai', key: 'aiAssistant' },
        { href: '/bank-accounts', key: 'bankAccounts' },
        { href: '/complaints', key: 'complaints' },
        { href: '/notifications', key: 'notifications' },
        { href: '/profile', key: 'profile' },
        { href: '/settings', key: 'settings' },
      ];
    case 'TRANSPORT_PROVIDER':
      return [
        { href: '/dashboard', key: 'dashboard' },
        { href: '/transport', key: 'transportPortal' },
        { href: '/payments', key: 'payments' },
        { href: '/ai', key: 'aiAssistant' },
        { href: '/bank-accounts', key: 'bankAccounts' },
        { href: '/complaints', key: 'complaints' },
        { href: '/notifications', key: 'notifications' },
        { href: '/profile', key: 'profile' },
        { href: '/settings', key: 'settings' },
      ];
    case 'WAREHOUSE_PROVIDER':
      return [
        { href: '/dashboard', key: 'dashboard' },
        { href: '/warehouse?tab=resources', key: 'warehousePortal' },
        { href: '/warehouse?tab=requests', key: 'warehouseRequests' },
        { href: '/warehouse?tab=stored', key: 'warehouseStored' },
        { href: '/payments', key: 'payments' },
        { href: '/ai', key: 'aiAssistant' },
        { href: '/bank-accounts', key: 'bankAccounts' },
        { href: '/complaints', key: 'complaints' },
        { href: '/notifications', key: 'notifications' },
        { href: '/profile', key: 'profile' },
        { href: '/settings', key: 'settings' },
      ];
    case 'MACHINERY_PROVIDER':
      return [
        { href: '/dashboard', key: 'dashboard' },
        { href: '/machinery?tab=resources', key: 'machineryPortal' },
        { href: '/machinery?tab=requests', key: 'machineryRequests' },
        { href: '/payments', key: 'payments' },
        { href: '/ai', key: 'aiAssistant' },
        { href: '/bank-accounts', key: 'bankAccounts' },
        { href: '/complaints', key: 'complaints' },
        { href: '/notifications', key: 'notifications' },
        { href: '/profile', key: 'profile' },
        { href: '/settings', key: 'settings' },
      ];
    case 'COOPERATIVE_MANAGER':
      return [
        { href: '/dashboard', key: 'dashboard' },
        { href: '/cooperative', key: 'cooperativePortal' },
        { href: '/marketplace', key: 'marketplace' },
        { href: '/listings', key: 'myListings' },
        { href: '/orders', key: 'orders' },
        { href: '/payments', key: 'payments' },
        { href: '/services', key: 'services' },
        { href: '/ai', key: 'aiAssistant' },
        { href: '/bank-accounts', key: 'bankAccounts' },
        { href: '/complaints', key: 'complaints' },
        { href: '/notifications', key: 'notifications' },
        { href: '/profile', key: 'profile' },
        { href: '/settings', key: 'settings' },
      ];
    case 'CONSULTANT':
      return [
        { href: '/dashboard', key: 'dashboard' },
        { href: '/consultations', key: 'consultations' },
        { href: '/services?tab=knowledge', key: 'services' },
        { href: '/ai', key: 'aiAssistant' },
        { href: '/bank-accounts', key: 'bankAccounts' },
        { href: '/complaints', key: 'complaints' },
        { href: '/notifications', key: 'notifications' },
        { href: '/profile', key: 'profile' },
        { href: '/settings', key: 'settings' },
      ];
    default:
      if (isStaffPortalRole(role)) {
        return [
          { href: '/dashboard', key: 'dashboard' },
          { href: '/admin?section=overview', key: 'mgmtOverview' },
          { href: '/admin?section=users', key: 'mgmtUsers' },
          { href: '/admin?section=operations', key: 'mgmtOperations' },
          { href: '/admin?section=jobs', key: 'mgmtJobs' },
          { href: '/admin?section=website', key: 'mgmtWebsite' },
          { href: '/admin?section=security', key: 'mgmtSecurity' },
          { href: '/ai', key: 'aiAssistant' },
          { href: '/notifications', key: 'notifications' },
          { href: '/profile', key: 'profile' },
          { href: '/settings', key: 'settings' },
        ];
      }
      return [
        { href: '/dashboard', key: 'dashboard' },
        { href: '/ai', key: 'aiAssistant' },
        { href: '/complaints', key: 'complaints' },
        { href: '/notifications', key: 'notifications' },
        { href: '/profile', key: 'profile' },
        { href: '/settings', key: 'settings' },
      ];
  }
}
