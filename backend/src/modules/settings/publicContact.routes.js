const express = require('express');
const rateLimit = require('express-rate-limit');
const asyncHandler = require('../../utils/asyncHandler');
const { sendSuccess } = require('../../utils/ApiResponse');
const prisma = require('../../config/prisma');

const router = express.Router();
const PUBLIC_DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];

function publicOpeningHours(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const hours = {};
  for (const day of PUBLIC_DAYS) {
    const entry = value[day] ?? value[day[0].toUpperCase() + day.slice(1)];
    if (typeof entry === 'string') {
      if (entry.trim()) hours[day] = entry.trim().slice(0, 80);
    } else if (entry && typeof entry === 'object' && !Array.isArray(entry)) {
      const open = entry.open || entry.opensAt;
      const close = entry.close || entry.closesAt;
      if (typeof open === 'string' && typeof close === 'string') {
        hours[day] = { open: open.slice(0, 20), close: close.slice(0, 20) };
      } else if (entry.closed === true) {
        hours[day] = { closed: true };
      }
    }
  }
  return Object.keys(hours).length ? hours : null;
}

router.get('/', rateLimit({ windowMs: 15 * 60 * 1000, max: 60, standardHeaders: true, legacyHeaders: false }), asyncHandler(async (_req, res) => {
  const settings = await prisma.systemSetting.findFirst({
    select: { name: true, tagline: true, address: true, phone: true, email: true, website: true, openingHoursJson: true },
  });
  const data = settings ? {
    name: settings.name,
    tagline: settings.tagline,
    address: settings.address,
    phone: settings.phone,
    email: settings.email,
    website: settings.website,
    openingHours: publicOpeningHours(settings.openingHoursJson),
  } : null;
  res.set('Cache-Control', 'public, max-age=60, stale-while-revalidate=120');
  return sendSuccess(res, { data });
}));

module.exports = router;
