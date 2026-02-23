import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Users } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import api from '@/lib/api';

interface Table {
  id: string;
  name: string;
  capacity: number;
  status: 'AVAILABLE' | 'OCCUPIED' | 'RESERVED';
  currentOrderId?: string;
}

interface TableSection {
  id: string;
  name: string;
  tables: Table[];
}

const statusColors = {
  AVAILABLE: 'bg-green-100 border-green-300 text-green-800',
  OCCUPIED: 'bg-red-100 border-red-300 text-red-800',
  RESERVED: 'bg-yellow-100 border-yellow-300 text-yellow-800',
};

const statusBadge = {
  AVAILABLE: 'success' as const,
  OCCUPIED: 'destructive' as const,
  RESERVED: 'warning' as const,
};

export default function TablesPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();

  const { data: sections = [] } = useQuery<TableSection[]>({
    queryKey: ['tables'],
    queryFn: async () => (await api.get('/tables')).data.data,
    refetchInterval: 15000, // auto-refresh every 15s
  });

  const updateStatusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      api.patch(`/tables/${id}/status`, { status }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['tables'] }),
  });

  function handleTableClick(table: Table) {
    if (table.status === 'OCCUPIED' && table.currentOrderId) {
      navigate(`/orders/${table.currentOrderId}`);
    }
  }

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">Table Management</h1>
        <div className="flex items-center gap-4 text-sm text-gray-500">
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full bg-green-400 inline-block" /> Available
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full bg-red-400 inline-block" /> Occupied
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full bg-yellow-400 inline-block" /> Reserved
          </span>
        </div>
      </div>

      <div className="space-y-8">
        {sections.map((section) => (
          <div key={section.id}>
            <h2 className="text-lg font-semibold text-gray-700 mb-3 border-b pb-2">{section.name}</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
              {section.tables.map((table) => (
                <div
                  key={table.id}
                  onClick={() => handleTableClick(table)}
                  className={`flex flex-col items-center justify-center rounded-2xl border-2 p-4 transition-all cursor-pointer hover:shadow-md ${statusColors[table.status]}`}
                >
                  <p className="text-2xl font-bold">{table.name}</p>
                  <div className="flex items-center gap-1 mt-1 text-xs opacity-70">
                    <Users className="h-3 w-3" />
                    <span>{table.capacity}</span>
                  </div>
                  <Badge variant={statusBadge[table.status]} className="mt-2 text-xs">
                    {table.status}
                  </Badge>
                  {table.status !== 'OCCUPIED' && (
                    <div className="mt-2 flex gap-1">
                      {table.status === 'AVAILABLE' ? (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            updateStatusMutation.mutate({ id: table.id, status: 'RESERVED' });
                          }}
                          className="text-xs bg-yellow-200 text-yellow-800 px-2 py-0.5 rounded-full hover:bg-yellow-300"
                        >
                          Reserve
                        </button>
                      ) : (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            updateStatusMutation.mutate({ id: table.id, status: 'AVAILABLE' });
                          }}
                          className="text-xs bg-green-200 text-green-800 px-2 py-0.5 rounded-full hover:bg-green-300"
                        >
                          Free
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
