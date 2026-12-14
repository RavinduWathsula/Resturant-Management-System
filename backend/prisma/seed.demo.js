const bcrypt = require('bcryptjs');

async function seedDemo(prisma, { mainBranch, deptMap, roleMap }) {
  console.log('[DEMO SEED] Seeding realistic Sri Lankan restaurant demo data (LKR)...');

  // 1. Demo Employees covering all operational roles (Gmail + strong unique passwords)
  const demoEmployees = [
    {
      username: 'manager',
      email: 'manager.rms@gmail.com',
      password: 'Manager@2026!',
      role: 'Restaurant Manager',
      department: 'Management',
      employeeCode: 'EMP-0002',
      fullName: 'Kasun Perera',
      phone: '+94 77 201 1122',
      salary: 185000.0,
    },
    {
      username: 'headchef',
      email: 'headchef.rms@gmail.com',
      password: 'HeadChef@2026!',
      role: 'Head Chef',
      department: 'Kitchen',
      employeeCode: 'EMP-0003',
      fullName: 'Nimal Fernando',
      phone: '+94 77 302 3344',
      salary: 160000.0,
    },
    {
      username: 'kitchen',
      email: 'kitchen.rms@gmail.com',
      password: 'Kitchen@2026!',
      role: 'Kitchen Staff',
      department: 'Kitchen',
      employeeCode: 'EMP-0004',
      fullName: 'Chathura Gamage',
      phone: '+94 71 312 3344',
      salary: 85000.0,
    },
    {
      username: 'waiter',
      email: 'waiter.rms@gmail.com',
      password: 'Waiter@2026!',
      role: 'Waiter',
      department: 'Front of House',
      employeeCode: 'EMP-0005',
      fullName: 'Dilshan Silva',
      phone: '+94 71 403 5566',
      salary: 68000.0,
    },
    {
      username: 'cashier',
      email: 'cashier.rms@gmail.com',
      password: 'Cashier@2026!',
      role: 'Cashier',
      department: 'Cashier & Billing',
      employeeCode: 'EMP-0006',
      fullName: 'Sanduni Jayawardena',
      phone: '+94 76 504 7788',
      salary: 75000.0,
    },
    {
      username: 'inventory',
      email: 'inventory.rms@gmail.com',
      password: 'Inventory@2026!',
      role: 'Inventory Manager',
      department: 'Inventory & Procurement',
      employeeCode: 'EMP-0007',
      fullName: 'Tharindu Bandara',
      phone: '+94 77 605 9900',
      salary: 110000.0,
    },
    {
      username: 'accountant',
      email: 'accountant.rms@gmail.com',
      password: 'Accountant@2026!',
      role: 'Accountant',
      department: 'Finance & Accounting',
      employeeCode: 'EMP-0008',
      fullName: 'Nadeesha Ratnayake',
      phone: '+94 77 655 8822',
      salary: 155000.0,
    },
    {
      username: 'hr',
      email: 'hr.rms@gmail.com',
      password: 'HrManager@2026!',
      role: 'HR Manager',
      department: 'Human Resources',
      employeeCode: 'EMP-0009',
      fullName: 'Malsha Senanayake',
      phone: '+94 76 711 4455',
      salary: 140000.0,
    },
    {
      username: 'receptionist',
      email: 'receptionist.rms@gmail.com',
      password: 'Reception@2026!',
      role: 'Receptionist',
      department: 'Front of House',
      employeeCode: 'EMP-0010',
      fullName: 'Ishara Wijesinghe',
      phone: '+94 71 706 1122',
      salary: 72000.0,
    },
  ];

  for (const emp of demoEmployees) {
    const passwordHash = await bcrypt.hash(emp.password, 12);
    const exists = await prisma.user.findFirst({
      where: { OR: [{ username: emp.username }, { email: emp.email }] },
    });
    if (exists) {
      await prisma.user.update({
        where: { id: exists.id },
        data: {
          username: emp.username,
          email: emp.email,
          passwordHash,
          roleId: roleMap.get(emp.role).id,
          isActive: true,
        },
      });
    } else {
      await prisma.user.create({
        data: {
          username: emp.username,
          email: emp.email,
          passwordHash,
          roleId: roleMap.get(emp.role).id,
          isActive: true,
          employee: {
            create: {
              branchId: mainBranch.id,
              departmentId: deptMap.get(emp.department).id,
              employeeCode: emp.employeeCode,
              fullName: emp.fullName,
              phone: emp.phone,
              salary: emp.salary,
              employmentType: 'FULL_TIME',
              status: 'ACTIVE',
            },
          },
        },
      });
    }
  }

  // 2. Demo Table Sections & Restaurant Tables
  const sectionsData = [
    { name: 'Main Dining Hall', description: 'Air-conditioned indoor dining', sortOrder: 1 },
    { name: 'Garden Terrace', description: 'Open-air courtyard seating', sortOrder: 2 },
    { name: 'VIP Lounge', description: 'Private family and corporate rooms', sortOrder: 3 },
  ];

  const sectionMap = new Map();
  for (const sec of sectionsData) {
    const record = await prisma.tableSection.upsert({
      where: { branchId_name: { branchId: mainBranch.id, name: sec.name } },
      update: {},
      create: { branchId: mainBranch.id, ...sec },
    });
    sectionMap.set(sec.name, record);
  }

  const tablesData = [
    { section: 'Main Dining Hall', tableNumber: 'T-01', capacity: 2, posX: 1, posY: 1 },
    { section: 'Main Dining Hall', tableNumber: 'T-02', capacity: 4, posX: 2, posY: 1 },
    { section: 'Main Dining Hall', tableNumber: 'T-03', capacity: 4, posX: 3, posY: 1 },
    { section: 'Main Dining Hall', tableNumber: 'T-04', capacity: 6, posX: 1, posY: 2 },
    { section: 'Garden Terrace', tableNumber: 'G-01', capacity: 4, posX: 1, posY: 1 },
    { section: 'Garden Terrace', tableNumber: 'G-02', capacity: 6, posX: 2, posY: 1 },
    { section: 'VIP Lounge', tableNumber: 'V-01', capacity: 8, posX: 1, posY: 1 },
    { section: 'VIP Lounge', tableNumber: 'V-02', capacity: 10, posX: 2, posY: 1 },
  ];

  for (const tbl of tablesData) {
    await prisma.restaurantTable.upsert({
      where: { branchId_tableNumber: { branchId: mainBranch.id, tableNumber: tbl.tableNumber } },
      update: {},
      create: {
        branchId: mainBranch.id,
        sectionId: sectionMap.get(tbl.section).id,
        tableNumber: tbl.tableNumber,
        capacity: tbl.capacity,
        posX: tbl.posX,
        posY: tbl.posY,
        status: 'AVAILABLE',
      },
    });
  }

  // 3. Demo Menu Categories, Items, Variants & Modifiers (LKR)
  const categoriesData = [
    { name: 'Starters & Short Eats', sortOrder: 1 },
    { name: 'Rice & Kottu', sortOrder: 2 },
    { name: 'Signature Mains', sortOrder: 3 },
    { name: 'Beverages', sortOrder: 4 },
    { name: 'Desserts', sortOrder: 5 },
  ];

  const catMap = new Map();
  for (const cat of categoriesData) {
    const record = await prisma.menuCategory.upsert({
      where: { name: cat.name },
      update: {},
      create: cat,
    });
    catMap.set(cat.name, record);
  }

  const menuItemsData = [
    {
      sku: 'MNU-STR-01',
      category: 'Starters & Short Eats',
      name: 'Hot Butter Cuttlefish',
      description: 'Crispy battered calamari tossed in chilli garlic butter and spring onions.',
      basePrice: 2450.0,
      costPrice: 980.0,
      prepTimeMins: 14,
      station: 'MAIN_KITCHEN',
      isVeg: false,
      variants: [
        { name: 'Regular', price: 2450.0, isDefault: true },
        { name: 'Sharing Platter', price: 4200.0, isDefault: false },
      ],
    },
    {
      sku: 'MNU-KOT-01',
      category: 'Rice & Kottu',
      name: 'Cheese Chicken Kottu Roti',
      description: 'Chopped godamba roti stir-fried with spiced roast chicken, vegetables, and creamy cheese sauce.',
      basePrice: 1850.0,
      costPrice: 720.0,
      prepTimeMins: 15,
      station: 'MAIN_KITCHEN',
      isVeg: false,
      variants: [
        { name: 'Regular', price: 1850.0, isDefault: true },
        { name: 'Large', price: 2450.0, isDefault: false },
      ],
    },
    {
      sku: 'MNU-RIC-02',
      category: 'Rice & Kottu',
      name: 'Seafood Nasi Goreng',
      description: 'Indonesian-style spiced fried rice with prawns, cuttlefish, and fried egg.',
      basePrice: 2200.0,
      costPrice: 890.0,
      prepTimeMins: 16,
      station: 'MAIN_KITCHEN',
      isVeg: false,
      variants: [{ name: 'Standard', price: 2200.0, isDefault: true }],
    },
    {
      sku: 'MNU-MNS-01',
      category: 'Signature Mains',
      name: 'Grilled Seer Fish Steak',
      description: 'Char-grilled Lankan seer fish served with herb butter, garlic mash, and sauteed greens.',
      basePrice: 3600.0,
      costPrice: 1550.0,
      prepTimeMins: 20,
      station: 'GRILL',
      isVeg: false,
      variants: [{ name: 'Standard', price: 3600.0, isDefault: true }],
    },
    {
      sku: 'MNU-BEV-01',
      category: 'Beverages',
      name: 'Chilled King Coconut (Thambili)',
      description: 'Freshly chilled Sri Lankan golden king coconut.',
      basePrice: 450.0,
      costPrice: 150.0,
      prepTimeMins: 3,
      station: 'BEVERAGE_BAR',
      isVeg: true,
      variants: [{ name: 'Whole Nut', price: 450.0, isDefault: true }],
    },
    {
      sku: 'MNU-DES-01',
      category: 'Desserts',
      name: 'Traditional Watalappan',
      description: 'Rich spiced kithul jaggery and coconut custard topped with roasted cashews.',
      basePrice: 850.0,
      costPrice: 290.0,
      prepTimeMins: 5,
      station: 'DESSERT',
      isVeg: true,
      variants: [{ name: 'Single Portion', price: 850.0, isDefault: true }],
    },
  ];

  const menuItemMap = new Map();
  for (const item of menuItemsData) {
    const record = await prisma.menuItem.upsert({
      where: { sku: item.sku },
      update: {},
      create: {
        sku: item.sku,
        categoryId: catMap.get(item.category).id,
        name: item.name,
        description: item.description,
        basePrice: item.basePrice,
        costPrice: item.costPrice,
        prepTimeMins: item.prepTimeMins,
        station: item.station,
        isVeg: item.isVeg,
        isAvailable: true,
      },
    });
    menuItemMap.set(item.sku, record);

    for (const v of item.variants) {
      await prisma.menuVariant.upsert({
        where: { menuItemId_name: { menuItemId: record.id, name: v.name } },
        update: {},
        create: {
          menuItemId: record.id,
          name: v.name,
          price: v.price,
          isDefault: v.isDefault,
        },
      });
    }
  }

  // Modifiers
  const existingModifiers = await prisma.modifier.count();
  if (existingModifiers === 0) {
    await prisma.modifier.createMany({
      data: [
        { menuItemId: menuItemMap.get('MNU-KOT-01').id, name: 'Extra Cheese Sauce', priceDelta: 300.0 },
        { menuItemId: menuItemMap.get('MNU-KOT-01').id, name: 'Extra Spicy (Kochchi)', priceDelta: 100.0 },
        { menuItemId: menuItemMap.get('MNU-RIC-02').id, name: 'Add Bullseye Egg', priceDelta: 180.0 },
      ],
    });
  }

  // 4. Demo Ingredients, Branch Stock & Recipes
  const ingredientsData = [
    { sku: 'ING-001', name: 'Basmati Rice', category: 'Dry Goods', unit: 'kg', reorderLevel: 15, unitCost: 680.0, initialStock: 60 },
    { sku: 'ING-002', name: 'Chicken Breast Fillet', category: 'Poultry', unit: 'kg', reorderLevel: 10, unitCost: 1650.0, initialStock: 35 },
    { sku: 'ING-003', name: 'Godamba Roti Sheets', category: 'Bakery', unit: 'pcs', reorderLevel: 50, unitCost: 75.0, initialStock: 200 },
    { sku: 'ING-004', name: 'Fresh Cuttlefish', category: 'Seafood', unit: 'kg', reorderLevel: 8, unitCost: 2400.0, initialStock: 20 },
    { sku: 'ING-005', name: 'Seer Fish Fillet', category: 'Seafood', unit: 'kg', reorderLevel: 6, unitCost: 3900.0, initialStock: 14 },
    { sku: 'ING-006', name: 'Cheddar Cheese', category: 'Dairy', unit: 'kg', reorderLevel: 5, unitCost: 3400.0, initialStock: 12 },
    { sku: 'ING-007', name: 'Kithul Jaggery', category: 'Sweeteners', unit: 'kg', reorderLevel: 4, unitCost: 1950.0, initialStock: 10 },
    { sku: 'ING-008', name: 'Coconut Milk', category: 'Dairy & Liquids', unit: 'l', reorderLevel: 10, unitCost: 620.0, initialStock: 25 },
    { sku: 'ING-009', name: 'King Coconut (Whole)', category: 'Beverages', unit: 'pcs', reorderLevel: 20, unitCost: 150.0, initialStock: 50 },
  ];

  const ingMap = new Map();
  for (const ing of ingredientsData) {
    const record = await prisma.ingredient.upsert({
      where: { sku: ing.sku },
      update: {},
      create: {
        sku: ing.sku,
        name: ing.name,
        category: ing.category,
        unit: ing.unit,
        reorderLevel: ing.reorderLevel,
        unitCost: ing.unitCost,
      },
    });
    ingMap.set(ing.sku, record);

    await prisma.stock.upsert({
      where: { branchId_ingredientId: { branchId: mainBranch.id, ingredientId: record.id } },
      update: {},
      create: {
        branchId: mainBranch.id,
        ingredientId: record.id,
        quantityAvailable: ing.initialStock,
        lastRestockedAt: new Date(),
      },
    });
  }

  // Recipes
  const recipesData = [
    {
      menuSku: 'MNU-KOT-01',
      instructions: 'Chop godamba roti on griddle, toss with spiced chicken, vegetables, and cheese sauce.',
      items: [
        { ingSku: 'ING-003', qty: 2, unit: 'pcs' },
        { ingSku: 'ING-002', qty: 0.18, unit: 'kg' },
        { ingSku: 'ING-006', qty: 0.06, unit: 'kg' },
      ],
    },
    {
      menuSku: 'MNU-STR-01',
      instructions: 'Coat cuttlefish in spiced batter, deep fry until golden, toss in chilli garlic butter.',
      items: [{ ingSku: 'ING-004', qty: 0.25, unit: 'kg' }],
    },
    {
      menuSku: 'MNU-MNS-01',
      instructions: 'Season seer fish fillet, sear on grill 4 mins per side, finish with herb butter.',
      items: [{ ingSku: 'ING-005', qty: 0.28, unit: 'kg' }],
    },
    {
      menuSku: 'MNU-DES-01',
      instructions: 'Whisk melted kithul jaggery with thick coconut milk, eggs, and cardamom; steam 30 mins.',
      items: [
        { ingSku: 'ING-007', qty: 0.08, unit: 'kg' },
        { ingSku: 'ING-008', qty: 0.12, unit: 'l' },
      ],
    },
  ];

  for (const rec of recipesData) {
    const menuItem = menuItemMap.get(rec.menuSku);
    const recipe = await prisma.recipe.upsert({
      where: { menuItemId: menuItem.id },
      update: { instructions: rec.instructions },
      create: {
        menuItemId: menuItem.id,
        yieldQuantity: 1,
        instructions: rec.instructions,
      },
    });

    for (const ri of rec.items) {
      const ing = ingMap.get(ri.ingSku);
      await prisma.recipeItem.upsert({
        where: { recipeId_ingredientId: { recipeId: recipe.id, ingredientId: ing.id } },
        update: { quantityRequired: ri.qty, unit: ri.unit },
        create: {
          recipeId: recipe.id,
          ingredientId: ing.id,
          quantityRequired: ri.qty,
          unit: ri.unit,
        },
      });
    }
  }

  // 5. Demo Customers, Suppliers, Discounts & Expense Categories
  const customers = [
    { fullName: 'Ruwan Wickramasinghe', phone: '+94 77 811 2233', email: 'ruwan@example.lk', loyaltyPoints: 120 },
    { fullName: 'Amaya De Silva', phone: '+94 71 922 3344', email: 'amaya@example.lk', loyaltyPoints: 85 },
  ];
  for (const c of customers) {
    await prisma.customer.upsert({
      where: { phone: c.phone },
      update: {},
      create: c,
    });
  }

  const supplierCount = await prisma.supplier.count();
  if (supplierCount === 0) {
    await prisma.supplier.createMany({
      data: [
        {
          name: 'Lanka Fresh Seafoods (Pvt) Ltd',
          contactPerson: 'Suresh Mendis',
          phone: '+94 11 255 8899',
          email: 'orders@lankafreshseafood.lk',
          paymentTerms: 'Net 15 Days',
        },
        {
          name: 'Colombo Agro & Spice Distributors',
          contactPerson: 'Pradeep Kumara',
          phone: '+94 11 266 4433',
          email: 'sales@colomboagro.lk',
          paymentTerms: 'Cash on Delivery',
        },
      ],
    });
  }

  await prisma.discount.upsert({
    where: { code: 'WELCOME10' },
    update: {},
    create: {
      code: 'WELCOME10',
      name: '10% Dine-In Welcome Discount',
      type: 'PERCENTAGE',
      value: 10.0,
      minOrderAmount: 3000.0,
      maxDiscount: 2500.0,
      isActive: true,
    },
  });

  // 6. Demo Expenses (using the 10 seeded production expense categories)
  const existingExpenses = await prisma.expense.count();
  if (existingExpenses === 0) {
    const ownerUser = await prisma.user.findUnique({ where: { email: 'owner.rms@gmail.com' } });
    const rentCat = await prisma.expenseCategory.findUnique({ where: { name: 'Rent' } });
    const elecCat = await prisma.expenseCategory.findUnique({ where: { name: 'Electricity' } });
    const cleanCat = await prisma.expenseCategory.findUnique({ where: { name: 'Cleaning' } });
    const todayDate = new Date();
    todayDate.setUTCHours(0, 0, 0, 0);

    const demoExpenses = [
      rentCat && {
        branchId: mainBranch.id,
        categoryId: rentCat.id,
        title: 'Monthly Colombo Branch Premises Lease',
        amount: 250000.0,
        expenseDate: todayDate,
        paymentMethod: 'BANK_TRANSFER',
        referenceNo: 'LEASE-2026-12',
        status: 'APPROVED',
        recordedById: ownerUser?.id || null,
        approvedById: ownerUser?.id || null,
        approvedAt: new Date(),
      },
      elecCat && {
        branchId: mainBranch.id,
        categoryId: elecCat.id,
        title: 'CEB Commercial Electricity Bill',
        amount: 68500.0,
        expenseDate: todayDate,
        paymentMethod: 'BANK_TRANSFER',
        referenceNo: 'CEB-994102',
        status: 'APPROVED',
        recordedById: ownerUser?.id || null,
        approvedById: ownerUser?.id || null,
        approvedAt: new Date(),
      },
      cleanCat && {
        branchId: mainBranch.id,
        categoryId: cleanCat.id,
        title: 'Kitchen Deep-Cleaning & Sanitation Supplies',
        amount: 14500.0,
        expenseDate: todayDate,
        paymentMethod: 'CASH',
        referenceNo: 'CLN-042',
        status: 'PENDING',
        recordedById: ownerUser?.id || null,
      },
    ].filter(Boolean);

    if (demoExpenses.length > 0) {
      await prisma.expense.createMany({ data: demoExpenses });
    }
  }

  // 7. Demo Welcome Notification for Owner & Manager roles
  const existingNotifs = await prisma.notification.count();
  if (existingNotifs === 0) {
    const ownerRole = roleMap.get('Owner');
    const managerRole = roleMap.get('Restaurant Manager');
    const welcomeNotifs = [ownerRole, managerRole].filter(Boolean).map((role) => ({
      roleId: role.id,
      type: 'MANAGER_ANNOUNCEMENT',
      title: 'RestroCore RMS Demo Environment Ready',
      message: 'All 20 operational modules, LKR currency, and Asia/Colombo timezone are active.',
      linkUrl: '/dashboard',
    }));
    if (welcomeNotifs.length > 0) {
      await prisma.notification.createMany({ data: welcomeNotifs });
    }
  }

  console.log('[DEMO SEED] Completed demo employees, tables, menu items, ingredients, recipes, expenses, and notifications.');
}

module.exports = { seedDemo };
