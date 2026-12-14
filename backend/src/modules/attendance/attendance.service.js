const prisma = require('../../config/prisma');
const ApiError = require('../../utils/ApiError');
const { recordAuditLog } = require('../../utils/audit');
const {
  getColomboDateKey,
  evaluateAttendanceMetrics,
  calculateLeaveDays,
  computeLeaveBalances,
} = require('./attendance.calculator');

async function getEmployeeForUser(userId) {
  const emp = await prisma.employee.findUnique({ where: { userId } });
  if (!emp || emp.deletedAt) throw new ApiError(404, 'Employee profile not found for this account');
  return emp;
}

// ==================== CLOCK IN / CLOCK OUT ====================

async function getMyTodayStatus(userId) {
  const emp = await getEmployeeForUser(userId);
  const todayStr = getColomboDateKey();
  const todayDate = new Date(`${todayStr}T00:00:00.000Z`);

  const [attendance, assignment, leaves] = await Promise.all([
    prisma.attendance.findFirst({
      where: { employeeId: emp.id, attendanceDate: todayDate },
      include: { employeeShift: { include: { shift: true } } },
      orderBy: { clockIn: 'desc' },
    }),
    prisma.employeeShift.findFirst({
      where: { employeeId: emp.id, shiftDate: todayDate },
      include: { shift: true },
    }),
    prisma.leaveRequest.findMany({
      where: { employeeId: emp.id, status: 'APPROVED' },
    }),
  ]);

  return {
    todayColombo: todayStr,
    employeeId: emp.id,
    assignedShift: assignment
      ? {
          id: assignment.id,
          shiftId: assignment.shiftId,
          shiftName: assignment.shift.name,
          startTime: assignment.shift.startTime,
          endTime: assignment.shift.endTime,
        }
      : null,
    todayAttendance: attendance,
    leaveBalances: computeLeaveBalances(emp, leaves),
  };
}

async function clockIn({ userId, notes, req }) {
  const emp = await getEmployeeForUser(userId);
  const now = new Date();
  const todayStr = getColomboDateKey(now);
  const todayDate = new Date(`${todayStr}T00:00:00.000Z`);

  const existingOpen = await prisma.attendance.findFirst({
    where: { employeeId: emp.id, attendanceDate: todayDate, clockOut: null },
  });
  if (existingOpen) {
    throw new ApiError(400, 'You are already clocked in for today');
  }

  const assignment = await prisma.employeeShift.findFirst({
    where: { employeeId: emp.id, shiftDate: todayDate },
    include: { shift: true },
  });

  const metrics = evaluateAttendanceMetrics({
    clockIn: now,
    shiftStartTime: assignment?.shift?.startTime || null,
    shiftEndTime: assignment?.shift?.endTime || null,
  });

  const record = await prisma.attendance.create({
    data: {
      employeeId: emp.id,
      employeeShiftId: assignment?.id || null,
      attendanceDate: todayDate,
      clockIn: now,
      lateMinutes: metrics.lateMinutes,
      status: metrics.status,
      notes: notes || null,
    },
  });

  await recordAuditLog({
    userId,
    action: 'CLOCK_IN',
    module: 'Attendance',
    entityType: 'Attendance',
    entityId: record.id,
    newValues: { date: todayStr, lateMinutes: metrics.lateMinutes, status: metrics.status },
    req,
  });

  return record;
}

async function clockOut({ userId, notes, req }) {
  const emp = await getEmployeeForUser(userId);
  const now = new Date();

  const openRecord = await prisma.attendance.findFirst({
    where: { employeeId: emp.id, clockOut: null },
    include: { employeeShift: { include: { shift: true } } },
    orderBy: { clockIn: 'desc' },
  });
  if (!openRecord) {
    throw new ApiError(400, 'No active clock-in session found');
  }

  const metrics = evaluateAttendanceMetrics({
    clockIn: openRecord.clockIn,
    clockOut: now,
    shiftStartTime: openRecord.employeeShift?.shift?.startTime || null,
    shiftEndTime: openRecord.employeeShift?.shift?.endTime || null,
  });

  const updated = await prisma.attendance.update({
    where: { id: openRecord.id },
    data: {
      clockOut: now,
      workedMinutes: metrics.workedMinutes,
      lateMinutes: metrics.lateMinutes,
      earlyDepartureMinutes: metrics.earlyDepartureMinutes,
      overtimeMinutes: metrics.overtimeMinutes,
      status: metrics.status,
      notes: notes || openRecord.notes,
    },
  });

  if (openRecord.employeeShiftId) {
    await prisma.employeeShift.update({
      where: { id: openRecord.employeeShiftId },
      data: { status: 'COMPLETED' },
    });
  }

  await recordAuditLog({
    userId,
    action: 'CLOCK_OUT',
    module: 'Attendance',
    entityType: 'Attendance',
    entityId: updated.id,
    newValues: {
      workedMinutes: metrics.workedMinutes,
      earlyDepartureMinutes: metrics.earlyDepartureMinutes,
      overtimeMinutes: metrics.overtimeMinutes,
    },
    req,
  });

  return updated;
}

