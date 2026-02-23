import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Pencil, Trash2, ToggleLeft, ToggleRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { formatCurrency } from '@/lib/utils';
import { useAuthStore } from '@/store/authStore';
import api from '@/lib/api';

interface Category {
  id: string;
  name: string;
  sortOrder: number;
  isActive: boolean;
}

interface Product {
  id: string;
  categoryId: string;
  name: string;
  sku?: string;
  price: number;
  cost: number;
  isActive: boolean;
  modifierGroups: { id: string; name: string }[];
}

export default function MenuPage() {
  const { user } = useAuthStore();
  const currency = user?.currency ?? 'SAR';
  const qc = useQueryClient();

  const [activeTab, setActiveTab] = useState<'categories' | 'products'>('categories');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [showCategoryForm, setShowCategoryForm] = useState(false);
  const [showProductForm, setShowProductForm] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [catName, setCatName] = useState('');
  const [productForm, setProductForm] = useState({ name: '', sku: '', price: '', cost: '', categoryId: '' });

  const { data: categories = [] } = useQuery<Category[]>({
    queryKey: ['categories'],
    queryFn: async () => (await api.get('/categories')).data.data,
  });

  const { data: products = [] } = useQuery<Product[]>({
    queryKey: ['products', selectedCategoryId],
    queryFn: async () => {
      const url = selectedCategoryId ? `/products?categoryId=${selectedCategoryId}` : '/products';
      return (await api.get(url)).data.data;
    },
  });

  const createCategoryMutation = useMutation({
    mutationFn: (data: { name: string }) => api.post('/categories', data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['categories'] }); setShowCategoryForm(false); setCatName(''); },
  });

  const updateCategoryMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) => api.put(`/categories/${id}`, data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['categories'] }); setEditingCategory(null); setCatName(''); },
  });

  const deleteCategoryMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/categories/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['categories'] }),
  });

  const createProductMutation = useMutation({
    mutationFn: (data: any) => api.post('/products', data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['products'] }); setShowProductForm(false); resetProductForm(); },
  });

  const updateProductMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) => api.put(`/products/${id}`, data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['products'] }); setEditingProduct(null); resetProductForm(); },
  });

  const deleteProductMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/products/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['products'] }),
  });

  const toggleProductMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      api.put(`/products/${id}`, { isActive }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['products'] }),
  });

  function resetProductForm() {
    setProductForm({ name: '', sku: '', price: '', cost: '', categoryId: '' });
  }

  function openEditCategory(cat: Category) {
    setEditingCategory(cat);
    setCatName(cat.name);
  }

  function openEditProduct(product: Product) {
    setEditingProduct(product);
    setProductForm({
      name: product.name,
      sku: product.sku ?? '',
      price: product.price.toString(),
      cost: product.cost.toString(),
      categoryId: product.categoryId,
    });
    setShowProductForm(true);
  }

  function submitCategory() {
    if (!catName.trim()) return;
    if (editingCategory) {
      updateCategoryMutation.mutate({ id: editingCategory.id, data: { name: catName } });
    } else {
      createCategoryMutation.mutate({ name: catName });
    }
  }

  function submitProduct() {
    const data = {
      ...productForm,
      price: parseFloat(productForm.price),
      cost: parseFloat(productForm.cost) || 0,
      categoryId: productForm.categoryId || selectedCategoryId,
    };
    if (editingProduct) {
      updateProductMutation.mutate({ id: editingProduct.id, data });
    } else {
      createProductMutation.mutate(data);
    }
  }

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">Menu Management</h1>
        <div className="flex gap-2">
          <Button
            variant={activeTab === 'categories' ? 'default' : 'outline'}
            onClick={() => setActiveTab('categories')}
          >
            Categories
          </Button>
          <Button
            variant={activeTab === 'products' ? 'default' : 'outline'}
            onClick={() => setActiveTab('products')}
          >
            Products
          </Button>
        </div>
      </div>

      {/* Categories Tab */}
      {activeTab === 'categories' && (
        <div>
          <div className="flex justify-end mb-4">
            <Button onClick={() => { setShowCategoryForm(true); setCatName(''); setEditingCategory(null); }}>
              <Plus className="h-4 w-4 mr-2" /> Add Category
            </Button>
          </div>

          {(showCategoryForm || editingCategory) && (
            <div className="mb-4 rounded-xl border bg-white p-4 flex gap-3">
              <Input
                placeholder="Category name"
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                className="flex-1"
              />
              <Button onClick={submitCategory}>Save</Button>
              <Button variant="outline" onClick={() => { setShowCategoryForm(false); setEditingCategory(null); setCatName(''); }}>Cancel</Button>
            </div>
          )}

          <div className="grid gap-3 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
            {categories.map((cat) => (
              <div key={cat.id} className="flex items-center justify-between rounded-xl bg-white border p-4">
                <div>
                  <p className="font-medium">{cat.name}</p>
                  <Badge variant={cat.isActive ? 'success' : 'secondary'} className="mt-1">
                    {cat.isActive ? 'Active' : 'Inactive'}
                  </Badge>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => openEditCategory(cat)} className="text-gray-400 hover:text-primary">
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => {
                      if (confirm('Delete this category?')) deleteCategoryMutation.mutate(cat.id);
                    }}
                    className="text-gray-400 hover:text-red-500"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Products Tab */}
      {activeTab === 'products' && (
        <div>
          <div className="flex items-center justify-between mb-4 gap-3">
            {/* Category filter */}
            <div className="flex gap-2 overflow-x-auto scrollbar-hide">
              <button
                onClick={() => setSelectedCategoryId(null)}
                className={`flex-shrink-0 rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${!selectedCategoryId ? 'bg-primary text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
              >
                All
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => setSelectedCategoryId(cat.id)}
                  className={`flex-shrink-0 rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${selectedCategoryId === cat.id ? 'bg-primary text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
                >
                  {cat.name}
                </button>
              ))}
            </div>
            <Button onClick={() => { setShowProductForm(true); setEditingProduct(null); resetProductForm(); }}>
              <Plus className="h-4 w-4 mr-2" /> Add Product
            </Button>
          </div>

          {showProductForm && (
            <div className="mb-4 rounded-xl border bg-white p-4 grid grid-cols-2 gap-3">
              <div className="col-span-2">
                <label className="text-sm font-medium mb-1 block">Product Name *</label>
                <Input value={productForm.name} onChange={(e) => setProductForm((p) => ({ ...p, name: e.target.value }))} placeholder="Name" />
              </div>
              <div>
                <label className="text-sm font-medium mb-1 block">SKU</label>
                <Input value={productForm.sku} onChange={(e) => setProductForm((p) => ({ ...p, sku: e.target.value }))} placeholder="SKU" />
              </div>
              <div>
                <label className="text-sm font-medium mb-1 block">Category *</label>
                <select
                  value={productForm.categoryId}
                  onChange={(e) => setProductForm((p) => ({ ...p, categoryId: e.target.value }))}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                >
                  <option value="">Select category</option>
                  {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div>
                <label className="text-sm font-medium mb-1 block">Price ({currency}) *</label>
                <Input type="number" value={productForm.price} onChange={(e) => setProductForm((p) => ({ ...p, price: e.target.value }))} placeholder="0.00" />
              </div>
              <div>
                <label className="text-sm font-medium mb-1 block">Cost ({currency})</label>
                <Input type="number" value={productForm.cost} onChange={(e) => setProductForm((p) => ({ ...p, cost: e.target.value }))} placeholder="0.00" />
              </div>
              <div className="col-span-2 flex gap-2 justify-end">
                <Button variant="outline" onClick={() => { setShowProductForm(false); setEditingProduct(null); }}>Cancel</Button>
                <Button onClick={submitProduct}>Save Product</Button>
              </div>
            </div>
          )}

          <div className="overflow-hidden rounded-xl border bg-white">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-gray-50 text-gray-600">
                  <th className="px-4 py-3 text-left font-medium">Name</th>
                  <th className="px-4 py-3 text-left font-medium">Category</th>
                  <th className="px-4 py-3 text-right font-medium">Price</th>
                  <th className="px-4 py-3 text-right font-medium">Cost</th>
                  <th className="px-4 py-3 text-center font-medium">Status</th>
                  <th className="px-4 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {products.map((product) => (
                  <tr key={product.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 font-medium">{product.name}</td>
                    <td className="px-4 py-3 text-gray-500">
                      {categories.find((c) => c.id === product.categoryId)?.name ?? '—'}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-primary">
                      {formatCurrency(product.price, currency)}
                    </td>
                    <td className="px-4 py-3 text-right text-gray-500">
                      {formatCurrency(product.cost, currency)}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <button onClick={() => toggleProductMutation.mutate({ id: product.id, isActive: !product.isActive })}>
                        {product.isActive
                          ? <ToggleRight className="h-5 w-5 text-green-500 mx-auto" />
                          : <ToggleLeft className="h-5 w-5 text-gray-300 mx-auto" />}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex justify-end gap-2">
                        <button onClick={() => openEditProduct(product)} className="text-gray-400 hover:text-primary">
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => { if (confirm('Delete product?')) deleteProductMutation.mutate(product.id); }}
                          className="text-gray-400 hover:text-red-500"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {products.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-gray-400">No products found</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
