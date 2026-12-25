import { useCallback, useEffect, useState } from 'react';
import {
  Plus,
  Edit2,
  Trash2,
  Upload,
  Clock,
  Utensils,
  Layers,
  Ban,
  CheckCircle2,
  X,
} from 'lucide-react';
import { menuApi } from '../../api/endpoints';
import { getErrorMessage } from '../../api/axios';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../context/AuthContext';
import {
  Button,
  Badge,
  Card,
  Input,
  Select,
  SearchBar,
  Modal,
  ConfirmDialog,
  PageContainer,
  PageHeader,
  EmptyState,
  LoadingSkeleton,
  ErrorBanner,
} from '../../components/ui';
import { formatCurrency } from '../../utils/formatters';

const API_ORIGIN = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1').replace(
  /\/api\/v1\/?$/,
  ''
);

function resolveMenuImageUrl(url) {
  if (!url) return null;
  return url.startsWith('http') || url.startsWith('data:') ? url : `${API_ORIGIN}${url}`;
}

const EMPTY_ITEM = {
  categoryId: '',
  name: '',
  sku: '',
  description: '',
  basePrice: '0',
  prepTimeMins: '15',
  station: 'MAIN_KITCHEN',
  isVeg: false,
  isAvailable: true,
  isSoldOut: false,
  variants: [],
  modifiers: [],
};

