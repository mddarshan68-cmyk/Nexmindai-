import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  Loader2,
  RefreshCw,
  ShieldAlert,
  X,
} from 'lucide-react';
import {
  AI_PRODUCTS,
  formatPlanName,
  isProPlan,
  type PlanTier,
  type SubscriptionRequest,
  type UsageLog,
  type UserProfile,
} from '../types';
import {
  adminResolveSubscriptionRequest,
  adminUpdateUserPlan,
  fetchAdminDashboardData,
} from '../lib/firebase';

interface AdminDashboardProps {
  isAdmin: boolean;
  providersStatus: { gemini: boolean; openai: boolean };
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  isAdmin,
  providersStatus,
}) => {
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [requests, setRequests] = useState<SubscriptionRequest[]>([]);
  const [usageLogs, setUsageLogs] = useState<UsageLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    setError(null);
    try {
      const data = await fetchAdminDashboardData();
      setUsers(data.users);
      setRequests(
        data.requests.sort((a, b) => {
          if (a.status === 'pending' && b.status !== 'pending') return -1;
          if (b.status === 'pending' && a.status !== 'pending') return 1;
          return 0;
        })
      );
      setUsageLogs(data.usageLogs);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load admin metrics.');
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  if (!isAdmin) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center space-y-3">
        <ShieldAlert className="w-10 h-10 text-amber-400 mx-auto" />
        <h1 className="font-display text-2xl font-semibold">Admin access required</h1>
        <p className="text-sm text-[#B8AD99]">
          This dashboard is restricted to verified NEXMIND AI administrators.
        </p>
      </div>
    );
  }

  const proCount = users.filter((u) => isProPlan(u.planTier)).length;
  const freeCount = users.length - proCount;
  const pendingCount = requests.filter((r) => r.status === 'pending').length;

  const usageByProduct = AI_PRODUCTS.map((p) => ({
    id: p.id,
    name: p.shortName,
    accent: p.accent,
    count: usageLogs.filter((l) => l.productId === p.id).length,
  }));
  const maxProductCount = Math.max(...usageByProduct.map((p) => p.count), 1);

  const handleDecision = async (req: SubscriptionRequest, decision: 'approved' | 'rejected') => {
    setBusyId(req.id);
    setError(null);
    try {
      await adminResolveSubscriptionRequest({ request: req, decision });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update request.');
    } finally {
      setBusyId(null);
    }
  };

  const handlePlanChange = async (user: UserProfile, tier: PlanTier) => {
    setBusyId(user.uid);
    setError(null);
    try {
      await adminUpdateUserPlan({
        uid: user.uid,
        planTier: tier,
        planSegment: tier.startsWith('student') ? 'student' : user.planSegment,
        studentDiscount: user.studentDiscount,
        resetCredits: false,
      });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update user plan.');
    } finally {
      setBusyId(null);
    }
  };

  const handleResetCredits = async (user: UserProfile) => {
    setBusyId(`reset_${user.uid}`);
    setError(null);
    try {
      await adminUpdateUserPlan({
        uid: user.uid,
        planTier: user.planTier,
        planSegment: user.planSegment,
        studentDiscount: user.studentDiscount,
        resetCredits: true,
      });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reset credits.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 animate-rise-in">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold">Admin Dashboard</h1>
          <p className="text-sm text-[#B8AD99] mt-1">
            Monitor accounts, Free vs Pro usage, pending upgrades, and AI provider readiness.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadData()}
          disabled={loading}
          className="h-10 px-4 rounded-xl bg-[#141418] border border-white/10 text-xs font-medium text-[#F6F1E7] inline-flex items-center gap-2 hover:bg-[#1C1C22]"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-3.5 text-xs text-amber-200 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 text-amber-400" />
          <span>{error}</span>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Accounts', value: users.length, sub: `${freeCount} Free` },
          { label: 'Active Pro Plans', value: proCount, sub: 'Student & Professional' },
          { label: 'Pending Upgrades', value: pendingCount, sub: 'Awaiting review' },
          { label: 'Logged AI Requests', value: usageLogs.length, sub: 'Across 7 products' },
        ].map((kpi) => (
          <div key={kpi.label} className="rounded-2xl bg-[#0C0C0E] border border-white/8 p-5">
            <p className="text-xs text-[#8D8474]">{kpi.label}</p>
            <p className="font-display text-3xl font-semibold tabular-nums mt-1.5 text-[#FAF6EE]">
              {loading ? '—' : kpi.value}
            </p>
            <p className="text-[11px] text-[#B8AD99] mt-1">{kpi.sub}</p>
          </div>
        ))}
      </div>

      {/* Product Usage & AI Providers */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 rounded-2xl bg-[#0C0C0E] border border-white/8 p-6 space-y-4">
          <h2 className="font-display text-lg font-semibold">Usage by AI Product</h2>
          <div className="space-y-3">
            {usageByProduct.map((item) => (
              <div key={item.id} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-[#D4CBB8]">{item.name}</span>
                  <span className="font-mono tabular-nums text-[#8D8474]">{item.count}</span>
                </div>
                <div className="h-2 rounded-full bg-white/8 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${Math.max((item.count / maxProductCount) * 100, item.count > 0 ? 4 : 0)}%`,
                      backgroundColor: item.accent,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl bg-[#0C0C0E] border border-white/8 p-6 space-y-4">
          <h2 className="font-display text-lg font-semibold">Server AI Configuration</h2>
          <div className="space-y-3 text-sm">
            <div className="p-3.5 rounded-xl bg-[#141418] border border-white/8 flex items-center justify-between">
              <span>Gemini API</span>
              <span className={providersStatus.gemini ? 'text-emerald-400 text-xs' : 'text-amber-400 text-xs'}>
                {providersStatus.gemini ? 'Configured' : 'Needs key'}
              </span>
            </div>
            <div className="p-3.5 rounded-xl bg-[#141418] border border-white/8 flex items-center justify-between">
              <span>OpenAI API</span>
              <span className={providersStatus.openai ? 'text-emerald-400 text-xs' : 'text-[#8D8474] text-xs'}>
                {providersStatus.openai ? 'Configured' : 'Optional / unset'}
              </span>
            </div>
          </div>
          <p className="text-xs text-[#7E7666] leading-relaxed">
            API keys are stored exclusively on the server via environment secrets.
          </p>
        </div>
      </div>

      {/* Subscription Requests */}
      <div className="rounded-2xl bg-[#0C0C0E] border border-white/8 p-6 space-y-4">
        <h2 className="font-display text-lg font-semibold">Subscription Upgrade Requests</h2>
        {requests.length === 0 ? (
          <p className="text-sm text-[#7E7666]">No subscription requests submitted yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-white/10 text-xs text-[#8D8474]">
                  <th className="py-2.5 pr-4 font-medium">User</th>
                  <th className="py-2.5 pr-4 font-medium">Plan</th>
                  <th className="py-2.5 pr-4 font-medium">Price</th>
                  <th className="py-2.5 pr-4 font-medium">Discount</th>
                  <th className="py-2.5 pr-4 font-medium">Status</th>
                  <th className="py-2.5 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/8">
                {requests.map((req) => (
                  <tr key={req.id}>
                    <td className="py-3 pr-4">
                      <p className="font-medium text-[#F6F1E7]">{req.userName}</p>
                      <p className="text-xs text-[#8D8474]">{req.userEmail}</p>
                    </td>
                    <td className="py-3 pr-4 text-[#D4CBB8]">{formatPlanName(req.planTier)}</td>
                    <td className="py-3 pr-4 font-mono tabular-nums text-[#E8C967]">
                      ₹{req.effectivePriceInr.toLocaleString('en-IN')}
                    </td>
                    <td className="py-3 pr-4 text-xs text-[#A89E8B] capitalize">
                      {req.studentDiscount}
                      {req.institutionName ? ` (${req.institutionName})` : ''}
                    </td>
                    <td className="py-3 pr-4 text-xs capitalize">
                      <span
                        className={
                          req.status === 'approved'
                            ? 'text-emerald-400'
                            : req.status === 'rejected'
                            ? 'text-red-400'
                            : 'text-[#E8C967]'
                        }
                      >
                        {req.status}
                      </span>
                    </td>
                    <td className="py-3 text-right">
                      {req.status === 'pending' && (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={busyId === req.id}
                            onClick={() => void handleDecision(req, 'approved')}
                            className="h-8 px-3 rounded-lg bg-emerald-500/15 text-emerald-300 text-xs font-medium inline-flex items-center gap-1 hover:bg-emerald-500/25"
                          >
                            {busyId === req.id ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <Check className="w-3 h-3" />
                            )}
                            Approve
                          </button>
                          <button
                            type="button"
                            disabled={busyId === req.id}
                            onClick={() => void handleDecision(req, 'rejected')}
                            className="h-8 px-3 rounded-lg bg-red-500/15 text-red-300 text-xs font-medium inline-flex items-center gap-1 hover:bg-red-500/25"
                          >
                            <X className="w-3 h-3" />
                            Reject
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Users Table */}
      <div className="rounded-2xl bg-[#0C0C0E] border border-white/8 p-6 space-y-4">
        <h2 className="font-display text-lg font-semibold">Registered Users ({users.length})</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="border-b border-white/10 text-xs text-[#8D8474]">
                <th className="py-2.5 pr-4 font-medium">Account</th>
                <th className="py-2.5 pr-4 font-medium">Today</th>
                <th className="py-2.5 pr-4 font-medium">Total</th>
                <th className="py-2.5 pr-4 font-medium">Plan</th>
                <th className="py-2.5 font-medium text-right">Credits</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/8">
              {users.map((u) => (
                <tr key={u.uid}>
                  <td className="py-3 pr-4">
                    <p className="font-medium text-[#F6F1E7]">{u.displayName}</p>
                    <p className="text-xs text-[#8D8474]">{u.email}</p>
                  </td>
                  <td className="py-3 pr-4 font-mono tabular-nums">{u.creditsUsedToday}</td>
                  <td className="py-3 pr-4 font-mono tabular-nums">{u.totalRequests}</td>
                  <td className="py-3 pr-4">
                    <select
                      aria-label={`Plan for ${u.displayName}`}
                      value={u.planTier}
                      disabled={busyId === u.uid}
                      onChange={(e) => void handlePlanChange(u, e.target.value as PlanTier)}
                      className="h-9 rounded-lg bg-[#141418] border border-white/10 px-2.5 text-xs text-[#F6F1E7] focus:outline-none focus:border-[#D4AF37]"
                    >
                      <option value="free" className="bg-[#0C0C0E]">Free</option>
                      <option value="student_pro_monthly" className="bg-[#0C0C0E]">Student Pro Monthly</option>
                      <option value="student_pro_yearly" className="bg-[#0C0C0E]">Student Pro Yearly</option>
                      <option value="pro_monthly" className="bg-[#0C0C0E]">Professional Pro Monthly</option>
                      <option value="pro_yearly" className="bg-[#0C0C0E]">Professional Pro Yearly</option>
                    </select>
                  </td>
                  <td className="py-3 text-right">
                    <button
                      type="button"
                      disabled={busyId === `reset_${u.uid}`}
                      onClick={() => void handleResetCredits(u)}
                      className="h-8 px-3 rounded-lg bg-[#141418] border border-white/10 text-xs text-[#C7BFA9] hover:text-[#F6F1E7]"
                    >
                      Reset Today
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
