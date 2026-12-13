const prisma = require('../../config/prisma');
const { recordAuditLog } = require('../../utils/audit');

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
    receiptFooter: record.receiptFooter,
    openingHoursJson: record.openingHoursJson,
    updatedAt: record.updatedAt,
  };
}

async function getSettings() {
  let settings = await prisma.systemSetting.findFirst();
  if (!settings) {
    settings = await prisma.systemSetting.create({
      data: {
        name: 'RestroCore Bistro & Grill',
        timezone: 'Asia/Colombo',
        currencyCode: 'LKR',
        currencySymbol: 'Rs.',
        taxRate: 18.0,
        serviceChargeRate: 10.0,
      },
    });
  }
  return formatSettings(settings);
}

async function updateSettings({ data, actorId, req }) {
  const existing = await prisma.systemSetting.findFirst();

  const payload = {
    name: data.name,
    tagline: data.tagline || null,
    logoUrl: data.logoUrl || null,
    address: data.address || null,
    phone: data.phone || null,
    email: data.email || null,
    website: data.website || null,
    currencyCode: data.currencyCode,
    currencySymbol: data.currencySymbol,
    taxRate: data.taxRate,
    serviceChargeRate: data.serviceChargeRate,
    receiptFooter: data.receiptFooter || null,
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

module.exports = { getSettings, updateSettings };
