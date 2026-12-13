const {
  hasTimeOverlap,
  checkTableReservationRules,
} = require('../../modules/reservations/reservations.service');
const {
  createTableSchema,
  transferTableSchema,
  combineTablesSchema,
} = require('../../modules/tables/tables.validation');
const { createReservationSchema } = require('../../modules/reservations/reservations.validation');

describe('Phase 06 — Table Availability & Reservation Conflict Tests', () => {
  const baseTable = {
    id: 1,
    tableNumber: 'T-02',
    capacity: 4,
    status: 'AVAILABLE',
    isActive: true,
    deletedAt: null,
  };

  test('hasTimeOverlap detects overlapping windows and allows back-to-back bookings', () => {
    // 19:00-20:30 vs 19:30-21:00 -> overlap
    expect(hasTimeOverlap('2026-12-20T19:00:00Z', 90, '2026-12-20T19:30:00Z', 90)).toBe(true);
    // 19:00-20:30 vs 18:00-19:15 -> overlap
    expect(hasTimeOverlap('2026-12-20T19:00:00Z', 90, '2026-12-20T18:00:00Z', 75)).toBe(true);
    // 19:00-20:30 vs 20:30-22:00 -> adjacent, NO overlap
    expect(hasTimeOverlap('2026-12-20T19:00:00Z', 90, '2026-12-20T20:30:00Z', 90)).toBe(false);
  });

  test('rejects assigning an OCCUPIED or OUT_OF_SERVICE table', () => {
    const occupied = checkTableReservationRules({
      table: { ...baseTable, status: 'OCCUPIED' },
      partySize: 2,
      reservationTime: '2026-12-20T19:00:00Z',
      durationMins: 90,
      existingReservations: [],
    });
    expect(occupied.valid).toBe(false);
    expect(occupied.reason).toMatch(/Occupied/i);

    const oos = checkTableReservationRules({
      table: { ...baseTable, status: 'OUT_OF_SERVICE' },
      partySize: 2,
      reservationTime: '2026-12-20T19:00:00Z',
      durationMins: 90,
      existingReservations: [],
    });
    expect(oos.valid).toBe(false);
    expect(oos.reason).toMatch(/Out of Service/i);
  });

  test('enforces table capacity and supports combined table effectiveCapacity', () => {
    const tooLarge = checkTableReservationRules({
      table: baseTable,
      partySize: 6,
      reservationTime: '2026-12-20T19:00:00Z',
      durationMins: 90,
      existingReservations: [],
    });
    expect(tooLarge.valid).toBe(false);
    expect(tooLarge.reason).toMatch(/capacity/i);

    const combinedOk = checkTableReservationRules({
      table: baseTable,
      effectiveCapacity: 8,
      partySize: 6,
      reservationTime: '2026-12-20T19:00:00Z',
      durationMins: 90,
      existingReservations: [],
    });
    expect(combinedOk.valid).toBe(true);
  });

  test('blocks overlapping active reservations while ignoring cancelled/self reservations', () => {
    const existing = [
      {
        id: 101,
        customerName: 'Amaya De Silva',
        status: 'CONFIRMED',
        reservationTime: '2026-12-20T19:00:00Z',
        durationMins: 90,
      },
      {
        id: 102,
        customerName: 'Cancelled Guest',
        status: 'CANCELLED',
        reservationTime: '2026-12-20T21:00:00Z',
        durationMins: 90,
      },
    ];

    const conflict = checkTableReservationRules({
      table: baseTable,
      partySize: 3,
      reservationTime: '2026-12-20T19:45:00Z',
      durationMins: 90,
      existingReservations: existing,
    });
    expect(conflict.valid).toBe(false);
    expect(conflict.conflictingReservationId).toBe(101);

    // Updating reservation 101 itself should NOT self-conflict
    const selfUpdate = checkTableReservationRules({
      table: baseTable,
      partySize: 4,
      reservationTime: '2026-12-20T19:15:00Z',
      durationMins: 90,
      existingReservations: existing,
      excludeReservationId: 101,
    });
    expect(selfUpdate.valid).toBe(true);

    // Cancelled reservation at 21:00 should NOT block new booking at 21:00
    const afterCancel = checkTableReservationRules({
      table: baseTable,
      partySize: 2,
      reservationTime: '2026-12-20T21:00:00Z',
      durationMins: 90,
      existingReservations: existing,
    });
    expect(afterCancel.valid).toBe(true);
  });

  test('table and reservation Zod schemas validate required inputs', () => {
    expect(createTableSchema.safeParse({ sectionId: 1, tableNumber: 'T-09', capacity: 4 }).success).toBe(true);
    expect(combineTablesSchema.safeParse({ tableIds: [1] }).success).toBe(false);
    expect(combineTablesSchema.safeParse({ tableIds: [1, 2] }).success).toBe(true);
    expect(transferTableSchema.safeParse({ fromTableId: 1, toTableId: 2 }).success).toBe(true);
    expect(
      createReservationSchema.safeParse({
        customerName: 'Ruwan',
        customerPhone: '+94 77 123 4567',
        partySize: 4,
        reservationTime: '2026-12-20T19:00:00Z',
      }).success
    ).toBe(true);
  });
});
