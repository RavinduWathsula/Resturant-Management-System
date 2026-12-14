const { z } = require('zod');

const createSupplierSchema = z.object({
  name: z.string().trim().min(2, 'Supplier name is required').max(160),
  contactPerson: z.string().trim().max(120).optional().nullable(),
  phone: z.string().trim().max(30).optional().nullable(),
  email: z.string().trim().email('Invalid email').max(160).optional().nullable().or(z.literal('')),
  address: z.string().trim().max(255).optional().nullable(),
  taxId: z.string().trim().max(60).optional().nullable(),
  paymentTerms: z.string().trim().max(100).optional().nullable(),
  productsSupplied: z.string().trim().max(255).optional().nullable(),
  isActive: z.boolean().default(true),
});

const updateSupplierSchema = createSupplierSchema.partial();

module.exports = { createSupplierSchema, updateSupplierSchema };
