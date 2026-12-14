const { NOTIFICATION_TYPES, DEFAULT_ROLE_ROUTING } = require('../src/modules/notifications/notifications.service');
const {
  DEFAULT_KITCHEN_STATIONS,
  DEFAULT_NOTIFICATION_SETTINGS,
  DEFAULT_USER_PREFERENCES,
} = require('../src/modules/settings/settings.service');
const { updateSettingsSchema } = require('../src/modules/settings/settings.validation');
const { DEFAULT_ROLES } = require('../src/config/rbac');

describe('Phase 14 — Notifications, System Settings & Audit Logs', () => {
  test('supports all 12 required real-time notification types with role routing', () => {
    expect(NOTIFICATION_TYPES).toEqual(
      expect.arrayContaining([
        'NEW_ORDER',
        'ORDER_ACCEPTED',
        'FOOD_READY',
        'ORDER_DELAYED',
        'RESERVATION_RECEIVED',
        'RESERVATION_CANCELLED',
        'LOW_INVENTORY',
        'PURCHASE_RECEIVED',
        'SHIFT_REMINDER',
        'LEAVE_APPROVAL',
        'LEAVE_REJECTION',
        'MANAGER_ANNOUNCEMENT',
      ])
    );
    expect(DEFAULT_ROLE_ROUTING.NEW_ORDER).toContain('Head Chef');
    expect(DEFAULT_ROLE_ROUTING.FOOD_READY).toContain('Waiter');
    expect(DEFAULT_ROLE_ROUTING.LOW_INVENTORY).toContain('Inventory Manager');
    expect(DEFAULT_ROLE_ROUTING.RESERVATION_RECEIVED).toContain('Receptionist');
  });

  test('provides complete default system settings, kitchen stations, and user preferences', () => {
    expect(DEFAULT_KITCHEN_STATIONS.stations.length).toBe(6);
    expect(DEFAULT_NOTIFICATION_SETTINGS.enabledTypes.NEW_ORDER).toBe(true);
    expect(DEFAULT_USER_PREFERENCES).toHaveProperty('soundAlerts', true);

    const parsed = updateSettingsSchema.parse({
      name: 'Ceylon Spice Kitchen',
      timezone: 'Asia/Colombo',
      currencyCode: 'LKR',
      currencySymbol: 'Rs.',
      taxRate: 18,
      serviceChargeRate: 10,
      orderNumberPrefix: 'ORD',
      receiptNumberPrefix: 'RCP',
      defaultReservationDuration: 90,
    });
    expect(parsed.timezone).toBe('Asia/Colombo');
    expect(parsed.currencyCode).toBe('LKR');
    expect(parsed.defaultReservationDuration).toBe(90);
  });

  test('restricts audit logs and system settings management to authorized roles only', () => {
    const byName = Object.fromEntries(DEFAULT_ROLES.map((r) => [r.name, r.permissions]));

    // Authorized for audit logs
    expect(byName['Super Admin']).toContain('audit.view');
    expect(byName['Owner']).toContain('audit.view');
    expect(byName['Accountant']).toContain('audit.view');

    // Unauthorized staff cannot view audit logs or manage system settings
    for (const restrictedRole of ['Waiter', 'Cashier', 'Head Chef', 'Kitchen Staff', 'Inventory Manager', 'Receptionist']) {
      expect(byName[restrictedRole]).not.toContain('audit.view');
      expect(byName[restrictedRole]).not.toContain('settings.manage');
    }
  });
});
