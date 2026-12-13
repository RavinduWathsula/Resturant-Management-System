const {
  KDS_STATIONS,
  normalizeStation,
  routeItemsByStation,
  computeDelayState,
} = require('../../modules/kds/kds.service');
const {
  updateTicketStatusSchema,
  updateTicketItemStatusSchema,
  reportIssueSchema,
} = require('../../modules/kds/kds.validation');
const { DEFAULT_ROLES } = require('../../config/rbac');
const { requirePermission } = require('../../middleware/rbac.middleware');

describe('Phase 09 — Kitchen Display System (KDS) Station Routing & Security Tests', () => {
  test('supports all 6 configurable kitchen stations and normalizes legacy stations', () => {
    expect(KDS_STATIONS.map((s) => s.id)).toEqual([
      'MAIN_KITCHEN',
      'HOT_KITCHEN',
      'COLD_KITCHEN',
      'BEVERAGE_STATION',
      'DESSERT_STATION',
      'BAKERY',
    ]);
    expect(normalizeStation('GRILL')).toBe('HOT_KITCHEN');
    expect(normalizeStation('BEVERAGE_BAR')).toBe('BEVERAGE_STATION');
    expect(normalizeStation('DESSERT')).toBe('DESSERT_STATION');
  });

  test('routes multiple simultaneous orders with mixed items to their exact kitchen stations', () => {
    const order1Items = [
      { id: 1, name: 'Chicken Kottu', station: 'MAIN_KITCHEN' },
      { id: 2, name: 'Grilled Seer Fish', station: 'HOT_KITCHEN' },
      { id: 3, name: 'King Coconut', station: 'BEVERAGE_STATION' },
      { id: 4, name: 'Watalappan', station: 'DESSERT_STATION' },
    ];
    const order2Items = [
      { id: 5, name: 'Garden Salad', station: 'COLD_KITCHEN' },
      { id: 6, name: 'Roast Paan', station: 'BAKERY' },
      { id: 7, name: 'Iced Milo', station: 'BEVERAGE_BAR' },
    ];

    const routed1 = routeItemsByStation(order1Items);
    const routed2 = routeItemsByStation(order2Items);

    expect(Object.keys(routed1).sort()).toEqual([
      'BEVERAGE_STATION',
      'DESSERT_STATION',
      'HOT_KITCHEN',
      'MAIN_KITCHEN',
    ]);
    expect(Object.keys(routed2).sort()).toEqual([
      'BAKERY',
      'BEVERAGE_STATION',
      'COLD_KITCHEN',
    ]);
    expect(routed2.BEVERAGE_STATION[0].name).toBe('Iced Milo');
  });

  test('computeDelayState classifies NORMAL, WARNING, and DELAYED tickets accurately', () => {
    const now = new Date('2026-12-13T12:20:00Z');
    // 5 mins elapsed of 15 min target -> NORMAL
    expect(computeDelayState('2026-12-13T12:15:00Z', 15, now).level).toBe('NORMAL');
    // 13 mins elapsed of 15 min target (86%) -> WARNING
    expect(computeDelayState('2026-12-13T12:07:00Z', 15, now).level).toBe('WARNING');
    // 18 mins elapsed of 15 min target -> DELAYED
    const delayed = computeDelayState('2026-12-13T12:02:00Z', 15, now);
    expect(delayed.level).toBe('DELAYED');
    expect(delayed.isDelayed).toBe(true);
  });

  test('kitchen roles (Head Chef, Kitchen Staff) cannot access billing, payments, or financial administration', () => {
    const forbiddenForKitchen = ['pos.view', 'payments.view', 'reports.financial', 'expenses.view', 'settings.manage'];
    for (const roleName of ['Head Chef', 'Kitchen Staff']) {
      const role = DEFAULT_ROLES.find((r) => r.name === roleName);
      const perms = new Set(role.permissions);
      expect(perms.has('kds.view')).toBe(true);
      expect(perms.has('kds.edit')).toBe(true);

      for (const perm of forbiddenForKitchen) {
        let captured = null;
        requirePermission(perm)({ user: { roleName, permissions: perms } }, {}, (err) => {
          captured = err || null;
        });
        expect(captured).not.toBeNull();
        expect(captured.statusCode).toBe(403);
      }
    }
  });

  test('KDS validation schemas validate status updates and issue reporting', () => {
    expect(updateTicketStatusSchema.safeParse({ status: 'ACCEPTED' }).success).toBe(true);
    expect(updateTicketItemStatusSchema.safeParse({ status: 'READY' }).success).toBe(true);
    expect(
      reportIssueSchema.safeParse({
        ticketId: 12,
        issueType: 'UNAVAILABLE_INGREDIENT',
        menuItemId: 4,
        markSoldOut: true,
        message: 'Out of fresh cuttlefish',
      }).success
    ).toBe(true);
  });
});
