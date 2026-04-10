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
import { useI18n } from '../context/I18nContext';
import { translateApiError } from '../utils/translateApiError';
import { formatOrderStatusLabel } from '../utils/adminOrderStatus';

const CHART_COLORS = ['#10b981', '#8b5cf6', '#f59e0b', '#06b6d4', '#ec4899', '#6366f1'];

export function AdminDashboardPage() {
  const { t, locale } = useI18n();
  const dateLocale = locale === 'fr' ? 'fr-FR' : 'en-GB';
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
        setError(translateApiError(err, t) || t('admin.dashboard.loadFailed'));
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

  const ordersByStatusData = Object.entries(stats.ordersByStatus).map(
    ([name, value]) => ({
      name: formatOrderStatusLabel(name, t),
      value,
    }),
  );

  const statCards = [
    {
      id: 'revenue',
      label: t('admin.dashboard.totalRevenue'),
      value: `${Number(Number(stats.totalRevenue) % 1 === 0 ? Number(stats.totalRevenue) : Number(stats.totalRevenue).toFixed(2))}DH`,
      color: 'emerald',
      icon: 'MAD',
    },
    {
      id: 'orders',
      label: t('admin.dashboard.totalOrders'),
      value: stats.totalOrders.toLocaleString(dateLocale),
      color: 'violet',
      icon: '📦',
    },
    {
      id: 'users',
      label: t('admin.dashboard.users'),
      value: stats.totalUsers.toLocaleString(dateLocale),
      color: 'amber',
      icon: '👤',
    },
    {
      id: 'products',
      label: t('admin.dashboard.products'),
      value: stats.totalProducts.toLocaleString(dateLocale),
      color: 'cyan',
      icon: '🛍️',
    },
  ];

  return (
    <div className="admin-dashboard">
      <div className="admin-dashboard-header">
        <div>
          <h1 className="admin-dashboard-title">{t('admin.dashboard.title')}</h1>
          <p className="admin-dashboard-subtitle">{t('admin.dashboard.subtitle')}</p>
        </div>
      </div>

      <div className="dashboard-stat-cards">
        {statCards.map((card) => (
          <div
            key={card.id}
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
          <h2 className="dashboard-chart-title">{t('admin.dashboard.revenue30d')}</h2>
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
                    tickFormatter={(v) =>
                      v
                        ? new Date(v).toLocaleDateString(dateLocale, {
                            day: '2-digit',
                            month: 'short',
                          })
                        : ''
                    }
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
                      return [`DH${formatted}`, t('admin.dashboard.tooltipRevenue')];
                    }}
                    labelFormatter={(label) =>
                      label ? new Date(label).toLocaleDateString(dateLocale) : ''
                    }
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
              <div className="dashboard-chart-empty">{t('admin.dashboard.emptyRevenue')}</div>
            )}
          </div>
        </div>

        <div className="dashboard-chart-panel">
          <h2 className="dashboard-chart-title">{t('admin.dashboard.ordersUnpaid')}</h2>
          <p className="page-subtitle" style={{ marginTop: '-0.5rem', marginBottom: '0.75rem' }}>
            <strong>{t('admin.dashboard.unpaidLabel')}</strong>{' '}
            {t('admin.dashboard.ordersUnpaidHintRest')}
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
              <div className="dashboard-chart-empty">{t('admin.dashboard.emptyOrders')}</div>
            )}
          </div>
        </div>
      </div>

      <div className="dashboard-recent">
        <div className="dashboard-chart-panel">
          <div className="dashboard-recent-header">
            <h2 className="dashboard-chart-title">{t('admin.dashboard.recentOrders')}</h2>
            <Link to="/admin/orders" className="dashboard-link">
              {t('admin.dashboard.viewAll')}
            </Link>
          </div>
          {recentOrders.length > 0 ? (
            <div className="table-wrapper">
              <table className="table">
                <thead>
                  <tr>
                    <th>{t('admin.dashboard.thId')}</th>
                    <th>{t('admin.dashboard.thDate')}</th>
                    <th>{t('admin.dashboard.thCustomer')}</th>
                    <th>{t('admin.dashboard.thTotal')}</th>
                    <th>{t('admin.dashboard.thStatus')}</th>
                  </tr>
                </thead>
                <tbody>
                  {recentOrders.map((o) => (
                    <tr key={o.id}>
                      <td>#{o.id}</td>
                      <td>{new Date(o.created_at).toLocaleString(dateLocale)}</td>
                      <td>{o.customer_name}</td>
                      <td>{Number(Number(o.total_amount) % 1 === 0 ? Number(o.total_amount) : Number(o.total_amount).toFixed(2))}DH</td>
                      <td>{formatOrderStatusLabel(String(o.status), t)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="dashboard-chart-empty">{t('admin.dashboard.emptyRecentOrders')}</div>
          )}
        </div>
      </div>
    </div>
  );
}
