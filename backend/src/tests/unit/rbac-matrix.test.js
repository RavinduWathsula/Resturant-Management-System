const { DEFAULT_ROLES, ALL_PERMISSION_KEYS, getDefaultDashboardRoute } = require('../../config/rbac');
const { requirePermission } = require('../../middleware/rbac.middleware');

function getRolePerms(roleName) {
  const role = DEFAULT_ROLES.find((r) => r.name === roleName);
  if (!role) throw new Error(`Missing role: ${roleName}`);
  return new Set(role.permissions);
}

function checkMiddleware(roleName, permission) {
  const req = { user: { roleName, permissions: getRolePerms(roleName) } };
  let capturedErr = null;
  requirePermission(permission)(req, {}, (err) => {
    capturedErr = err || null;
  });
  return capturedErr;
}

describe('Phase 03 — 11 Default Roles RBAC Matrix Verification', () => {
  const EXPECTED_ROLES = [
    'Super Admin',
    'Owner',
    'Restaurant Manager',
    'Cashier',
    'Waiter',
    'Head Chef',
    'Kitchen Staff',
    'Inventory Manager',
    'Accountant',
    'HR Manager',
    'Receptionist',
  ];

  test('all 11 default system roles exist with valid default dashboard routes', () => {
    expect(DEFAULT_ROLES.map((r) => r.name)).toEqual(EXPECTED_ROLES);
    for (const roleName of EXPECTED_ROLES) {
      expect(getDefaultDashboardRoute(roleName)).toMatch(/^\/dashboard/);
    }
  });

  test('Super Admin and Owner have full unrestricted access', () => {
    for (const adminRole of ['Super Admin', 'Owner']) {
      for (const perm of ALL_PERMISSION_KEYS) {
        expect(checkMiddleware(adminRole, perm)).toBeNull();
      }
    }
  });

  test('Waiter cannot access financial reports, salaries, roles, or owner settings', () => {
    expect(checkMiddleware('Waiter', 'orders.create')).toBeNull();
    expect(checkMiddleware('Waiter', 'tables.edit')).toBeNull();

    for (const forbidden of ['reports.financial', 'staff.salary', 'roles.manage', 'settings.manage']) {
      const err = checkMiddleware('Waiter', forbidden);
      expect(err).not.toBeNull();
      expect(err.statusCode).toBe(403);
    }
  });

  test('Head Chef and Kitchen Staff cannot access salary management or owner settings', () => {
    expect(checkMiddleware('Head Chef', 'kds.manage')).toBeNull();
    expect(checkMiddleware('Kitchen Staff', 'kds.edit')).toBeNull();

    for (const role of ['Head Chef', 'Kitchen Staff']) {
      for (const forbidden of ['staff.salary', 'staff.view', 'reports.financial', 'settings.manage']) {
        const err = checkMiddleware(role, forbidden);
        expect(err).not.toBeNull();
        expect(err.statusCode).toBe(403);
      }
    }
  });

  test('Cashier cannot modify employee permissions or owner settings', () => {
    expect(checkMiddleware('Cashier', 'pos.create')).toBeNull();
    expect(checkMiddleware('Cashier', 'payments.create')).toBeNull();

    for (const forbidden of ['roles.manage', 'roles.edit', 'staff.edit', 'settings.manage']) {
      const err = checkMiddleware('Cashier', forbidden);
      expect(err).not.toBeNull();
      expect(err.statusCode).toBe(403);
    }
  });

  test('Inventory Manager cannot access owner settings, roles, or salaries', () => {
    expect(checkMiddleware('Inventory Manager', 'inventory.manage')).toBeNull();
    expect(checkMiddleware('Inventory Manager', 'purchases.create')).toBeNull();

    for (const forbidden of ['settings.manage', 'roles.manage', 'staff.salary', 'reports.financial']) {
      const err = checkMiddleware('Inventory Manager', forbidden);
      expect(err).not.toBeNull();
      expect(err.statusCode).toBe(403);
    }
  });

  test('Accountant has financial report & export access but cannot alter roles or settings', () => {
    expect(checkMiddleware('Accountant', 'reports.financial')).toBeNull();
    expect(checkMiddleware('Accountant', 'reports.export')).toBeNull();
    expect(checkMiddleware('Accountant', 'expenses.approve')).toBeNull();
    expect(checkMiddleware('Accountant', 'audit.view')).toBeNull();

    expect(checkMiddleware('Accountant', 'roles.manage')?.statusCode).toBe(403);
    expect(checkMiddleware('Accountant', 'settings.manage')?.statusCode).toBe(403);
  });

  test('HR Manager has staff, salary & leave approval access but cannot alter settings or roles', () => {
    expect(checkMiddleware('HR Manager', 'staff.salary')).toBeNull();
    expect(checkMiddleware('HR Manager', 'staff.manage')).toBeNull();
    expect(checkMiddleware('HR Manager', 'leave.approve')).toBeNull();

    expect(checkMiddleware('HR Manager', 'settings.manage')?.statusCode).toBe(403);
    expect(checkMiddleware('HR Manager', 'roles.manage')?.statusCode).toBe(403);
  });

  test('Receptionist manages reservations & tables but cannot view financial reports or settings', () => {
    expect(checkMiddleware('Receptionist', 'reservations.manage')).toBeNull();
    expect(checkMiddleware('Receptionist', 'tables.edit')).toBeNull();
    expect(checkMiddleware('Receptionist', 'customers.create')).toBeNull();

    expect(checkMiddleware('Receptionist', 'reports.financial')?.statusCode).toBe(403);
    expect(checkMiddleware('Receptionist', 'settings.manage')?.statusCode).toBe(403);
  });

  test('Restaurant Manager manages operations & approvals but not system-level roles/settings', () => {
    expect(checkMiddleware('Restaurant Manager', 'purchases.approve')).toBeNull();
    expect(checkMiddleware('Restaurant Manager', 'reports.financial')).toBeNull();

    expect(checkMiddleware('Restaurant Manager', 'roles.manage')?.statusCode).toBe(403);
    expect(checkMiddleware('Restaurant Manager', 'settings.manage')?.statusCode).toBe(403);
  });
});
