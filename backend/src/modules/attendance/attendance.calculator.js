/**
 * Asia/Colombo (UTC+05:30) Attendance, Shift Timing & Leave Balance Engine.
 */

const COLOMBO_OFFSET_MS = 330 * 60 * 1000;

function getColomboDateKey(dateInput = new Date()) {
  const local = new Date(new Date(dateInput).getTime() + COLOMBO_OFFSET_MS);
  const y = local.getUTCFullYear();
  const m = String(local.getUTCMonth() + 1).padStart(2, '0');
  const d = String(local.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getColomboMinutesOfDay(dateInput) {
  const local = new Date(new Date(dateInput).getTime() + COLOMBO_OFFSET_MS);
  return local.getUTCHours() * 60 + local.getUTCMinutes();
}

function parseTimeToMinutes(hhmm) {
  const [h, m] = String(hhmm || '00:00').split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

/**
 * Computes late arrival, early departure, worked minutes, and overtime in Asia/Colombo.
 * Handles overnight night shifts (e.g., 22:00 -> 06:00).
 */
function evaluateAttendanceMetrics({
  clockIn,
  clockOut = null,
  shiftStartTime = null,
  shiftEndTime = null,
  graceMinutes = 10,
}) {
  let lateMinutes = 0;
  let earlyDepartureMinutes = 0;
  let overtimeMinutes = 0;
  let workedMinutes = null;
  let status = 'PRESENT';

  if (shiftStartTime) {
    const startMins = parseTimeToMinutes(shiftStartTime);
    const inMins = getColomboMinutesOfDay(clockIn);
    let diffIn = inMins - startMins;
    // Overnight wrap check (e.g., shift starts 22:00, employee clocks in at 00:05)
    if (diffIn < -720) diffIn += 1440;
    if (diffIn > graceMinutes) {
      lateMinutes = diffIn;
      status = 'LATE';
    }
  }

  if (clockOut) {
    workedMinutes = Math.max(
      0,
      Math.round((new Date(clockOut).getTime() - new Date(clockIn).getTime()) / 60000)
    );

    if (shiftStartTime && shiftEndTime) {
      const startMins = parseTimeToMinutes(shiftStartTime);
      let endMins = parseTimeToMinutes(shiftEndTime);
      const isOvernight = endMins <= startMins;
      if (isOvernight) endMins += 1440;

      const scheduledDuration = endMins - startMins;
      let outMins = getColomboMinutesOfDay(clockOut);
      if (isOvernight && outMins < startMins) outMins += 1440;

      if (outMins < endMins - 5) {
        earlyDepartureMinutes = endMins - outMins;
      } else if (outMins > endMins + 15) {
        overtimeMinutes = outMins - endMins;
      }

      if (workedMinutes < scheduledDuration * 0.5) {
        status = 'HALF_DAY';
      }
    }
  }

  return {
    workedMinutes,
    lateMinutes,
    earlyDepartureMinutes,
    overtimeMinutes,
    status,
  };
}

function calculateLeaveDays(startDate, endDate) {
  const s = new Date(startDate);
  const e = new Date(endDate);
  const diffDays = Math.floor((e.getTime() - s.getTime()) / 86400000) + 1;
  return Math.max(0, diffDays);
}

function computeLeaveBalances(employee, approvedLeaves = []) {
  const used = { ANNUAL: 0, SICK: 0, CASUAL: 0, UNPAID: 0, EMERGENCY: 0 };
  for (const l of approvedLeaves) {
    if (l.status === 'APPROVED') {
      used[l.leaveType] = (used[l.leaveType] || 0) + calculateLeaveDays(l.startDate, l.endDate);
    }
  }

  const annualEntitlement = employee?.annualLeaveBalance ?? 14;
  const sickEntitlement = employee?.sickLeaveBalance ?? 7;
  const casualEntitlement = employee?.casualLeaveBalance ?? 7;

  return {
    ANNUAL: { entitlement: annualEntitlement, used: used.ANNUAL, remaining: Math.max(0, annualEntitlement - used.ANNUAL) },
    SICK: { entitlement: sickEntitlement, used: used.SICK, remaining: Math.max(0, sickEntitlement - used.SICK) },
    CASUAL: { entitlement: casualEntitlement, used: used.CASUAL, remaining: Math.max(0, casualEntitlement - used.CASUAL) },
    UNPAID: { entitlement: null, used: used.UNPAID, remaining: null },
  };
}

module.exports = {
  COLOMBO_OFFSET_MS,
  getColomboDateKey,
  getColomboMinutesOfDay,
  parseTimeToMinutes,
  evaluateAttendanceMetrics,
  calculateLeaveDays,
  computeLeaveBalances,
};
