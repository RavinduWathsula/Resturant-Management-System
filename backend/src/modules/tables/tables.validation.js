const { z } = require('zod');

const TABLE_STATUS_ENUM = z.enum([
  'AVAILABLE',
  'OCCUPIED',
  'RESERVED',
  'CLEANING',
  'OUT_OF_SERVICE',
]);

const createSectionSchema = z.object({
  name: z.string().trim().min(2, 'Section name is required').max(100),
  description: z.string().trim().max(255).optional().nullable(),
  sortOrder: z.coerce.number().int().min(0).default(0),
});

const updateSectionSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  description: z.string().trim().max(255).optional().nullable(),
  sortOrder: z.coerce.number().int().min(0).optional(),
  isActive: z.boolean().optional(),
});

const createTableSchema = z.object({
  sectionId: z.coerce.number().int().positive('Section is required'),
  tableNumber: z.string().trim().min(1, 'Table number is required').max(30),
  capacity: z.coerce.number().int().min(1, 'Capacity must be at least 1').max(40),
  posX: z.coerce.number().int().min(0).default(0),
  posY: z.coerce.number().int().min(0).default(0),
  assignedWaiterId: z.coerce.number().int().positive().optional().nullable(),
});

const updateTableSchema = z.object({
  sectionId: z.coerce.number().int().positive().optional(),
  tableNumber: z.string().trim().min(1).max(30).optional(),
  capacity: z.coerce.number().int().min(1).max(40).optional(),
  posX: z.coerce.number().int().min(0).optional(),
  posY: z.coerce.number().int().min(0).optional(),
  status: TABLE_STATUS_ENUM.optional(),
  assignedWaiterId: z.coerce.number().int().positive().optional().nullable(),
});

const updateTableStatusSchema = z.object({
  status: TABLE_STATUS_ENUM,
  notes: z.string().trim().max(255).optional().nullable(),
});

const assignWaiterSchema = z.object({
  waiterId: z.coerce.number().int().positive().nullable(),
});

const transferTableSchema = z.object({
  fromTableId: z.coerce.number().int().positive('Source table is required'),
  toTableId: z.coerce.number().int().positive('Destination table is required'),
  notes: z.string().trim().max(255).optional().nullable(),
});

const combineTablesSchema = z.object({
  tableIds: z
    .array(z.coerce.number().int().positive())
    .min(2, 'Select at least 2 tables to combine'),
});

const separateTablesSchema = z.object({
  combinedGroupId: z.string().trim().min(1, 'Combined group ID is required'),
});

module.exports = {
  TABLE_STATUS_ENUM,
  createSectionSchema,
  updateSectionSchema,
  createTableSchema,
  updateTableSchema,
  updateTableStatusSchema,
  assignWaiterSchema,
  transferTableSchema,
  combineTablesSchema,
  separateTablesSchema,
};
