import { useState, FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '@/store/authStore';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { usePosStore } from '@/store/posStore';

export default function LoginPage() {
  const [email, setEmail] = useState('admin@foodics.demo');
  const [password, setPassword] = useState('admin123');
  const [error, setError] = useState('');
  const { login, isLoading, user } = useAuthStore();
  const { setBranchId } = usePosStore();
  const navigate = useNavigate();

  if (user) {
    navigate('/pos');
    return null;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    try {
      await login(email, password);
      const auth = useAuthStore.getState();
      if (auth.user?.branchId) {
        setBranchId(auth.user.branchId);
      }
      navigate('/pos');
    } catch (err: any) {
      setError(err.response?.data?.error ?? 'Login failed. Please try again.');
    }
  }

  return (
    <div className="flex h-screen items-center justify-center bg-gray-50">
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-primary text-white font-bold text-3xl mb-4">
            F
          </div>
          <h1 className="text-3xl font-bold text-gray-900">Foodics POS</h1>
          <p className="text-gray-500 mt-1">Sign in to your account</p>
        </div>

        <form onSubmit={handleSubmit} className="bg-white rounded-2xl shadow-sm border p-8 space-y-4">
          {error && (
            <div className="rounded-lg bg-red-50 border border-red-200 p-3 text-sm text-red-700">
              {error}
            </div>
          )}

          <div className="space-y-2">
            <label className="text-sm font-medium text-gray-700" htmlFor="email">
              Email
            </label>
            <Input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@foodics.demo"
              required
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-gray-700" htmlFor="password">
              Password
            </label>
            <Input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              required
            />
          </div>

          <Button type="submit" className="w-full" disabled={isLoading}>
            {isLoading ? 'Signing in...' : 'Sign In'}
          </Button>

          <div className="mt-4 rounded-lg bg-blue-50 border border-blue-100 p-3 text-xs text-blue-700 space-y-1">
            <p className="font-medium">Demo credentials:</p>
            <p>Owner: admin@foodics.demo / admin123</p>
            <p>Cashier: cashier@foodics.demo / cashier123</p>
            <p>Kitchen: kitchen@foodics.demo / kitchen123</p>
          </div>
        </form>
      </div>
    </div>
  );
}
