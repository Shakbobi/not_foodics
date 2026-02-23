import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Pencil, Clock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { formatDate } from '@/lib/utils';
import api from '@/lib/api';

interface Employee {
  id: string;
  name: string;
  email: string;
  role: string;
  branchId?: string;
  isActive: boolean;
  createdAt: string;
  branch?: { name: string };
}

const roleColors: Record<string, any> = {
  OWNER: 'default',
  MANAGER: 'secondary',
  CASHIER: 'outline',
  KITCHEN: 'warning',
};

export default function EmployeesPage() {
  const qc = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'CASHIER', branchId: '' });

  const { data: employees = [] } = useQuery<Employee[]>({
    queryKey: ['employees'],
    queryFn: async () => (await api.get('/employees')).data.data,
  });

  const createMutation = useMutation({
    mutationFn: (data: any) => api.post('/employees', data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['employees'] }); setShowForm(false); resetForm(); },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) => api.put(`/employees/${id}`, data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['employees'] }); setEditingId(null); resetForm(); },
  });

  const clockInMutation = useMutation({
    mutationFn: (id: string) => api.post(`/employees/${id}/clock-in`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['employees'] }),
  });

  const clockOutMutation = useMutation({
    mutationFn: (id: string) => api.post(`/employees/${id}/clock-out`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['employees'] }),
  });

  function resetForm() {
    setForm({ name: '', email: '', password: '', role: 'CASHIER', branchId: '' });
  }

  function openEdit(emp: Employee) {
    setEditingId(emp.id);
    setForm({ name: emp.name, email: emp.email, password: '', role: emp.role, branchId: emp.branchId ?? '' });
    setShowForm(true);
  }

  function submit() {
    const data = { ...form };
    if (!data.password) delete (data as any).password;
    if (!data.branchId) delete (data as any).branchId;

    if (editingId) {
      updateMutation.mutate({ id: editingId, data });
    } else {
      createMutation.mutate(data);
    }
  }

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">Employee Management</h1>
        <Button onClick={() => { setShowForm(true); setEditingId(null); resetForm(); }}>
          <Plus className="h-4 w-4 mr-2" /> Add Employee
        </Button>
      </div>

      {showForm && (
        <div className="mb-4 rounded-xl border bg-white p-4 grid grid-cols-2 gap-3">
          <div>
            <label className="text-sm font-medium mb-1 block">Full Name</label>
            <Input value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} placeholder="Name" />
          </div>
          <div>
            <label className="text-sm font-medium mb-1 block">Email</label>
            <Input type="email" value={form.email} onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))} placeholder="email@example.com" />
          </div>
          <div>
            <label className="text-sm font-medium mb-1 block">{editingId ? 'New Password (leave blank to keep)' : 'Password'}</label>
            <Input type="password" value={form.password} onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))} placeholder="••••••••" />
          </div>
          <div>
            <label className="text-sm font-medium mb-1 block">Role</label>
            <select
              value={form.role}
              onChange={(e) => setForm((p) => ({ ...p, role: e.target.value }))}
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
            >
              {['OWNER', 'MANAGER', 'CASHIER', 'KITCHEN'].map((r) => <option key={r}>{r}</option>)}
            </select>
          </div>
          <div className="col-span-2 flex gap-2 justify-end">
            <Button variant="outline" onClick={() => { setShowForm(false); setEditingId(null); }}>Cancel</Button>
            <Button onClick={submit}>{editingId ? 'Update' : 'Create'} Employee</Button>
          </div>
        </div>
      )}

      <div className="overflow-hidden rounded-xl border bg-white">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b bg-gray-50 text-gray-600">
              <th className="px-4 py-3 text-left font-medium">Name</th>
              <th className="px-4 py-3 text-left font-medium">Email</th>
              <th className="px-4 py-3 text-left font-medium">Role</th>
              <th className="px-4 py-3 text-left font-medium">Branch</th>
              <th className="px-4 py-3 text-center font-medium">Status</th>
              <th className="px-4 py-3 text-left font-medium">Joined</th>
              <th className="px-4 py-3 text-right font-medium">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {employees.map((emp) => (
              <tr key={emp.id} className="hover:bg-gray-50">
                <td className="px-4 py-3 font-medium">{emp.name}</td>
                <td className="px-4 py-3 text-gray-500">{emp.email}</td>
                <td className="px-4 py-3">
                  <Badge variant={roleColors[emp.role]}>{emp.role}</Badge>
                </td>
                <td className="px-4 py-3 text-gray-500">{emp.branch?.name ?? '—'}</td>
                <td className="px-4 py-3 text-center">
                  <Badge variant={emp.isActive ? 'success' : 'secondary'}>
                    {emp.isActive ? 'Active' : 'Inactive'}
                  </Badge>
                </td>
                <td className="px-4 py-3 text-gray-500 text-xs">{formatDate(emp.createdAt)}</td>
                <td className="px-4 py-3 text-right">
                  <div className="flex justify-end gap-2">
                    <button onClick={() => openEdit(emp)} className="text-gray-400 hover:text-primary">
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => clockInMutation.mutate(emp.id)}
                      className="text-gray-400 hover:text-green-500"
                      title="Clock In"
                    >
                      <Clock className="h-4 w-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
