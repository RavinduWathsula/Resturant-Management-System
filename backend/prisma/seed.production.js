const bcrypt = require('bcryptjs');
const { PERMISSIONS, DEFAULT_ROLES } = require('../src/config/rbac');

const DEFAULT_DEPARTMENTS = [
  { name: 'Management', description: 'Executive leadership and restaurant management' },
  { name: 'Front of House', description: 'Waiters, receptionists, and guest service' },
  { name: 'Kitchen', description: 'Head chefs, line cooks, and kitchen staff' },
  { name: 'Cashier & Billing', description: 'POS terminals and cash handling' },
  { name: 'Inventory & Procurement', description: 'Stock control, receiving, and supplier coordination' },
  { name: 'Finance & Accounting', description: 'Accounts, expenses, tax compliance, and reporting' },
  { name: 'Human Resources', description: 'Staff onboarding, payroll, shifts, and leave' },
];

async function seedProduction(prisma) {
  console.log('[PRODUCTION SEED] Starting baseline seed...');

  // 1. Default Branch (multi-branch ready)
  const mainBranch = await prisma.branch.upsert({
    where: { code: 'CMB-MAIN' },
    update: {},
    create: {
      code: 'CMB-MAIN',
      name: 'Colombo Flagship Branch',
      address: '42 Galle Road, Colombo 03, Sri Lanka',
      phone: '+94 11 234 5678',
      email: 'colombo@restrocore.lk',
      timezone: 'Asia/Colombo',
      currencyCode: 'LKR',
      isDefault: true,
      isActive: true,
    },
  });

  // 2. Departments
  const deptMap = new Map();
  for (const dept of DEFAULT_DEPARTMENTS) {
    const record = await prisma.department.upsert({
      where: { name: dept.name },
      update: { description: dept.description },
      create: dept,
    });
    deptMap.set(dept.name, record);
  }

  // 3. Permissions
  const permMap = new Map();
  for (const perm of PERMISSIONS) {
    const record = await prisma.permission.upsert({
      where: { key: perm.key },
      update: { module: perm.module, description: perm.description },
      create: perm,
    });
    permMap.set(perm.key, record.id);
  }

  // 4. All 11 System Roles & Permissions
  const roleMap = new Map();
  for (const roleDef of DEFAULT_ROLES) {
    const role = await prisma.role.upsert({
      where: { name: roleDef.name },
      update: { description: roleDef.description, isSystem: roleDef.isSystem },
      create: {
        name: roleDef.name,
        description: roleDef.description,
        isSystem: roleDef.isSystem,
      },
    });
    roleMap.set(roleDef.name, role);

    for (const key of roleDef.permissions) {
      const permissionId = permMap.get(key);
      if (permissionId) {
        await prisma.rolePermission.upsert({
          where: { roleId_permissionId: { roleId: role.id, permissionId } },
          update: {},
          create: { roleId: role.id, permissionId },
        });
      }
    }
  }

  // 5. Default System Settings (Asia/Colombo & LKR)
  await prisma.systemSetting.upsert({
    where: { branchId: mainBranch.id },
    update: {},
    create: {
      branchId: mainBranch.id,
      name: 'Ceylon Spice Kitchen & Grill',
      tagline: 'Authentic Dining & Modern Hospitality',
      address: '42 Galle Road, Colombo 03, Sri Lanka',
      phone: '+94 11 234 5678',
      email: 'hello@ceylonspice.lk',
      timezone: 'Asia/Colombo',
      currencyCode: 'LKR',
      currencySymbol: 'Rs.',
      taxRate: 18.0,
      serviceChargeRate: 10.0,
      receiptFooter: 'Thank you for dining with us! All prices in LKR.',
      openingHoursJson: {
        monday: { open: '10:00', close: '22:30', closed: false },
        tuesday: { open: '10:00', close: '22:30', closed: false },
        wednesday: { open: '10:00', close: '22:30', closed: false },
        thursday: { open: '10:00', close: '22:30', closed: false },
        friday: { open: '10:00', close: '23:30', closed: false },
        saturday: { open: '10:00', close: '23:30', closed: false },
        sunday: { open: '10:00', close: '22:30', closed: false },
      },
    },
  });

  // 6. Default Tax Settings
  const taxes = [
    { name: 'VAT (18%)', ratePercent: 18.0, isInclusive: false, appliesTo: 'ALL' },
    { name: 'Service Charge (10%)', ratePercent: 10.0, isInclusive: false, appliesTo: 'DINE_IN' },
  ];
  for (const tax of taxes) {
    await prisma.taxSetting.upsert({
      where: { name: tax.name },
      update: {},
      create: tax,
    });
  }

  // 7. Default Super Admin & Owner accounts
  const initialAdmins = [
    {
      username: 'superadmin',
      email: 'superadmin.rms@gmail.com',
      password: process.env.SEED_SUPERADMIN_PASSWORD || 'SuperAdmin@2026!',
      role: 'Super Admin',
      code: 'EMP-0000',
      fullName: 'Platform Super Admin',
      phone: '+94 77 100 0000',
    },
    {
      username: 'owner',
      email: 'owner.rms@gmail.com',
      password: process.env.SEED_OWNER_PASSWORD || 'OwnerRms@2026!',
      role: 'Owner',
      code: 'EMP-0001',
      fullName: 'Restaurant Owner',
      phone: '+94 77 100 0001',
    },
  ];

  for (const admin of initialAdmins) {
    const passwordHash = await bcrypt.hash(admin.password, 12);
    const existing = await prisma.user.findFirst({
      where: { OR: [{ username: admin.username }, { email: admin.email }] },
    });
    if (existing) {
      await prisma.user.update({
        where: { id: existing.id },
        data: {
          username: admin.username,
          email: admin.email,
          passwordHash,
          roleId: roleMap.get(admin.role).id,
          isActive: true,
        },
      });
    } else {
      await prisma.user.create({
        data: {
          username: admin.username,
          email: admin.email,
          passwordHash,
          roleId: roleMap.get(admin.role).id,
          isActive: true,
          employee: {
            create: {
              branchId: mainBranch.id,
              departmentId: deptMap.get('Management').id,
              employeeCode: admin.code,
              fullName: admin.fullName,
              phone: admin.phone,
              employmentType: 'FULL_TIME',
              status: 'ACTIVE',
              salary: 0,
            },
          },
        },
      });
    }
  }

  // 8. Default Shifts
  const defaultShifts = [
    { name: 'Morning Shift', startTime: '08:00', endTime: '16:00' },
    { name: 'Evening Shift', startTime: '15:00', endTime: '23:00' },
    { name: 'Night Shift', startTime: '22:00', endTime: '06:00' },
  ];
  for (const shift of defaultShifts) {
    await prisma.shift.upsert({
      where: { branchId_name: { branchId: mainBranch.id, name: shift.name } },
      update: {},
      create: { branchId: mainBranch.id, ...shift },
    });
  }

  // 9. Default Expense Categories
  const defaultExpenseCategories = [
    { name: 'Rent', description: 'Monthly restaurant premises lease and rent' },
    { name: 'Electricity', description: 'CEB / LECO power and generator fuel bills' },
    { name: 'Water', description: 'NWSDB water supply and filtration charges' },
    { name: 'Internet', description: 'Fiber broadband, POS connectivity, and phone bills' },
    { name: 'Salaries', description: 'Staff salaries, EPF/ETF, overtime, and allowances' },
    { name: 'Equipment', description: 'Kitchen appliances, POS hardware, and utensils' },
    { name: 'Maintenance', description: 'Repairs, AC servicing, plumbing, and electrical' },
    { name: 'Cleaning', description: 'Sanitation supplies, pest control, and waste disposal' },
    { name: 'Transportation', description: 'Delivery fuel, courier fees, and procurement transport' },
    { name: 'Other expenses', description: 'Miscellaneous operational and administrative costs' },
  ];
  for (const cat of defaultExpenseCategories) {
    await prisma.expenseCategory.upsert({
      where: { name: cat.name },
      update: { description: cat.description },
      create: cat,
    });
  }

  console.log(
    `[PRODUCTION SEED] Completed: 1 branch, ${DEFAULT_DEPARTMENTS.length} departments, ${PERMISSIONS.length} permissions, ${DEFAULT_ROLES.length} system roles.`
  );

  return { mainBranch, deptMap, roleMap };
}

module.exports = { seedProduction };