// ==================== ATTENDANCE LISTING & REPORTS ====================

async function listAttendance({ date = '', month = '', employeeId = null, canViewAll = false, userId }) {
  let scopedEmpId = employeeId ? Number(employeeId) : null;
  if (!canViewAll) {
    const emp = await getEmployeeForUser(userId);
    scopedEmpId = emp.id;
  }

  const where = {
    ...(scopedEmpId ? { employeeId: scopedEmpId } : {}),
  };

  if (date) {
    where.attendanceDate = new Date(`${date}T00:00:00.000Z`);
  } else if (month) {
    const [y, m] = month.split('-').map(Number);
    where.attendanceDate = {
      gte: new Date(Date.UTC(y, m - 1, 1)),
      lte: new Date(Date.UTC(y, m, 0)),
    };
  }

  const rows = await prisma.attendance.findMany({
    where,
    orderBy: [{ attendanceDate: 'desc' }, { clockIn: 'desc' }],
    take: 150,
    include: {
      employee: { select: { id: true, employeeCode: true, fullName: true, department: { select: { name: true } } } },
      employeeShift: { include: { shift: { select: { name: true, startTime: true, endTime: true } } } },
    },
  });

  const summary = {
    totalRecords: rows.length,
    presentCount: rows.filter((r) => r.status === 'PRESENT').length,
    lateCount: rows.filter((r) => r.status === 'LATE').length,
    earlyDepartureCount: rows.filter((r) => r.earlyDepartureMinutes > 0).length,
    totalOvertimeMinutes: rows.reduce((s, r) => s + (r.overtimeMinutes || 0), 0),
    totalWorkedMinutes: rows.reduce((s, r) => s + (r.workedMinutes || 0), 0),
  };

  return {
    summary,
    items: rows.map((r) => ({
      id: r.id,
      employeeId: r.employeeId,
      employeeCode: r.employee.employeeCode,
      employeeName: r.employee.fullName,
      departmentName: r.employee.department?.name || '—',
      attendanceDate: r.attendanceDate,
      shiftName: r.employeeShift?.shift?.name || 'Unscheduled',
      clockIn: r.clockIn,
      clockOut: r.clockOut,
      workedMinutes: r.workedMinutes,
      lateMinutes: r.lateMinutes,
      earlyDepartureMinutes: r.earlyDepartureMinutes,
      overtimeMinutes: r.overtimeMinutes,
      status: r.status,
      notes: r.notes,
    })),
  };
}

// ==================== ATTENDANCE CORRECTIONS ====================

async function listCorrections({ canViewAll, userId }) {
  let empId = null;
  if (!canViewAll) {
    const emp = await getEmployeeForUser(userId);
    empId = emp.id;
  }

  const rows = await prisma.attendanceCorrection.findMany({
    where: empId ? { employeeId: empId } : {},
    orderBy: { createdAt: 'desc' },
    take: 80,
    include: {
      employee: { select: { fullName: true, employeeCode: true } },
      attendance: { select: { attendanceDate: true, clockIn: true, clockOut: true } },
    },
  });

  return rows.map((c) => ({
    id: c.id,
    attendanceId: c.attendanceId,
    employeeName: c.employee.fullName,
    employeeCode: c.employee.employeeCode,
    attendanceDate: c.attendance.attendanceDate,
    originalClockIn: c.attendance.clockIn,
    originalClockOut: c.attendance.clockOut,
    requestedClockIn: c.requestedClockIn,
    requestedClockOut: c.requestedClockOut,
    reason: c.reason,
    status: c.status,
    createdAt: c.createdAt,
  }));
}