export function MenuPage() {
  const toast = useToast();
  const { hasAnyPermission } = useAuth();
  const canCreate = hasAnyPermission(['menu.create', 'menu.manage']);
  const canEdit = hasAnyPermission(['menu.edit', 'menu.manage']);
  const canDelete = hasAnyPermission(['menu.delete', 'menu.manage']);

  const [categories, setCategories] = useState([]);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [activeCat, setActiveCat] = useState('');
  const [search, setSearch] = useState('');
  const [availabilityFilter, setAvailabilityFilter] = useState('');

  // Category modal
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState(null);
  const [catForm, setCatForm] = useState({ name: '', description: '', sortOrder: '0' });
  const [deleteCatTarget, setDeleteCatTarget] = useState(null);

  // Item modal
  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [itemForm, setItemForm] = useState(EMPTY_ITEM);
  const [imagePreview, setImagePreview] = useState(null);
  const [pendingImageDataUrl, setPendingImageDataUrl] = useState(null);
  const [deleteItemTarget, setDeleteItemTarget] = useState(null);
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [catRes, itemRes] = await Promise.all([
        menuApi.listCategories(),
        menuApi.listItems({
          categoryId: activeCat || undefined,
          search: search.trim() || undefined,
          availability: availabilityFilter || undefined,
        }),
      ]);
      setCategories(catRes.data || []);
      setItems(itemRes.data || []);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load menu'));
    } finally {
      setLoading(false);
    }
  }, [activeCat, search, availabilityFilter]);

  useEffect(() => {
    const t = setTimeout(loadData, 200);
    return () => clearTimeout(t);
  }, [loadData]);

  const openAddCategory = () => {
    setEditingCat(null);
    setCatForm({ name: '', description: '', sortOrder: String(categories.length + 1) });
    setCatModalOpen(true);
  };

  const openEditCategory = (cat) => {
    setEditingCat(cat);
    setCatForm({
      name: cat.name,
      description: cat.description || '',
      sortOrder: String(cat.sortOrder ?? 0),
    });
    setCatModalOpen(true);
  };

  const handleSaveCategory = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name: catForm.name.trim(),
        description: catForm.description.trim() || null,
        sortOrder: Number(catForm.sortOrder) || 0,
      };
      if (editingCat) {
        await menuApi.updateCategory(editingCat.id, payload);
        toast.success('Category updated');
      } else {
        await menuApi.createCategory(payload);
        toast.success('Category created');
      }
      setCatModalOpen(false);
      loadData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCategory = async () => {
    if (!deleteCatTarget) return;
    setSaving(true);
    try {
      await menuApi.deleteCategory(deleteCatTarget.id);
      toast.success('Category archived');
      setDeleteCatTarget(null);
      if (String(activeCat) === String(deleteCatTarget.id)) setActiveCat('');
      loadData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const openAddItem = () => {
    setEditingItem(null);
    setItemForm({
      ...EMPTY_ITEM,
      categoryId: activeCat || (categories[0]?.id ? String(categories[0].id) : ''),
    });
    setImagePreview(null);
    setPendingImageDataUrl(null);
    setItemModalOpen(true);
  };

  const openEditItem = (item) => {
    setEditingItem(item);
    setItemForm({
      categoryId: String(item.categoryId),
      name: item.name,
      sku: item.sku || '',
      description: item.description || '',
      basePrice: String(item.basePrice),
      prepTimeMins: String(item.prepTimeMins),
      station: item.station,
      isVeg: item.isVeg,
      isAvailable: item.isAvailable,
      isSoldOut: item.isSoldOut,
      variants: (item.variants || []).map((v) => ({
        id: v.id,
        name: v.name,
        price: String(v.price),
        isDefault: v.isDefault,
      })),
      modifiers: (item.modifiers || []).map((m) => ({
        id: m.id,
        name: m.name,
        modifierType: m.modifierType || 'MODIFIER',
        priceDelta: String(m.priceDelta),
      })),
    });
    setImagePreview(resolveMenuImageUrl(item.imageUrl));
    setPendingImageDataUrl(null);
    setItemModalOpen(true);
  };

  const handleImagePick = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      toast.error('Only PNG, JPG, or WEBP images are supported.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setImagePreview(reader.result);
      setPendingImageDataUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSaveItem = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        categoryId: Number(itemForm.categoryId),
        name: itemForm.name.trim(),
        sku: itemForm.sku.trim() || null,
        description: itemForm.description.trim() || null,
        basePrice: Number(itemForm.basePrice) || 0,
        prepTimeMins: Number(itemForm.prepTimeMins) || 15,
        station: itemForm.station,
        isVeg: itemForm.isVeg,
        isAvailable: itemForm.isAvailable,
        isSoldOut: itemForm.isSoldOut,
        variants: itemForm.variants
          .filter((v) => v.name.trim())
          .map((v) => ({
            ...(v.id ? { id: v.id } : {}),
            name: v.name.trim(),
            price: Number(v.price) || 0,
            isDefault: Boolean(v.isDefault),
          })),
        modifiers: itemForm.modifiers
          .filter((m) => m.name.trim())
          .map((m) => ({
            ...(m.id ? { id: m.id } : {}),
            name: m.name.trim(),
            modifierType: m.modifierType || 'MODIFIER',
            priceDelta: Number(m.priceDelta) || 0,
          })),
      };

      let targetId = editingItem?.id;
      if (editingItem) {
        await menuApi.updateItem(editingItem.id, payload);
        toast.success('Menu item updated');
      } else {
        const res = await menuApi.createItem(payload);
        targetId = res.data?.id;
        toast.success('Menu item created');
      }

      if (pendingImageDataUrl && targetId) {
        await menuApi.uploadImage(targetId, pendingImageDataUrl);
      }

      setItemModalOpen(false);
      loadData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleToggleSoldOut = async (item) => {
    try {
      await menuApi.updateAvailability(item.id, { isSoldOut: !item.isSoldOut });
      toast.success(
        !item.isSoldOut ? `"${item.name}" marked as Sold Out` : `"${item.name}" is back in stock`
      );
      loadData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleDeleteItem = async () => {
    if (!deleteItemTarget) return;
    setSaving(true);
    try {
      await menuApi.deleteItem(deleteItemTarget.id);
      toast.success('Menu item archived');
      setDeleteItemTarget(null);
      loadData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <PageContainer>
      <PageHeader
        title="Menu Management"
        subtitle="Manage food categories, LKR pricing, portion variants, extra toppings, modifiers, and availability."
        actions={
          <div className="flex items-center gap-2">
            {canCreate && (
              <>
                <Button size="sm" variant="secondary" onClick={openAddCategory}>
                  <Layers className="w-4 h-4" />
                  Add Category
                </Button>
                <Button size="sm" onClick={openAddItem}>
                  <Plus className="w-4 h-4" />
                  Add Food Item
                </Button>
              </>
            )}
          </div>
        }
      />

      {/* Category Filter Strip */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setActiveCat('')}
          className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition whitespace-nowrap ${
            activeCat === ''
              ? 'bg-brand-600 text-white'
              : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
          }`}
        >
          All Categories ({items.length})
        </button>
        {categories.map((cat) => (
          <div key={cat.id} className="inline-flex items-center gap-1 bg-white border border-slate-200 rounded-lg pr-1">
            <button
              type="button"
              onClick={() => setActiveCat(String(cat.id))}
              className={`px-3 py-2 rounded-l-lg text-xs font-semibold transition whitespace-nowrap ${
                String(activeCat) === String(cat.id)
                  ? 'bg-brand-600 text-white'
                  : 'text-slate-700 hover:bg-slate-50'
              }`}
            >
              {cat.name} ({cat.itemCount})
            </button>
            {canEdit && (
              <button
                type="button"
                onClick={() => openEditCategory(cat)}
                className="p-1 text-slate-400 hover:text-slate-700"
                title="Edit category"
              >
                <Edit2 className="w-3 h-3" />
              </button>
            )}
            {canDelete && (
              <button
                type="button"
                onClick={() => setDeleteCatTarget(cat)}
                className="p-1 text-slate-400 hover:text-rose-600"
                title="Delete category"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            )}
          </div>
        ))}
      </div>

      {/* Search & Availability Filters */}
      <Card className="p-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <SearchBar
            value={search}
            onChange={setSearch}
            placeholder="Search food name, SKU, or description..."
            className="sm:col-span-2"
          />
          <Select value={availabilityFilter} onChange={(e) => setAvailabilityFilter(e.target.value)}>
            <option value="">All Availability</option>
            <option value="available">Available Only</option>
            <option value="sold_out">Sold Out</option>
            <option value="unavailable">Unavailable</option>
          </Select>
        </div>
      </Card>

      {error && <ErrorBanner message={error} onRetry={loadData} />}

      {/* Menu Cards Grid */}
      {loading ? (
        <Card className="p-6">
          <LoadingSkeleton rows={5} />
        </Card>
      ) : items.length === 0 ? (
        <Card>
          <EmptyState
            icon={Utensils}
            title="No menu items found"
            description="Add a new food item or adjust your category/search filters."
            action={canCreate ? <Button onClick={openAddItem}>Add Food Item</Button> : null}
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {items.map((item) => (
            <Card key={item.id} className="overflow-hidden flex flex-col">
              <div className="h-40 bg-slate-100 relative flex items-center justify-center overflow-hidden">
                {item.imageUrl ? (
                  <img
                    src={resolveMenuImageUrl(item.imageUrl)}
                    alt={item.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <Utensils className="w-10 h-10 text-slate-300" />
                )}
                <div className="absolute top-3 left-3 flex items-center gap-1.5">
                  <Badge variant="neutral">{item.foodId}</Badge>
                  {item.isVeg && <Badge variant="success">Veg</Badge>}
                </div>
                <div className="absolute top-3 right-3">
                  {item.isSoldOut ? (
                    <Badge variant="danger">Sold Out</Badge>
                  ) : item.isAvailable ? (
                    <Badge variant="success">Available</Badge>
                  ) : (
                    <Badge variant="warning">Unavailable</Badge>
                  )}
                </div>
              </div>

              <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-[11px] font-medium text-brand-600 uppercase">
                        {item.categoryName}
                      </p>
                      <h3 className="text-base font-bold text-slate-900 mt-0.5">{item.name}</h3>
                    </div>
                    <p className="text-base font-bold text-slate-900 shrink-0">
                      {formatCurrency(item.basePrice, 'Rs.')}
                    </p>
                  </div>
                  {item.description && (
                    <p className="text-xs text-slate-500 mt-1.5 line-clamp-2">{item.description}</p>
                  )}

                  <div className="flex flex-wrap items-center gap-1.5 mt-3 text-[11px] text-slate-500">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100">
                      <Clock className="w-3 h-3" /> {item.prepTimeMins}m
                    </span>
                    {item.variants.length > 0 && (
                      <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700">
                        {item.variants.length} variant(s)
                      </span>
                    )}
                    {item.modifiers.length > 0 && (
                      <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-700">
                        {item.modifiers.length} modifier(s)
                      </span>
                    )}
                  </div>
                </div>

                {canEdit && (
                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                    <Button
                      size="xs"
                      variant={item.isSoldOut ? 'success' : 'secondary'}
                      onClick={() => handleToggleSoldOut(item)}
                    >
                      {item.isSoldOut ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Restock
                        </>
                      ) : (
                        <>
                          <Ban className="w-3.5 h-3.5" />
                          Mark Sold Out
                        </>
                      )}
                    </Button>
                    <div className="flex items-center gap-1">
                      <Button size="xs" variant="ghost" onClick={() => openEditItem(item)}>
                        <Edit2 className="w-3.5 h-3.5" />
                      </Button>
                      {canDelete && (
                        <Button
                          size="xs"
                          variant="ghost"
                          onClick={() => setDeleteItemTarget(item)}
                        >
                          <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                        </Button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Category Modal */}
      <Modal
        open={catModalOpen}
        onClose={() => setCatModalOpen(false)}
        title={editingCat ? 'Edit Category' : 'Add Menu Category'}
      >
        <form onSubmit={handleSaveCategory} className="space-y-4">
          <Input
            label="Category Name"
            required
            value={catForm.name}
            onChange={(e) => setCatForm({ ...catForm, name: e.target.value })}
            placeholder="e.g. Rice & Kottu"
          />
          <Input
            label="Description"
            value={catForm.description}
            onChange={(e) => setCatForm({ ...catForm, description: e.target.value })}
          />
          <Input
            label="Sort Order"
            type="number"
            min="0"
            value={catForm.sortOrder}
            onChange={(e) => setCatForm({ ...catForm, sortOrder: e.target.value })}
          />
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <Button variant="secondary" onClick={() => setCatModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Save Category
            </Button>
          </div>
        </form>
      </Modal>

      {/* Add / Edit Food Item Modal */}
      <Modal
        open={itemModalOpen}
        onClose={() => setItemModalOpen(false)}
        title={editingItem ? `Edit ${editingItem.name}` : 'Add Food Item'}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSaveItem} className="space-y-4">
          <div className="flex items-center gap-4 p-3 rounded-xl bg-slate-50 border border-slate-200">
            <div className="w-16 h-16 rounded-xl bg-white border border-slate-200 overflow-hidden flex items-center justify-center shrink-0">
              {imagePreview ? (
                <img src={imagePreview} alt="Preview" className="w-full h-full object-cover" />
              ) : (
                <Utensils className="w-6 h-6 text-slate-300" />
              )}
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-800">Food Image</p>
              <label className="mt-1 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                Upload Photo
                <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleImagePick} className="hidden" />
              </label>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Food Name"
              required
              value={itemForm.name}
              onChange={(e) => setItemForm({ ...itemForm, name: e.target.value })}
              placeholder="e.g. Chicken Fried Rice"
            />
            <Select
              label="Category"
              required
              value={itemForm.categoryId}
              onChange={(e) => setItemForm({ ...itemForm, categoryId: e.target.value })}
            >
              <option value="">Select category...</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <Input
              label="Base Price (LKR)"
              type="number"
              min="0"
              step="0.01"
              required
              value={itemForm.basePrice}
              onChange={(e) => setItemForm({ ...itemForm, basePrice: e.target.value })}
            />
            <Input
              label="Prep Time (mins)"
              type="number"
              min="1"
              required
              value={itemForm.prepTimeMins}
              onChange={(e) => setItemForm({ ...itemForm, prepTimeMins: e.target.value })}
            />
            <Input
              label="Food ID / SKU"
              value={itemForm.sku}
              onChange={(e) => setItemForm({ ...itemForm, sku: e.target.value })}
              placeholder="MNU-001"
            />
            <Select
              label="Kitchen Station"
              value={itemForm.station}
              onChange={(e) => setItemForm({ ...itemForm, station: e.target.value })}
            >
              <option value="MAIN_KITCHEN">Main Kitchen</option>
              <option value="HOT_KITCHEN">Hot Kitchen</option>
              <option value="COLD_KITCHEN">Cold Kitchen</option>
              <option value="BEVERAGE_STATION">Beverage Station</option>
              <option value="DESSERT_STATION">Dessert Station</option>
              <option value="BAKERY">Bakery</option>
            </Select>
          </div>

          <Input
            label="Description"
            value={itemForm.description}
            onChange={(e) => setItemForm({ ...itemForm, description: e.target.value })}
            placeholder="Short appetizing dish description"
          />

          <div className="flex flex-wrap items-center gap-5 text-xs">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={itemForm.isAvailable}
                onChange={(e) => setItemForm({ ...itemForm, isAvailable: e.target.checked })}
              />
              <span>Available on Menu</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={itemForm.isSoldOut}
                onChange={(e) => setItemForm({ ...itemForm, isSoldOut: e.target.checked })}
              />
              <span>Mark as Sold Out</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={itemForm.isVeg}
                onChange={(e) => setItemForm({ ...itemForm, isVeg: e.target.checked })}
              />
              <span>Vegetarian</span>
            </label>
          </div>

          {/* Variants / Portion Sizes */}
          <div className="space-y-2 pt-3 border-t border-slate-100">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-slate-800">Variants / Portion Sizes</p>
              <Button
                size="xs"
                variant="secondary"
                onClick={() =>
                  setItemForm({
                    ...itemForm,
                    variants: [...itemForm.variants, { name: '', price: itemForm.basePrice, isDefault: false }],
                  })
                }
              >
                + Add Variant
              </Button>
            </div>
            {itemForm.variants.map((v, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <input
                  placeholder="Portion (e.g. Regular, Large)"
                  value={v.name}
                  onChange={(e) => {
                    const next = [...itemForm.variants];
                    next[idx] = { ...next[idx], name: e.target.value };
                    setItemForm({ ...itemForm, variants: next });
                  }}
                  className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                />
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="LKR Price"
                  value={v.price}
                  onChange={(e) => {
                    const next = [...itemForm.variants];
                    next[idx] = { ...next[idx], price: e.target.value };
                    setItemForm({ ...itemForm, variants: next });
                  }}
                  className="w-32 rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                />
                <button
                  type="button"
                  onClick={() =>
                    setItemForm({
                      ...itemForm,
                      variants: itemForm.variants.filter((_, i) => i !== idx),
                    })
                  }
                  className="p-1.5 text-slate-400 hover:text-rose-600"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          {/* Modifiers & Extra Toppings */}
          <div className="space-y-2 pt-3 border-t border-slate-100">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-slate-800">Extra Toppings & Modifiers</p>
              <Button
                size="xs"
                variant="secondary"
                onClick={() =>
                  setItemForm({
                    ...itemForm,
                    modifiers: [
                      ...itemForm.modifiers,
                      { name: '', modifierType: 'EXTRA_TOPPING', priceDelta: '0' },
                    ],
                  })
                }
              >
                + Add Modifier
              </Button>
            </div>
            {itemForm.modifiers.map((m, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <input
                  placeholder="e.g. Extra Cheese, Spicy"
                  value={m.name}
                  onChange={(e) => {
                    const next = [...itemForm.modifiers];
                    next[idx] = { ...next[idx], name: e.target.value };
                    setItemForm({ ...itemForm, modifiers: next });
                  }}
                  className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                />
                <select
                  value={m.modifierType}
                  onChange={(e) => {
                    const next = [...itemForm.modifiers];
                    next[idx] = { ...next[idx], modifierType: e.target.value };
                    setItemForm({ ...itemForm, modifiers: next });
                  }}
                  className="w-36 rounded-lg border border-slate-300 px-2 py-1.5 text-xs bg-white"
                >
                  <option value="EXTRA_TOPPING">Extra Topping</option>
                  <option value="MODIFIER">Modifier</option>
                </select>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="+LKR"
                  value={m.priceDelta}
                  onChange={(e) => {
                    const next = [...itemForm.modifiers];
                    next[idx] = { ...next[idx], priceDelta: e.target.value };
                    setItemForm({ ...itemForm, modifiers: next });
                  }}
                  className="w-24 rounded-lg border border-slate-300 px-2 py-1.5 text-xs"
                />
                <button
                  type="button"
                  onClick={() =>
                    setItemForm({
                      ...itemForm,
                      modifiers: itemForm.modifiers.filter((_, i) => i !== idx),
                    })
                  }
                  className="p-1.5 text-slate-400 hover:text-rose-600"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-2 pt-4 border-t border-slate-200">
            <Button variant="secondary" onClick={() => setItemModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              {editingItem ? 'Save Changes' : 'Create Food Item'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteCatTarget)}
        onClose={() => setDeleteCatTarget(null)}
        onConfirm={handleDeleteCategory}
        loading={saving}
        title="Delete Menu Category"
        confirmLabel="Delete Category"
        message={`Delete category "${deleteCatTarget?.name}"? Categories with active food items are protected and cannot be deleted.`}
      />

      <ConfirmDialog
        open={Boolean(deleteItemTarget)}
        onClose={() => setDeleteItemTarget(null)}
        onConfirm={handleDeleteItem}
        loading={saving}
        title="Archive Food Item"
        confirmLabel="Archive Item"
        message={`Archive "${deleteItemTarget?.name}"? Historical order prices and receipts will remain untouched.`}
      />
    </PageContainer>
  );
}
