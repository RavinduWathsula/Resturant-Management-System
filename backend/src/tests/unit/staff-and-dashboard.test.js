const { formatStaff } = require('../../modules/staff/staff.service');
const {
  createStaffSchema,
  updateStaffSchema,
  resetPasswordSchema,
  uploadAvatarSchema,
} = require('../../modules/staff/staff.validation');
const {
  getColomboDayBounds,
  buildDailySalesBuckets,
  buildWeeklySalesBuckets,
  buildMonthlyRevenueBuckets,
} = require('../../modules/dashboard/dashboard.service');

describe('Phase 05 — Staff Management & Admin Dashboard Tests', () => {
  const sampleUserRecord = {
    id: 10,
    username: 'kasun.p',
    email: 'kasun@ceylonspice.lk',
    isActive: true,
    lastLoginAt: null,
    createdAt: new Date('2026-01-10T08:00:00Z'),
    role: { id: 3, name: 'Restaurant Manager' },
    employee: {
      id: 2,
      employeeCode: 'EMP-0002',
      fullName: 'Kasun Perera',
      position: 'Floor Manager',
      profileImageUrl: '/uploads/avatars/emp-2.png',
      phone: '+94 77 201 1122',
      address: 'Colombo 03',
      hireDate: new Date('2026-01-01'),
      salary: '185000.00',
      employmentType: 'FULL_TIME',
      status: 'ACTIVE',
      emergencyContact: 'Nimal +94 77 000 0000',
      department: { id: 1, name: 'Management' },
    },
  };

  test('formatStaff strictly hides salary when caller lacks staff.salary permission', () => {
    const unauthorized = formatStaff(sampleUserRecord, { canViewSalary: false });
    expect(unauthorized.profile.salary).toBeUndefined();
    expect(unauthorized.profile.position).toBe('Floor Manager');
    expect(unauthorized.profile.department.name).toBe('Management');

    const authorized = formatStaff(sampleUserRecord, { canViewSalary: true });
    expect(authorized.profile.salary).toBe(185000);
  });

  test('staff validation schemas enforce create, update, reset-password, and avatar rules', () => {
    const created = createStaffSchema.safeParse({
      username: 'dilshan_s',
      email: 'dilshan@ceylonspice.lk',
      password: 'Password123',
      roleId: 5,
      departmentId: 2,
      fullName: 'Dilshan Silva',
      position: 'Senior Waiter',
      salary: 68000,
    });
    expect(created.success).toBe(true);

    const updated = updateStaffSchema.safeParse({
      position: 'Lead Waiter',
      status: 'ACTIVE',
      isActive: false,
    });
    expect(updated.success).toBe(true);

    expect(resetPasswordSchema.safeParse({ newPassword: 'weak' }).success).toBe(false);
    expect(resetPasswordSchema.safeParse({ newPassword: 'ResetPass1' }).success).toBe(true);

    expect(
      uploadAvatarSchema.safeParse({ dataUrl: 'data:image/png;base64,iVBORw0KGgo=' }).success
    ).toBe(true);
    expect(
      uploadAvatarSchema.safeParse({ dataUrl: 'data:image/svg+xml;base64,PHN2Zz4=' }).success
    ).toBe(false);
  });

  test('dashboard Asia/Colombo day bounds and sales chart bucket helpers aggregate LKR accurately', () => {
    const { startOfDay, endOfDay } = getColomboDayBounds(new Date('2026-06-15T10:00:00Z'));
    expect(endOfDay.getTime() - startOfDay.getTime()).toBe(86399999);

    const daily = buildDailySalesBuckets(
      [
        { paidAt: new Date(startOfDay.getTime() + 60 * 60 * 1000), amount: '4500.50' },
        { paidAt: new Date(startOfDay.getTime() + 90 * 60 * 1000), amount: '2499.50' },
      ],
      startOfDay
    );
    expect(daily).toHaveLength(12);
    expect(daily[0].value).toBe(7000);

    const weekly = buildWeeklySalesBuckets([{ paidAt: new Date(), amount: '12500.00' }]);
    expect(weekly).toHaveLength(7);
    expect(weekly[weekly.length - 1].value).toBe(12500);

    const monthly = buildMonthlyRevenueBuckets([{ paidAt: new Date(), amount: '95000.00' }]);
    expect(monthly).toHaveLength(6);
    expect(monthly[monthly.length - 1].value).toBe(95000);
  });
});
