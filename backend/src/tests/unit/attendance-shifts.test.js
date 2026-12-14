const {
  getColomboDateKey,
  evaluateAttendanceMetrics,
  calculateLeaveDays,
  computeLeaveBalances,
} = require('../../modules/attendance/attendance.calculator');
const { DEFAULT_ROLES } = require('../../config/rbac');
const { requirePermission } = require('../../middleware/rbac.middleware');

describe('Phase 12 — Asia/Colombo Attendance, Shifts, Leave & HR RBAC Tests', () => {
  test('getColomboDateKey converts UTC timestamps accurately to Asia/Colombo (+05:30) date', () => {
    // 2026-12-14T20:00:00Z is 2026-12-15 01:30 AM in Asia/Colombo
    expect(getColomboDateKey('2026-12-14T20:00:00Z')).toBe('2026-12-15');
    // 2026-12-14T10:00:00Z is 2026-12-14 15:30 in Asia/Colombo
    expect(getColomboDateKey('2026-12-14T10:00:00Z')).toBe('2026-12-14');
  });

  test('evaluateAttendanceMetrics calculates late arrival, early departure, and overtime in Asia/Colombo', () => {
    // Morning shift 08:00-16:00 Colombo (+05:30)
    // Clock in at 08:25 Colombo (02:55Z), clock out at 17:00 Colombo (11:30Z) -> 25m late, 60m overtime
    const lateAndOT = evaluateAttendanceMetrics({
      clockIn: '2026-12-14T02:55:00Z',
      clockOut: '2026-12-14T11:30:00Z',
      shiftStartTime: '08:00',
      shiftEndTime: '16:00',
    });
    expect(lateAndOT.status).toBe('LATE');
    expect(lateAndOT.lateMinutes).toBe(25);
    expect(lateAndOT.overtimeMinutes).toBe(60);
    expect(lateAndOT.earlyDepartureMinutes).toBe(0);

    // Early departure: clock in 08:00 Colombo (02:30Z), clock out 15:15 Colombo (09:45Z) -> 45m early
    const earlyOut = evaluateAttendanceMetrics({
      clockIn: '2026-12-14T02:30:00Z',
      clockOut: '2026-12-14T09:45:00Z',
      shiftStartTime: '08:00',
      shiftEndTime: '16:00',
    });
    expect(earlyOut.earlyDepartureMinutes).toBe(45);
    expect(earlyOut.lateMinutes).toBe(0);
  });

  test('evaluateAttendanceMetrics handles overnight Night Shifts (22:00 -> 06:00) cleanly', () => {
    // 22:00 Colombo (16:30Z) to 06:30 Colombo next day (01:00Z) -> 30m overtime, 0 late, 0 early
    const night = evaluateAttendanceMetrics({
      clockIn: '2026-12-14T16:30:00Z',
      clockOut: '2026-12-15T01:00:00Z',
      shiftStartTime: '22:00',
      shiftEndTime: '06:00',
    });
    expect(night.lateMinutes).toBe(0);
    expect(night.earlyDepartureMinutes).toBe(0);
    expect(night.overtimeMinutes).toBe(30);
    expect(night.workedMinutes).toBe(510);
  });

  test('calculateLeaveDays and computeLeaveBalances deduct only APPROVED leaves', () => {
    expect(calculateLeaveDays('2026-12-20', '2026-12-22')).toBe(3);

    const balances = computeLeaveBalances(
      { annualLeaveBalance: 14, sickLeaveBalance: 7, casualLeaveBalance: 7 },
      [
        { leaveType: 'ANNUAL', startDate: '2026-12-01', endDate: '2026-12-03', status: 'APPROVED' },
        { leaveType: 'ANNUAL', startDate: '2026-12-10', endDate: '2026-12-12', status: 'PENDING' },
        { leaveType: 'SICK', startDate: '2026-11-05', endDate: '2026-11-05', status: 'APPROVED' },
      ]
    );
    expect(balances.ANNUAL.used).toBe(3);
    expect(balances.ANNUAL.remaining).toBe(11);
    expect(balances.SICK.used).toBe(1);
    expect(balances.SICK.remaining).toBe(6);
  });

  test('only authorized HR and admin roles can manage shifts, approve leave, or access HR documents', () => {
    const hrPerms = new Set(DEFAULT_ROLES.find((r) => r.name === 'HR Manager').permissions);
    const waiterPerms = new Set(DEFAULT_ROLES.find((r) => r.name === 'Waiter').permissions);

    for (const perm of ['attendance.manage', 'leave.approve', 'staff.manage', 'staff.salary']) {
      let hrErr = null;
      requirePermission(perm)({ user: { permissions: hrPerms } }, {}, (e) => {
        hrErr = e || null;
      });
      expect(hrErr).toBeNull();

      let waiterErr = null;
      requirePermission(perm)({ user: { permissions: waiterPerms } }, {}, (e) => {
        waiterErr = e || null;
      });
      expect(waiterErr).not.toBeNull();
      expect(waiterErr.statusCode).toBe(403);
    }
  });
});
