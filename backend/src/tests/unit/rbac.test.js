const { requirePermission, requireAnyPermission } = require('../../middleware/rbac.middleware');
const { hashPassword, comparePassword } = require('../../utils/password');

describe('Security & RBAC Unit Tests', () => {
  test('hashPassword and comparePassword verify valid and invalid passwords', async () => {
    const hash = await hashPassword('Owner@12345');
    expect(hash).not.toBe('Owner@12345');
    expect(await comparePassword('Owner@12345', hash)).toBe(true);
    expect(await comparePassword('WrongPassword1', hash)).toBe(false);
  });

  test('requirePermission allows user with required permission', () => {
    const req = { user: { permissions: new Set(['staff.view', 'staff.create']) } };
    const next = jest.fn();
    requirePermission('staff.view')(req, {}, next);
    expect(next).toHaveBeenCalledWith();
  });

  test('requirePermission blocks unauthorized user with 403', () => {
    const req = { user: { permissions: new Set(['orders.view']) } };
    const next = jest.fn();
    requirePermission('settings.manage')(req, {}, next);
    expect(next).toHaveBeenCalledTimes(1);
    const err = next.mock.calls[0][0];
    expect(err.statusCode).toBe(403);
    expect(err.code).toBe('FORBIDDEN');
  });

  test('requireAnyPermission allows when at least one permission matches', () => {
    const req = { user: { permissions: new Set(['kds.update']) } };
    const next = jest.fn();
    requireAnyPermission('orders.create', 'kds.update')(req, {}, next);
    expect(next).toHaveBeenCalledWith();
  });
});
