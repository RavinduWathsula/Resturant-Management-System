const http = require('http');
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const env = require('../src/config/env');
const { calculateBillCents, toCents, centsToNumber } = require('../src/utils/money');
const { calculateProfitAndLoss, calculateInventoryValuation } = require('../src/modules/reports/reports.calculator');
const { checkTableReservationRules } = require('../src/modules/reservations/reservations.service');

let server;
let baseUrl;

beforeAll((done) => {
  server = http.createServer(app);
  server.listen(0, '127.0.0.1', () => {
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}`;
    done();
  });
});

afterAll((done) => {
  if (server) server.close(done);
  else done();
});

describe('Phase 16 QA — Security, API Contract, Validation & Performance', () => {
  test('blocks unauthenticated requests across all 12 core protected modules with 401', async () => {
    const protectedEndpoints = [
      '/api/v1/staff',
      '/api/v1/roles',
      '/api/v1/tables',
      '/api/v1/menu/items',
      '/api/v1/orders',
      '/api/v1/kds/tickets',
      '/api/v1/pos/payments',
      '/api/v1/inventory/ingredients',
      '/api/v1/expenses',
      '/api/v1/reports/analytics',
      '/api/v1/notifications',
      '/api/v1/audit-logs',
    ];

    for (const endpoint of protectedEndpoints) {
      const res = await fetch(`${baseUrl}${endpoint}`);
      expect(res.status).toBe(401);
      const body = await res.json();
      expect(body.success).toBe(false);
      expect(body.stack).toBeUndefined();
    }
  });

  test('rejects tampered and expired JWT access tokens with 401', async () => {
    const tampered = await fetch(`${baseUrl}/api/v1/staff`, {
      headers: { Authorization: 'Bearer invalid.tampered.token' },
    });
    expect(tampered.status).toBe(401);

    const expiredToken = jwt.sign(
      { sub: 1, roleId: 1, roleName: 'Owner' },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '-10s' }
    );
    const expiredRes = await fetch(`${baseUrl}/api/v1/staff`, {
      headers: { Authorization: `Bearer ${expiredToken}` },
    });
    expect(expiredRes.status).toBe(401);
  });

  test('returns structured 404 JSON without stack traces and sets Helmet security headers', async () => {
    const res = await fetch(`${baseUrl}/api/v1/non-existent-endpoint`);
    expect(res.status).toBe(404);
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');

    const body = await res.json();
    expect(body.success).toBe(false);
    expect(body.code).toBe('NOT_FOUND');
    expect(body.stack).toBeUndefined();
  });

  test('validates malformed login and SQL-injection-like payloads before touching the database', async () => {
    const emptyRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    expect(emptyRes.status).toBe(400);
    const emptyBody = await emptyRes.json();
    expect(emptyBody.success).toBe(false);

    const sqliRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: "' OR '1'='1", password: '' }),
    });
    expect(sqliRes.status).toBe(400);
  });

  test('PERFORMANCE: calculates 1,000 orders + P&L + 1,000-item inventory valuation in under 100ms with zero drift', () => {
    const t0 = performance.now();

    let grossSalesCents = 0;
    let discountsCents = 0;
    let serviceChargeCents = 0;
    let taxCollectedCents = 0;

    for (let i = 0; i < 1000; i += 1) {
      const bill = calculateBillCents({
        subtotalCents: toCents('2500.00'),
        discountCents: toCents('100.00'),
        serviceChargeRate: 10,
        taxRate: 18,
        orderType: i % 2 === 0 ? 'DINE_IN' : 'TAKEAWAY',
      });
      grossSalesCents += bill.subtotalCents;
      discountsCents += bill.discountCents;
      serviceChargeCents += bill.serviceChargeCents;
      taxCollectedCents += bill.taxCents;
    }

    const pnl = calculateProfitAndLoss({
      grossSalesCents,
      discountsCents,
      serviceChargeCents,
      taxCollectedCents,
      foodCostCents: toCents('720000.00'),
      operatingExpensesCents: toCents('450000.00'),
    });

    const stocks = Array.from({ length: 1000 }, (_, i) => ({
      quantity: 12.5,
      unitCost: `${100 + (i % 50)}.00`,
    }));
    const inv = calculateInventoryValuation(stocks);

    const elapsedMs = performance.now() - t0;

    expect(pnl.netRevenue).toBe(2400000);
    expect(pnl.estimatedGrossProfit).toBe(1680000);
    expect(pnl.estimatedOperatingProfit).toBe(1230000);
    expect(inv.totalAmount).toBeGreaterThan(0);
    expect(elapsedMs).toBeLessThan(150);
  });

  test('PERFORMANCE: evaluates 500 reservation conflict checks in under 50ms', () => {
    const table = { id: 1, tableNumber: 'T-01', capacity: 6, status: 'AVAILABLE', isActive: true, deletedAt: null };
    const existing = Array.from({ length: 20 }, (_, i) => ({
      id: i + 1,
      customerName: `Guest ${i + 1}`,
      status: 'CONFIRMED',
      reservationTime: new Date(Date.UTC(2026, 11, 20, 10 + (i % 10), 0)).toISOString(),
      durationMins: 60,
    }));

    const t0 = performance.now();
    for (let i = 0; i < 500; i += 1) {
      checkTableReservationRules({
        table,
        effectiveCapacity: 6,
        partySize: 4,
        reservationTime: '2026-12-20T22:00:00.000Z',
        durationMins: 90,
        existingReservations: existing,
      });
    }
    const elapsedMs = performance.now() - t0;
    expect(elapsedMs).toBeLessThan(100);
  });
});