async function requestCorrection({ data, userId, req }) {
  const emp = await getEmployeeForUser(userId);
  const att = await prisma.attendance.findUnique({ where: { id: data.attendanceId } });
  if (!att) throw new ApiError(404, 'Attendance record not found');

  const created = await prisma.attendanceCorrection.create({
    data: {
      attendanceId: data.attendanceId,
      employeeId: emp.id,
      requestedClockIn: data.requestedClockIn ? new Date(data.requestedClockIn) : null,
      requestedClockOut: data.requestedClockOut ? new Date(data.requestedClockOut) : null,
      reason: data.reason,
      status: 'PENDING',
    },
  });

  await recordAuditLog({
    userId,
    action: 'REQUEST_ATTENDANCE_CORRECTION',
    module: 'Attendance',
    entityType: 'AttendanceCorrection',
    entityId: created.id,
    newValues: { attendanceId: data.attendanceId, reason: data.reason },
    req,
  });

  return created;
}

async function reviewCorrection({ id, decision, actorId, req }) {
  const corr = await prisma.attendanceCorrection.findUnique({
    where: { id },
    include: { attendance: { include: { employeeShift: { include: { shift: true } } } } },
  });
  if (!corr) throw new ApiError(404, 'Correction request not found');
  if (corr.status !== 'PENDING') throw new ApiError(400, `Already ${corr.status}`);

  const nextStatus = decision === 'APPROVE' ? 'APPROVED' : 'REJECTED';

  await prisma.$transaction(async (tx) => {
    await tx.attendanceCorrection.update({
      where: { id },
      data: { status: nextStatus, reviewedById: actorId, reviewedAt: new Date() },
    });

    if (nextStatus === 'APPROVED') {
      const nextIn = corr.requestedClockIn || corr.attendance.clockIn;
      const nextOut = corr.requestedClockOut || corr.attendance.clockOut;
      const metrics = evaluateAttendanceMetrics({
        clockIn: nextIn,
        clockOut: nextOut,
        shiftStartTime: corr.attendance.employeeShift?.shift?.startTime || null,
        shiftEndTime: corr.attendance.employeeShift?.shift?.endTime || null,
      });

      await tx.attendance.update({
        where: { id: corr.attendanceId },
        data: {
          clockIn: nextIn,
          clockOut: nextOut,
          workedMinutes: metrics.workedMinutes,
          lateMinutes: metrics.lateMinutes,
          earlyDepartureMinutes: metrics.earlyDepartureMinutes,
          overtimeMinutes: metrics.overtimeMinutes,
          status: metrics.status,
          notes: `Corrected (approved): ${corr.reason}`,
        },
      });
    }
  });

  await recordAuditLog({
    userId: actorId,
    action: `CORRECTION_${nextStatus}`,
    module: 'Attendance',
    entityType: 'AttendanceCorrection',
    entityId: id,
    req,
  });

  return { id, status: nextStatus };
}

// ==================== SHIFTS, SCHEDULES & CHANGE REQUESTS ====================

async function listShifts() {
  return prisma.shift.findMany({ where: { isActive: true }, orderBy: { startTime: 'asc' } });
}

async function createShift({ data, actorId, req }) {
  const branch = await prisma.branch.findFirst({ where: { isDefault: true, deletedAt: null } });
  const shift = await prisma.shift.create({
    data: {
      branchId: branch?.id || null,
      name: data.name,
      shiftType: data.shiftType || 'CUSTOM',
      startTime: data.startTime,
      endTime: data.endTime,
    },
  });

  await recordAuditLog({
    userId: actorId,
    action: 'CREATE_SHIFT',
    module: 'Attendance',
    entityType: 'Shift',
    entityId: shift.id,
    newValues: shift,
    req,
  });
  return shift;
}

