const {
  loginSchema,
  changePasswordSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
} = require('../../modules/auth/auth.validation');
const { createStaffSchema } = require('../../modules/staff/staff.validation');
const { updateSettingsSchema } = require('../../modules/settings/settings.validation');

describe('Validation Schema Unit Tests', () => {
  test('loginSchema supports both email and username identifiers', () => {
    const byEmail = loginSchema.safeParse({ identifier: '  OWNER@RMS.LOCAL ', password: 'secret' });
    expect(byEmail.success).toBe(true);
    expect(byEmail.data.identifier).toBe('owner@rms.local');

    const byUsername = loginSchema.safeParse({ identifier: 'Waiter01', password: 'secret', rememberMe: false });
    expect(byUsername.success).toBe(true);
    expect(byUsername.data.identifier).toBe('waiter01');
    expect(byUsername.data.rememberMe).toBe(false);

    const invalid = loginSchema.safeParse({ identifier: '', password: 'secret' });
    expect(invalid.success).toBe(false);
  });

  test('forgotPasswordSchema and resetPasswordSchema validate inputs', () => {
    expect(forgotPasswordSchema.safeParse({ identifier: 'owner' }).success).toBe(true);
    expect(forgotPasswordSchema.safeParse({ identifier: '' }).success).toBe(false);

    expect(
      resetPasswordSchema.safeParse({ token: 'a'.repeat(32), newPassword: 'StrongPassword1' }).success
    ).toBe(true);
    expect(
      resetPasswordSchema.safeParse({ token: 'short', newPassword: 'weak' }).success
    ).toBe(false);
  });

  test('changePasswordSchema enforces strong passwords', () => {
    const weak = changePasswordSchema.safeParse({
      currentPassword: 'old',
      newPassword: 'weak',
    });
    expect(weak.success).toBe(false);

    const strong = changePasswordSchema.safeParse({
      currentPassword: 'old',
      newPassword: 'NewPassword1',
    });
    expect(strong.success).toBe(true);
  });

  test('createStaffSchema requires valid roleId and password policy', () => {
    const res = createStaffSchema.safeParse({
      email: 'waiter@rms.local',
      password: 'Waiter@123',
      roleId: 3,
      fullName: 'Jordan Smith',
    });
    expect(res.success).toBe(true);
  });

  test('updateSettingsSchema validates tax and service charge bounds', () => {
    const bad = updateSettingsSchema.safeParse({
      name: 'Bistro',
      currencyCode: 'USD',
      currencySymbol: '$',
      taxRate: 150,
      serviceChargeRate: 5,
    });
    expect(bad.success).toBe(false);
  });
});
