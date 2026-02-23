import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import api from '@/lib/api';

interface Ingredient {
  id: string;
  name: string;
  unit: string;
  currentStock: number;
  lowStockAlert: number;
  isLow: boolean;
}

interface StockMovement {
  id: string;
  ingredientName: string;
  type: string;
  quantity: number;
  note?: string;
  createdAt: string;
}

export default function InventoryPage() {
  const qc = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [movementForm, setMovementForm] = useState({ ingredientId: '', type: 'IN', quantity: '', note: '' });
  const [newIngredient, setNewIngredient] = useState({ name: '', unit: 'KG', currentStock: '', lowStockAlert: '' });

  const { data: ingredients = [] } = useQuery<Ingredient[]>({
    queryKey: ['ingredients'],
    queryFn: async () => (await api.get('/inventory/ingredients')).data.data,
  });

  const { data: movements = [] } = useQuery<StockMovement[]>({
    queryKey: ['movements'],
    queryFn: async () => (await api.get('/inventory/movements?limit=30')).data.data,
  });

  const createIngredientMutation = useMutation({
    mutationFn: (data: any) => api.post('/inventory/ingredients', data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['ingredients'] }); setShowForm(false); },
  });

  const createMovementMutation = useMutation({
    mutationFn: (data: any) => api.post('/inventory/movements', data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['ingredients'] });
      qc.invalidateQueries({ queryKey: ['movements'] });
      setMovementForm({ ingredientId: '', type: 'IN', quantity: '', note: '' });
    },
  });

  const lowStock = ingredients.filter((i) => i.isLow);

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">Inventory</h1>
        <Button onClick={() => setShowForm(true)}>
          <Plus className="h-4 w-4 mr-2" /> Add Ingredient
        </Button>
      </div>

      {/* Low stock alert */}
      {lowStock.length > 0 && (
        <div className="mb-4 rounded-xl bg-red-50 border border-red-200 p-4 flex items-center gap-3">
          <AlertTriangle className="h-5 w-5 text-red-500 flex-shrink-0" />
          <div>
            <p className="font-medium text-red-700">Low Stock Alert</p>
            <p className="text-sm text-red-600">{lowStock.map((i) => i.name).join(', ')}</p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Ingredients list */}
        <div className="lg:col-span-2 space-y-3">
          <h2 className="font-semibold text-gray-700">Ingredients</h2>

          {showForm && (
            <div className="rounded-xl border bg-white p-4 grid grid-cols-2 gap-3">
              <div className="col-span-2">
                <label className="text-sm font-medium mb-1 block">Name</label>
                <Input value={newIngredient.name} onChange={(e) => setNewIngredient((p) => ({ ...p, name: e.target.value }))} placeholder="Ingredient name" />
              </div>
              <div>
                <label className="text-sm font-medium mb-1 block">Unit</label>
                <select
                  value={newIngredient.unit}
                  onChange={(e) => setNewIngredient((p) => ({ ...p, unit: e.target.value }))}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                >
                  {['KG', 'GRAM', 'LITRE', 'ML', 'PIECE'].map((u) => <option key={u}>{u}</option>)}
                </select>
              </div>
              <div>
                <label className="text-sm font-medium mb-1 block">Initial Stock</label>
                <Input type="number" value={newIngredient.currentStock} onChange={(e) => setNewIngredient((p) => ({ ...p, currentStock: e.target.value }))} placeholder="0" />
              </div>
              <div>
                <label className="text-sm font-medium mb-1 block">Low Stock Alert At</label>
                <Input type="number" value={newIngredient.lowStockAlert} onChange={(e) => setNewIngredient((p) => ({ ...p, lowStockAlert: e.target.value }))} placeholder="0" />
              </div>
              <div className="col-span-2 flex gap-2 justify-end">
                <Button variant="outline" onClick={() => setShowForm(false)}>Cancel</Button>
                <Button onClick={() => createIngredientMutation.mutate({
                  name: newIngredient.name,
                  unit: newIngredient.unit,
                  currentStock: parseFloat(newIngredient.currentStock) || 0,
                  lowStockAlert: parseFloat(newIngredient.lowStockAlert) || 0,
                })}>Save</Button>
              </div>
            </div>
          )}

          <div className="overflow-hidden rounded-xl border bg-white">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-gray-50 text-gray-600">
                  <th className="px-4 py-3 text-left font-medium">Ingredient</th>
                  <th className="px-4 py-3 text-center font-medium">Unit</th>
                  <th className="px-4 py-3 text-right font-medium">Stock</th>
                  <th className="px-4 py-3 text-right font-medium">Alert At</th>
                  <th className="px-4 py-3 text-center font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {ingredients.map((ing) => (
                  <tr key={ing.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 font-medium">{ing.name}</td>
                    <td className="px-4 py-3 text-center text-gray-500">{ing.unit}</td>
                    <td className="px-4 py-3 text-right font-mono">{ing.currentStock.toFixed(2)}</td>
                    <td className="px-4 py-3 text-right text-gray-500">{ing.lowStockAlert.toFixed(2)}</td>
                    <td className="px-4 py-3 text-center">
                      {ing.isLow ? (
                        <Badge variant="destructive" className="text-xs">Low</Badge>
                      ) : (
                        <Badge variant="success" className="text-xs">OK</Badge>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Stock movement form + log */}
        <div className="space-y-4">
          <h2 className="font-semibold text-gray-700">Record Movement</h2>
          <div className="rounded-xl border bg-white p-4 space-y-3">
            <div>
              <label className="text-sm font-medium mb-1 block">Ingredient</label>
              <select
                value={movementForm.ingredientId}
                onChange={(e) => setMovementForm((p) => ({ ...p, ingredientId: e.target.value }))}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              >
                <option value="">Select...</option>
                {ingredients.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
              </select>
            </div>
            <div>
              <label className="text-sm font-medium mb-1 block">Type</label>
              <select
                value={movementForm.type}
                onChange={(e) => setMovementForm((p) => ({ ...p, type: e.target.value }))}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              >
                <option value="IN">Stock In (Restock)</option>
                <option value="OUT">Stock Out (Waste/Manual)</option>
                <option value="ADJUSTMENT">Adjustment (Set Exact)</option>
              </select>
            </div>
            <div>
              <label className="text-sm font-medium mb-1 block">Quantity</label>
              <Input type="number" value={movementForm.quantity} onChange={(e) => setMovementForm((p) => ({ ...p, quantity: e.target.value }))} placeholder="0" />
            </div>
            <div>
              <label className="text-sm font-medium mb-1 block">Note</label>
              <Input value={movementForm.note} onChange={(e) => setMovementForm((p) => ({ ...p, note: e.target.value }))} placeholder="Optional note" />
            </div>
            <Button
              className="w-full"
              onClick={() => createMovementMutation.mutate({
                ingredientId: movementForm.ingredientId,
                type: movementForm.type,
                quantity: parseFloat(movementForm.quantity),
                note: movementForm.note || undefined,
              })}
              disabled={!movementForm.ingredientId || !movementForm.quantity}
            >
              Record
            </Button>
          </div>

          <h2 className="font-semibold text-gray-700">Recent Movements</h2>
          <div className="space-y-2 max-h-80 overflow-y-auto">
            {movements.map((m) => (
              <div key={m.id} className="rounded-lg border bg-white px-3 py-2 text-sm">
                <div className="flex items-center justify-between">
                  <span className="font-medium">{m.ingredientName}</span>
                  <span className={`font-mono font-semibold ${m.type === 'IN' ? 'text-green-600' : m.type === 'OUT' ? 'text-red-500' : 'text-blue-500'}`}>
                    {m.type === 'IN' ? '+' : m.type === 'OUT' ? '-' : '='}{m.quantity}
                  </span>
                </div>
                {m.note && <p className="text-gray-400 text-xs mt-0.5">{m.note}</p>}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
