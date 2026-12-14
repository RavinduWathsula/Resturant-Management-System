const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const prisma = require('../../config/prisma');
const ApiError = require('../../utils/ApiError');
const { recordAuditLog } = require('../../utils/audit');
const { NOTIFICATION_TYPES } = require('../notifications/notifications.validation');

const LOGO_DIR = path.resolve(__dirname, '../../../uploads/logos');
const ALLOWED_LOGO_MIME = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

const DEFAULT_KITCHEN_STATIONS = {
  stations: [
    { key: 'MAIN_KITCHEN', label: 'Main Kitchen', enabled: true, delayThresholdMin: 20 },
    { key: 'HOT_KITCHEN', label: 'Hot Kitchen', enabled: true, delayThresholdMin: 20 },
    { key: 'COLD_KITCHEN', label: 'Cold Kitchen', enabled: true, delayThresholdMin: 15 },
    { key: 'BEVERAGE_STATION', label: 'Beverage Station', enabled: true, delayThresholdMin: 10 },
    { key: 'DESSERT_STATION', label: 'Dessert Station', enabled: true, delayThresholdMin: 15 },
    { key: 'BAKERY', label: 'Bakery', enabled: true, delayThresholdMin: 20 },
  ],
  autoAcceptOrders: false,
};

const DEFAULT_NOTIFICATION_SETTINGS = {
  soundEnabled: true,
  enabledTypes: Object.fromEntries(NOTIFICATION_TYPES.map((t) => [t, true])),
};

const DEFAULT_USER_PREFERENCES = {
  compactTables: false,
  soundAlerts: true,
  desktopToasts: true,
  defaultLandingPage: '/dashboard',
};

function saveLogoFile(dataUrl) {
  const match = String(dataUrl).match(/^data:([a-zA-Z0-9/+.-]+);base64,(.+)$/);
  if (!match) {
    throw new ApiError(400, 'Invalid logo image format. Use JPG, PNG, or WEBP.');
  }
  const ext = ALLOWED_LOGO_MIME[match[1].toLowerCase()];
  if (!ext) {
    throw new ApiError(400, 'Unsupported logo file type. Allowed: JPG, PNG, WEBP.');
  }
  const buf = Buffer.from(match[2], 'base64');
  if (buf.length > 2 * 1024 * 1024) {
    throw new ApiError(400, 'Logo image exceeds 2 MB limit.');
  }
  fs.mkdirSync(LOGO_DIR, { recursive: true });
  const fileName = `logo-${Date.now()}-${crypto.randomBytes(4).toString('hex')}${ext}`;
  fs.writeFileSync(path.join(LOGO_DIR, fileName), buf);
  return `/uploads/logos/${fileName}`;
}

function formatSettings(record) {
  if (!record) return null;
  return {
    id: record.id,
    name: record.name,
    tagline: record.tagline,
    logoUrl: record.logoUrl,
    address: record.address,
    phone: record.phone,
    email: record.email,
    website: record.website,
    timezone: record.timezone,
    currencyCode: record.currencyCode,
    currencySymbol: record.currencySymbol,
    taxRate: Number(record.taxRate),
    serviceChargeRate: Number(record.serviceChargeRate),
    stockConsumptionTrigger: record.stockConsumptionTrigger || 'CONFIRMED',
    orderNumberPrefix: record.orderNumberPrefix || 'ORD',
    receiptNumberPrefix: record.receiptNumberPrefix || 'RCP',
    receiptHeader: record.receiptHeader || '',
    receiptFooter: record.receiptFooter || '',
    defaultReservationDuration: record.defaultReservationDuration || 90,
    kitchenStationsJson: record.kitchenStationsJson || DEFAULT_KITCHEN_STATIONS,
    notificationSettingsJson: record.notificationSettingsJson || DEFAULT_NOTIFICATION_SETTINGS,
    openingHoursJson: record.openingHoursJson,
    updatedAt: record.updatedAt,
  };
}

async function getSettings() {
  let settings = await prisma.systemSetting.findFirst();
  if (!settings) {
    settings = await prisma.systemSetting.create({
      data: {
        name: 'Ceylon Spice Kitchen & Grill',
        timezone: 'Asia/Colombo',
        currencyCode: 'LKR',
        currencySymbol: 'Rs.',
        taxRate: 18.0,
        serviceChargeRate: 10.0,
        kitchenStationsJson: DEFAULT_KITCHEN_STATIONS,
        notificationSettingsJson: DEFAULT_NOTIFICATION_SETTINGS,
      },
    });
  }
  return formatSettings(settings);
}

async function updateSettings({ data, actorId, req }) {
  const existing = await prisma.systemSetting.findFirst();
  let logoUrl = data.logoUrl !== undefined ? data.logoUrl || null : existing?.logoUrl || null;
  if (data.logoDataUrl) {
    logoUrl = saveLogoFile(data.logoDataUrl);
  }

  const payload = {
    name: data.name,
    tagline: data.tagline || null,
    logoUrl,
    address: data.address || null,
    phone: data.phone || null,
    email: data.email || null,
    website: data.website || null,
    timezone: data.timezone || 'Asia/Colombo',
    currencyCode: data.currencyCode || 'LKR',
    currencySymbol: data.currencySymbol || 'Rs.',
    taxRate: data.taxRate,
    serviceChargeRate: data.serviceChargeRate,
    stockConsumptionTrigger: data.stockConsumptionTrigger || 'CONFIRMED',
    orderNumberPrefix: (data.orderNumberPrefix || 'ORD').toUpperCase(),
    receiptNumberPrefix: (data.receiptNumberPrefix || 'RCP').toUpperCase(),
    receiptHeader: data.receiptHeader || null,
    receiptFooter: data.receiptFooter || null,
    defaultReservationDuration: data.defaultReservationDuration || 90,
    ...(data.kitchenStationsJson !== undefined ? { kitchenStationsJson: data.kitchenStationsJson } : {}),
    ...(data.notificationSettingsJson !== undefined
      ? { notificationSettingsJson: data.notificationSettingsJson }
      : {}),
    ...(data.openingHoursJson !== undefined ? { openingHoursJson: data.openingHoursJson } : {}),
  };

  const updated = existing
    ? await prisma.systemSetting.update({ where: { id: existing.id }, data: payload })
    : await prisma.systemSetting.create({ data: payload });

  await recordAuditLog({
    userId: actorId,
    action: 'UPDATE',
    module: 'Settings',
    entityType: 'SystemSetting',
    entityId: updated.id,
    oldValues: existing ? formatSettings(existing) : null,
    newValues: formatSettings(updated),
    req,
  });

  return formatSettings(updated);
}

async function getUserPreferences(userId) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { preferencesJson: true },
  });
  return {
    ...DEFAULT_USER_PREFERENCES,
    ...(user?.preferencesJson || {}),
  };
}

async function updateUserPreferences(userId, prefs) {
  const current = await getUserPreferences(userId);
  const merged = { ...current, ...prefs };
  await prisma.user.update({
    where: { id: userId },
    data: { preferencesJson: merged },
  });
  return merged;
}

module.exports = {
  DEFAULT_KITCHEN_STATIONS,
  DEFAULT_NOTIFICATION_SETTINGS,
  DEFAULT_USER_PREFERENCES,
  getSettings,
  updateSettings,
  getUserPreferences,
  updateUserPreferences,
};
