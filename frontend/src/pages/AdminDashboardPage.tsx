import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import { getDashboardStats, type DashboardStats } from '../api/stats';
import { listOrders } from '../api/orders';

const CHART_COLORS = ['#10b981', '#8b5cf6', '#f59e0b', '#06b6d4', '#ec4899', '#6366f1'];

export function AdminDashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [recentOrders, setRecentOrders] = useState<Awaited<ReturnType<typeof listOrders>>['items']>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const [statsRes, ordersRes] = await Promise.all([
          getDashboardStats(),
          listOrders(1, 5),
        ]);
        setStats(statsRes);
        setRecentOrders(ordersRes.items);
      } catch (err: unknown) {
        const message = err && typeof err === 'object' && 'message' in err
          ? String((err as { message: unknown }).message)
          : 'Failed to load dashboard';
        setError(message);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  if (loading) {
    return (
      <div className="admin-dashboard">
        <div className="centered">
          <div className="spinner" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="admin-dashboard">
        <div className="form-error">{error}</div>
      </div>
    );
  }

  if (!stats) return null;

  const ordersByStatusData = Object.entries(stats.ordersByStatus).map(([name, value]) => ({
    name,
    value,
  }));

  const statCards = [
    {
      label: 'Total Revenue',
      value: `${Number(Number(stats.totalRevenue) % 1 === 0 ? Number(stats.totalRevenue) : Number(stats.totalRevenue).toFixed(2))}DH`,
      color: 'emerald',
      icon: 'MAD',
    },
    {
      label: 'Total Orders',
      value: stats.totalOrders.toLocaleString(),
      color: 'violet',
      icon: '📦',
    },
    {
      label: 'Users',
      value: stats.totalUsers.toLocaleString(),
      color: 'amber',
      icon: '👤',
    },
    {
      label: 'Products',
      value: stats.totalProducts.toLocaleString(),
      color: 'cyan',
      icon: '🛍️',
    },
  ];

  return (
    <div className="admin-dashboard">
      <div className="admin-dashboard-header">
        <div>
          <h1 className="admin-dashboard-title">Dashboard</h1>
          <p className="admin-dashboard-subtitle">
            Overview of your store performance.
          </p>
        </div>
      </div>

      <div className="dashboard-stat-cards">
        {statCards.map((card) => (
          <div
            key={card.label}
            className={`dashboard-stat-card dashboard-stat-card--${card.color}`}
          >
            <span className="dashboard-stat-card__icon">{card.icon}</span>
            <div className="dashboard-stat-card__content">
              <span className="dashboard-stat-card__value">{card.value}</span>
              <span className="dashboard-stat-card__label">{card.label}</span>
            </div>
          </div>
        ))}
      </div>

      <div className="dashboard-charts">
        <div className="dashboard-chart-panel">
          <h2 className="dashboard-chart-title">Revenue (last 30 days)</h2>
          <div className="dashboard-chart-inner">
            {stats.revenueByDay.length > 0 ? (
              <ResponsiveContainer width="100%" height={280}>
                <AreaChart
                  data={stats.revenueByDay}
                  margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="revenueGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#10b981" stopOpacity={0.4} />
                      <stop offset="100%" stopColor="#10b981" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                  <XAxis
                    dataKey="date"
                    stroke="#94a3b8"
                    tick={{ fill: '#94a3b8', fontSize: 12 }}
                    tickFormatter={(v) => (v ? new Date(v).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }) : '')}
                  />
                  <YAxis
                    stroke="#94a3b8"
                    tick={{ fill: '#94a3b8', fontSize: 12 }}
                    tickFormatter={(v) => `DH${Number(Number(v) % 1 === 0 ? Number(v) : Number(v).toFixed(2))}`}
                  />
                  <Tooltip
                    contentStyle={{
                      background: 'rgba(15,23,42,0.95)',
                      border: '1px solid rgba(148,163,184,0.3)',
                      borderRadius: '8px',
                      color: '#e2e8f0',
                    }}
                    labelStyle={{ color: '#94a3b8' }}
                    formatter={(value) => {
                      const n = Number(value ?? 0);
                      const formatted = Number(n % 1 === 0 ? n : n.toFixed(2));
                      return [`DH${formatted}`, 'Revenue'];
                    }}
                    labelFormatter={(label) => (label ? new Date(label).toLocaleDateString() : '')}
                  />
                  <Area
                    type="monotone"
                    dataKey="revenue"
                    stroke="#10b981"
                    strokeWidth={2}
                    fill="url(#revenueGradient)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="dashboard-chart-empty">No revenue data yet.</div>
            )}
          </div>
        </div>

        <div className="dashboard-chart-panel">
          <h2 className="dashboard-chart-title">Orders &amp; unpaid carts</h2>
          <p className="page-subtitle" style={{ marginTop: '-0.5rem', marginBottom: '0.75rem' }}>
            <strong>unpaid</strong> = signed-in customers with items in cart who have not checked out yet.
          </p>
          <div className="dashboard-chart-inner">
            {ordersByStatusData.length > 0 ? (
              <ResponsiveContainer width="100%" height={280}>
                <PieChart>
                  <Pie
                    data={ordersByStatusData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={100}
                    label={({ name, percent }) =>
                      `${name} ${percent != null ? (percent * 100).toFixed(0) : 0}%`
                    }
                    labelLine={{ stroke: '#94a3b8' }}
                  >
                    {ordersByStatusData.map((_, index) => (
                      <Cell key={index} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      background: 'rgba(15,23,42,0.95)',
                      border: '1px solid rgba(148,163,184,0.3)',
                      borderRadius: '8px',
                      color: '#e2e8f0',
                    }}
                    formatter={(value, name) => [value ?? 0, String(name)]}
                  />
                  <Legend
                    wrapperStyle={{ color: '#94a3b8' }}
                    formatter={(value) => <span style={{ color: '#e2e8f0' }}>{value}</span>}
                  />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="dashboard-chart-empty">No orders yet.</div>
            )}
          </div>
        </div>
      </div>

      <div className="dashboard-recent">
        <div className="dashboard-chart-panel">
          <div className="dashboard-recent-header">
            <h2 className="dashboard-chart-title">Recent orders</h2>
            <Link to="/admin/orders" className="dashboard-link">View all</Link>
          </div>
          {recentOrders.length > 0 ? (
            <div className="table-wrapper">
              <table className="table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Date</th>
                    <th>Customer</th>
                    <th>Total</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {recentOrders.map((o) => (
                    <tr key={o.id}>
                      <td>#{o.id}</td>
                      <td>{new Date(o.created_at).toLocaleString()}</td>
                      <td>{o.customer_name}</td>
                      <td>{Number(Number(o.total_amount) % 1 === 0 ? Number(o.total_amount) : Number(o.total_amount).toFixed(2))}DH</td>
                      <td>{o.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="dashboard-chart-empty">No orders yet.</div>
          )}
        </div>
      </div>
    </div>
  );
}
