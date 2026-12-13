const UNIT_TO_BASE = {
  // Mass (base: g)
  mg: { group: 'mass', factor: 0.001 },
  g: { group: 'mass', factor: 1 },
  kg: { group: 'mass', factor: 1000 },
  // Volume (base: ml)
  ml: { group: 'volume', factor: 1 },
  l: { group: 'volume', factor: 1000 },
  // Count
  pcs: { group: 'count', factor: 1 },
  pc: { group: 'count', factor: 1 },
  unit: { group: 'count', factor: 1 },
};

function convertQuantity(quantity, fromUnit, toUnit) {
  const qty = Number(quantity || 0);
  const f = String(fromUnit || '').trim().toLowerCase();
  const t = String(toUnit || '').trim().toLowerCase();
  if (!f || !t || f === t) return qty;

  const fromMeta = UNIT_TO_BASE[f];
  const toMeta = UNIT_TO_BASE[t];
  if (fromMeta && toMeta && fromMeta.group === toMeta.group) {
    return (qty * fromMeta.factor) / toMeta.factor;
  }
  return qty;
}

function calculateRecipeCostAndMargin({ items = [], sellingPrice = 0, yieldQuantity = 1 }) {
  const safeYield = Math.max(0.01, Number(yieldQuantity || 1));
  const safePrice = Number(sellingPrice || 0);

  const breakdown = items.map((item) => {
    const convertedQty = convertQuantity(item.quantityRequired, item.unit, item.ingredientUnit);
    const lineCost = Number((convertedQty * Number(item.ingredientUnitCost || 0)).toFixed(2));
    return {
      ingredientId: item.ingredientId,
      ingredientName: item.ingredientName,
      quantityRequired: Number(item.quantityRequired),
      unit: item.unit,
      ingredientUnit: item.ingredientUnit,
      ingredientUnitCost: Number(item.ingredientUnitCost || 0),
      convertedQuantity: Number(convertedQty.toFixed(4)),
      lineCost,
    };
  });

  const totalBatchCost = Number(breakdown.reduce((sum, b) => sum + b.lineCost, 0).toFixed(2));
  const estimatedCost = Number((totalBatchCost / safeYield).toFixed(2));
  const estimatedProfit = Number((safePrice - estimatedCost).toFixed(2));
  const profitMarginPercent =
    safePrice > 0 ? Number((((safePrice - estimatedCost) / safePrice) * 100).toFixed(2)) : 0;

  return {
    breakdown,
    totalBatchCost,
    estimatedCost,
    sellingPrice: safePrice,
    estimatedProfit,
    profitMarginPercent,
  };
}

module.exports = { convertQuantity, calculateRecipeCostAndMargin };
