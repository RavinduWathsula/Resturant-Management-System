import { useCallback, useEffect, useMemo, useState } from 'react';
import { BookOpen, Plus, Save, Trash2, History } from 'lucide-react';
import { recipesApi } from '../../api/endpoints';
import { getErrorMessage } from '../../api/axios';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../context/AuthContext';
import {
  Button,
  Badge,
  Card,
  CardHeader,
  Input,
  Select,
  PageContainer,
  PageHeader,
  LoadingSkeleton,
  ErrorBanner,
} from '../../components/ui';
import { formatCurrency, formatDateTime } from '../../utils/formatters';

function convertQtyClient(qty, fromUnit, toUnit) {
  const n = Number(qty || 0);
  const f = (fromUnit || '').toLowerCase();
  const t = (toUnit || '').toLowerCase();
  if (f === t) return n;
  const factors = { mg: 0.001, g: 1, kg: 1000, ml: 1, l: 1000 };
  const mass = ['mg', 'g', 'kg'];
  const vol = ['ml', 'l'];
  if ((mass.includes(f) && mass.includes(t)) || (vol.includes(f) && vol.includes(t))) {
    return (n * factors[f]) / factors[t];
  }
  return n;
}

export function RecipesPage() {
  const toast = useToast();
  const { hasPermission } = useAuth();
  const canEdit = hasPermission('recipes.edit');

  const [recipes, setRecipes] = useState([]);
  const [ingredients, setIngredients] = useState([]);
  const [selectedMenuItemId, setSelectedMenuItemId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Editable recipe form
  const [yieldQuantity, setYieldQuantity] = useState('1');
  const [instructions, setInstructions] = useState('');
  const [changeNotes, setChangeNotes] = useState('');
  const [rows, setRows] = useState([]);

  const loadList = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [recRes, ingRes] = await Promise.all([
        recipesApi.list(),
        recipesApi.listIngredients(),
      ]);
      const list = recRes.data || [];
      setRecipes(list);
      setIngredients(ingRes.data || []);
      if (list.length > 0 && !selectedMenuItemId) {
        setSelectedMenuItemId(list[0].menuItemId);
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load recipes'));
    } finally {
      setLoading(false);
    }
  }, [selectedMenuItemId]);

  useEffect(() => {
    loadList();
  }, []);

  const loadDetail = useCallback(async (menuItemId) => {
    if (!menuItemId) return;
    try {
      const res = await recipesApi.getByMenuItem(menuItemId);
      const d = res.data;
      setDetail(d);
      setYieldQuantity(String(d.recipe?.yieldQuantity ?? 1));
      setInstructions(d.recipe?.instructions || '');
      setChangeNotes('');
      setRows(
        (d.costing?.breakdown || []).map((b) => ({
          ingredientId: String(b.ingredientId),
          quantityRequired: String(b.quantityRequired),
          unit: b.unit,
        }))
      );
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  }, [toast]);

  useEffect(() => {
    if (selectedMenuItemId) loadDetail(selectedMenuItemId);
  }, [selectedMenuItemId, loadDetail]);

  const ingMap = useMemo(() => new Map(ingredients.map((i) => [String(i.id), i])), [ingredients]);

  const liveCosting = useMemo(() => {
    const sellingPrice = Number(detail?.sellingPrice || 0);
    const y = Math.max(0.01, Number(yieldQuantity) || 1);
    let batchCost = 0;
    for (const r of rows) {
      const ing = ingMap.get(String(r.ingredientId));
      if (!ing) continue;
      const converted = convertQtyClient(r.quantityRequired, r.unit, ing.unit);
      batchCost += converted * Number(ing.unitCost || 0);
    }
    const estCost = Number((batchCost / y).toFixed(2));
    const profit = Number((sellingPrice - estCost).toFixed(2));
    const margin = sellingPrice > 0 ? Number((((sellingPrice - estCost) / sellingPrice) * 100).toFixed(2)) : 0;
    return { estCost, profit, margin, sellingPrice };
  }, [rows, yieldQuantity, ingMap, detail]);

  const addIngredientRow = () => {
    const first = ingredients[0];
    setRows((prev) => [
      ...prev,
      {
        ingredientId: first ? String(first.id) : '',
        quantityRequired: '100',
        unit: first?.unit === 'kg' ? 'g' : first?.unit === 'l' ? 'ml' : first?.unit || 'g',
      },
    ]);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!selectedMenuItemId) return;
    if (rows.length === 0) {
      toast.error('Add at least one ingredient to save a recipe.');
      return;
    }
    setSaving(true);
    try {
      await recipesApi.save(selectedMenuItemId, {
        yieldQuantity: Number(yieldQuantity) || 1,
        instructions: instructions.trim() || null,
        changeNotes: changeNotes.trim() || null,
        items: rows.map((r) => ({
          ingredientId: Number(r.ingredientId),
          quantityRequired: Number(r.quantityRequired),
          unit: r.unit.trim(),
        })),
      });
      toast.success('Recipe version saved & food cost recalculated');
      await loadList();
      await loadDetail(selectedMenuItemId);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <PageContainer>
      <PageHeader
        title="Recipe Management & Food Costing"
        subtitle="Connect menu items to inventory ingredients, calculate live LKR food cost, profit margins, and track recipe versions."
      />

      {error && <ErrorBanner message={error} onRetry={loadList} />}

      {loading ? (
        <Card className="p-6">
          <LoadingSkeleton rows={6} />
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Menu Items List */}
          <Card className="lg:col-span-4 p-4 space-y-2 h-fit">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 px-2 pb-1">
              Menu Items ({recipes.length})
            </p>
            {recipes.map((r) => {
              const active = r.menuItemId === selectedMenuItemId;
              return (
                <button
                  key={r.menuItemId}
                  type="button"
                  onClick={() => setSelectedMenuItemId(r.menuItemId)}
                  className={`w-full text-left p-3 rounded-xl border transition ${
                    active
                      ? 'bg-brand-50/70 border-brand-300'
                      : 'bg-white border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-slate-900 truncate">{r.menuItemName}</p>
                    {r.hasRecipe ? (
                      <Badge variant="success">v{r.recipe.versionNumber}</Badge>
                    ) : (
                      <Badge variant="neutral">No Recipe</Badge>
                    )}
                  </div>
                  <div className="flex items-center justify-between text-xs text-slate-500 mt-1">
                    <span>Cost: {formatCurrency(r.costing.estimatedCost, 'Rs.')}</span>
                    <span className="font-semibold text-emerald-700">
                      {r.costing.profitMarginPercent}% margin
                    </span>
                  </div>
                </button>
              );
            })}
          </Card>

          {/* Recipe Editor & Cost Breakdown */}
          <div className="lg:col-span-8 space-y-6">
            {detail && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <Card className="p-4">
                    <p className="text-[11px] font-semibold uppercase text-slate-400">Selling Price</p>
                    <p className="text-xl font-bold text-slate-900 mt-1">
                      {formatCurrency(liveCosting.sellingPrice, 'Rs.')}
                    </p>
                  </Card>
                  <Card className="p-4">
                    <p className="text-[11px] font-semibold uppercase text-slate-400">Est. Food Cost</p>
                    <p className="text-xl font-bold text-brand-600 mt-1">
                      {formatCurrency(liveCosting.estCost, 'Rs.')}
                    </p>
                  </Card>
                  <Card className="p-4">
                    <p className="text-[11px] font-semibold uppercase text-slate-400">Est. Profit Margin</p>
                    <p className="text-xl font-bold text-emerald-700 mt-1">
                      {liveCosting.margin}% ({formatCurrency(liveCosting.profit, 'Rs.')})
                    </p>
                  </Card>
                </div>

                <Card>
                  <CardHeader
                    title={`${detail.menuItemName} — Recipe Builder`}
                    subtitle={
                      detail.hasRecipe
                        ? `Current Version: v${detail.recipe.versionNumber}`
                        : 'Create the first version of this recipe'
                    }
                    action={
                      canEdit && (
                        <Button size="xs" variant="secondary" onClick={addIngredientRow}>
                          <Plus className="w-3.5 h-3.5" />
                          Add Ingredient
                        </Button>
                      )
                    }
                  />
                  <form onSubmit={handleSave} className="p-5 space-y-4">
                    <div className="space-y-2.5">
                      {rows.length === 0 ? (
                        <p className="text-xs text-slate-500 py-4 text-center">
                          No ingredients added yet. Click &ldquo;Add Ingredient&rdquo; to map inventory items.
                        </p>
                      ) : (
                        rows.map((row, idx) => {
                          const ing = ingMap.get(String(row.ingredientId));
                          const lineCost = ing
                            ? convertQtyClient(row.quantityRequired, row.unit, ing.unit) *
                              Number(ing.unitCost || 0)
                            : 0;
                          return (
                            <div
                              key={idx}
                              className="grid grid-cols-12 gap-2 items-center p-2.5 rounded-xl bg-slate-50 border border-slate-200"
                            >
                              <div className="col-span-5">
                                <select
                                  disabled={!canEdit}
                                  value={row.ingredientId}
                                  onChange={(e) => {
                                    const next = [...rows];
                                    next[idx] = { ...next[idx], ingredientId: e.target.value };
                                    setRows(next);
                                  }}
                                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs bg-white"
                                >
                                  {ingredients.map((i) => (
                                    <option key={i.id} value={i.id}>
                                      {i.name} ({formatCurrency(i.unitCost, 'Rs.')}/{i.unit})
                                    </option>
                                  ))}
                                </select>
                              </div>
                              <div className="col-span-2">
                                <input
                                  type="number"
                                  step="0.001"
                                  min="0.001"
                                  disabled={!canEdit}
                                  value={row.quantityRequired}
                                  onChange={(e) => {
                                    const next = [...rows];
                                    next[idx] = { ...next[idx], quantityRequired: e.target.value };
                                    setRows(next);
                                  }}
                                  className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-xs bg-white"
                                />
                              </div>
                              <div className="col-span-2">
                                <select
                                  disabled={!canEdit}
                                  value={row.unit}
                                  onChange={(e) => {
                                    const next = [...rows];
                                    next[idx] = { ...next[idx], unit: e.target.value };
                                    setRows(next);
                                  }}
                                  className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-xs bg-white"
                                >
                                  <option value="g">g</option>
                                  <option value="kg">kg</option>
                                  <option value="ml">ml</option>
                                  <option value="l">l</option>
                                  <option value="pcs">pcs</option>
                                </select>
                              </div>
                              <div className="col-span-2 text-right text-xs font-semibold text-slate-700">
                                {formatCurrency(lineCost, 'Rs.')}
                              </div>
                              <div className="col-span-1 text-right">
                                {canEdit && (
                                  <button
                                    type="button"
                                    onClick={() => setRows(rows.filter((_, i) => i !== idx))}
                                    className="p-1 text-slate-400 hover:text-rose-600"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                      <Input
                        label="Yield (Servings)"
                        type="number"
                        step="0.5"
                        min="0.5"
                        disabled={!canEdit}
                        value={yieldQuantity}
                        onChange={(e) => setYieldQuantity(e.target.value)}
                      />
                      <div className="sm:col-span-2">
                        <Input
                          label="Version Change Notes"
                          disabled={!canEdit}
                          value={changeNotes}
                          onChange={(e) => setChangeNotes(e.target.value)}
                          placeholder="e.g. Adjusted chicken portion to 150g"
                        />
                      </div>
                    </div>

                    <Input
                      label="Preparation Instructions"
                      disabled={!canEdit}
                      value={instructions}
                      onChange={(e) => setInstructions(e.target.value)}
                      placeholder="Chef preparation method..."
                    />

                    {canEdit && (
                      <div className="flex justify-end pt-2">
                        <Button type="submit" loading={saving}>
                          <Save className="w-4 h-4" />
                          Save Recipe Version
                        </Button>
                      </div>
                    )}
                  </form>
                </Card>

                {/* Version History */}
                {detail.recipe?.versions?.length > 0 && (
                  <Card>
                    <CardHeader
                      title="Recipe Version History"
                      subtitle="Immutable cost & ingredient snapshots across versions"
                      action={<History className="w-4 h-4 text-slate-400" />}
                    />
                    <div className="divide-y divide-slate-100">
                      {detail.recipe.versions.map((v) => (
                        <div key={v.id} className="px-5 py-3 flex items-center justify-between text-xs">
                          <div>
                            <div className="flex items-center gap-2">
                              <Badge variant="brand">v{v.versionNumber}</Badge>
                              <span className="font-semibold text-slate-800">
                                Cost: {formatCurrency(v.estimatedCost, 'Rs.')}
                              </span>
                            </div>
                            <p className="text-slate-500 mt-1">{v.changeNotes || 'Updated recipe'}</p>
                          </div>
                          <span className="text-slate-400">{formatDateTime(v.createdAt)}</span>
                        </div>
                      ))}
                    </div>
                  </Card>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </PageContainer>
  );
}