async function listSchedule({ startDate = '', endDate = '', canViewAll = false, userId }) {
  let empId = null;
  if (!canViewAll) {
    const emp = await getEmployeeForUser(userId);
    empId = emp.id;
  }

  const where = {
    ...(empId ? { employeeId: empId } : {}),
    ...(startDate && endDate
      ? {
          shiftDate: {
            gte: new Date(`${startDate}T00:00:00.000Z`),
            lte: new Date(`${endDate}T00:00:00.000Z`),
          },
        }
      : {}),
  };

  const rows = await prisma.employeeShift.findMany({
    where,
    orderBy: [{ shiftDate: 'asc' }, { shiftId: 'asc' }],
    include: {
      employee: { select: { id: true, employeeCode: true, fullName: true } },
      shift: { select: { id: true, name: true, shiftType: true, startTime: true, endTime: true } },
    },
  });

  return rows.map((r) => ({
    id: r.id,
    employeeId: r.employeeId,
    employeeName: r.employee.fullName,
    employeeCode: r.employee.employeeCode,
    shiftId: r.shiftId,
    shiftName: r.shift.name,
    shiftType: r.shift.shiftType,
    startTime: r.shift.startTime,
    endTime: r.shift.endTime,
    shiftDate: r.shiftDate,
    status: r.status,
    notes: r.notes,
  }));
}

async function assignShift({ data, actorId, req }) {
  const shiftDate = new Date(`${data.shiftDate}T00:00:00.000Z`);
  const assignment = await prisma.employeeShift.upsert({
    where: {
      employeeId_shiftDate_shiftId: {
        employeeId: data.employeeId,
        shiftDate,
        shiftId: data.shiftId,
      },
    },
    update: { notes: data.notes || null, status: 'SCHEDULED' },
    create: {
      employeeId: data.employeeId,
      shiftId: data.shiftId,
      shiftDate,
      notes: data.notes || null,
      status: 'SCHEDULED',
    },
  });

  await recordAuditLog({
    userId: actorId,
    action: 'ASSIGN_SHIFT',
    module: 'Attendance',
    entityType: 'EmployeeShift',
    entityId: assignment.id,
    newValues: data,
    req,
  });

  return assignment;
}

async function listShiftChangeRequests({ canViewAll, userId }) {
  let empId = null;
  if (!canViewAll) {
    const emp = await getEmployeeForUser(userId);
    empId = emp.id;
  }

  const rows = await prisma.shiftChangeRequest.findMany({
    where: empId ? { employeeId: empId } : {},
    orderBy: { createdAt: 'desc' },
    include: {
      employee: { select: { fullName: true, employeeCode: true } },
      requestedShift: { select: { name: true, startTime: true, endTime: true } },
    },
  });

  return rows.map((r) => ({
    id: r.id,
    employeeName: r.employee.fullName,
    employeeCode: r.employee.employeeCode,
    requestedShiftName: `${r.requestedShift.name} (${r.requestedShift.startTime}-${r.requestedShift.endTime})`,
    requestedDate: r.requestedDate,
    reason: r.reason,
    status: r.status,
    createdAt: r.createdAt,
  }));
}

async function requestShiftChange({ data, userId, req }) {
  const emp = await getEmployeeForUser(userId);
  const created = await prisma.shiftChangeRequest.create({
    data: {
      employeeId: emp.id,
      employeeShiftId: data.employeeShiftId || null,
      requestedShiftId: data.requestedShiftId,
      requestedDate: new Date(`${data.requestedDate}T00:00:00.000Z`),
      reason: data.reason,
      status: 'PENDING',
    },
  });

  await recordAuditLog({
    userId,
    action: 'REQUEST_SHIFT_CHANGE',
    module: 'Attendance',
    entityType: 'ShiftChangeRequest',
    entityId: created.id,
    newValues: data,
    req,
  });
  return created;
}

async function reviewShiftChange({ id, decision, actorId, req }) {
  const reqRec = await prisma.shiftChangeRequest.findUnique({ where: { id } });
  if (!reqRec) throw new ApiError(404, 'Shift change request not found');
  if (reqRec.status !== 'PENDING') throw new ApiError(400, `Already ${reqRec.status}`);

  const nextStatus = decision === 'APPROVE' ? 'APPROVED' : 'REJECTED';

  await prisma.$transaction(async (tx) => {
    await tx.shiftChangeRequest.update({
      where: { id },
      data: { status: nextStatus, reviewedById: actorId, reviewedAt: new Date() },
    });

    if (nextStatus === 'APPROVED') {
      if (reqRec.employeeShiftId) {
        await tx.employeeShift.update({
          where: { id: reqRec.employeeShiftId },
          data: { shiftId: reqRec.requestedShiftId, shiftDate: reqRec.requestedDate },
        });
      } else {
        await tx.employeeShift.upsert({
          where: {
            employeeId_shiftDate_shiftId: {
              employeeId: reqRec.employeeId,
              shiftDate: reqRec.requestedDate,
              shiftId: reqRec.requestedShiftId,
            },
          },
          update: { status: 'SCHEDULED' },
          create: {
            employeeId: reqRec.employeeId,
            shiftId: reqRec.requestedShiftId,
            shiftDate: reqRec.requestedDate,
            status: 'SCHEDULED',
          },
        });
      }
    }
  });

  await recordAuditLog({
    userId: actorId,
    action: `SHIFT_CHANGE_${nextStatus}`,
    module: 'Attendance',
    entityType: 'ShiftChangeRequest',
    entityId: id,
    req,
  });

  return { id, status: nextStatus };
}

// ==================== LEAVE MANAGEMENT ====================

async function listLeaveRequests({ canViewAll, userId }) {
  let empId = null;
  if (!canViewAll) {
    const emp = await getEmployeeForUser(userId);
    empId = emp.id;
  }

  const rows = await prisma.leaveRequest.findMany({
    where: empId ? { employeeId: empId } : {},
    orderBy: { createdAt: 'desc' },
    take: 100,
    include: {
      employee: { select: { fullName: true, employeeCode: true } },
      approvedBy: { select: { email: true, employee: { select: { fullName: true } } } },
    },
  });

  return rows.map((l) => ({
    id: l.id,
    employeeName: l.employee.fullName,
    employeeCode: l.employee.employeeCode,
    leaveType: l.leaveType,
    startDate: l.startDate,
    endDate: l.endDate,
    days: calculateLeaveDays(l.startDate, l.endDate),
    reason: l.reason,
    status: l.status,
    reviewedBy: l.approvedBy?.employee?.fullName || l.approvedBy?.email || null,
    createdAt: l.createdAt,
  }));
}

async function applyLeave({ data, userId, req }) {
  const emp = await getEmployeeForUser(userId);
  const start = new Date(`${data.startDate}T00:00:00.000Z`);
  const end = new Date(`${data.endDate}T00:00:00.000Z`);
  if (end < start) throw new ApiError(400, 'End date must be on or after start date');

  const days = calculateLeaveDays(start, end);
  const approvedLeaves = await prisma.leaveRequest.findMany({
    where: { employeeId: emp.id, status: 'APPROVED' },
  });
  const balances = computeLeaveBalances(emp, approvedLeaves);
  const bal = balances[data.leaveType];
  if (bal && bal.remaining !== null && days > bal.remaining) {
    throw new ApiError(400, `Insufficient ${data.leaveType} leave balance (${bal.remaining} day(s) remaining)`);
  }

  const created = await prisma.leaveRequest.create({
    data: {
      employeeId: emp.id,
      leaveType: data.leaveType,
      startDate: start,
      endDate: end,
      reason: data.reason,
      status: 'PENDING',
    },
  });

  await recordAuditLog({
    userId,
    action: 'APPLY_LEAVE',
    module: 'Attendance',
    entityType: 'LeaveRequest',
    entityId: created.id,
    newValues: { leaveType: data.leaveType, days },
    req,
  });

  return created;
}

async function reviewLeave({ id, decision, actorId, req }) {
  const leave = await prisma.leaveRequest.findUnique({ where: { id } });
  if (!leave) throw new ApiError(404, 'Leave request not found');
  if (leave.status !== 'PENDING') throw new ApiError(400, `Leave request is already ${leave.status}`);

  const nextStatus = decision === 'APPROVE' ? 'APPROVED' : 'REJECTED';

  await prisma.leaveRequest.update({
    where: { id },
    data: { status: nextStatus, approvedById: actorId, reviewedAt: new Date() },
  });

  await recordAuditLog({
    userId: actorId,
    action: `LEAVE_${nextStatus}`,
    module: 'Attendance',
    entityType: 'LeaveRequest',
    entityId: id,
    req,
  });

  return { id, status: nextStatus };
}

module.exports = {
  getMyTodayStatus,
  clockIn,
  clockOut,
  listAttendance,
  listCorrections,
  requestCorrection,
  reviewCorrection,
  listShifts,
  createShift,
  listSchedule,
  assignShift,
  listShiftChangeRequests,
  requestShiftChange,
  reviewShiftChange,
  listLeaveRequests,
  applyLeave,
  reviewLeave,
};
