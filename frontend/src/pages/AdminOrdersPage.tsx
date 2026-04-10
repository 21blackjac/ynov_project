import { useEffect, useState } from 'react';
import { listOrders, getOrder } from '../api/orders';
import { useI18n } from '../context/I18nContext';
import { translateApiError } from '../utils/translateApiError';
import { formatOrderStatusLabel } from '../utils/adminOrderStatus';

export function AdminOrdersPage() {
  const { t, locale } = useI18n();
  const dateLocale = locale === 'fr' ? 'fr-FR' : 'en-GB';
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [orders, setOrders] = useState<Awaited<ReturnType<typeof listOrders>>['items']>(
    [],
  );
  const [selectedOrderId, setSelectedOrderId] = useState<number | null>(null);
  const [orderDetail, setOrderDetail] =
    useState<Awaited<ReturnType<typeof getOrder>> | null>(null);

  useEffect(() => {
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const res = await listOrders(1, 20);
        setOrders(res.items);
      } catch (err: unknown) {
        setError(translateApiError(err, t) || t('admin.orders.loadFailed'));
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  async function openOrder(id: number) {
    setSelectedOrderId(id);
    setOrderDetail(null);
    try {
      const detail = await getOrder(id);
      setOrderDetail(detail);
    } catch (err: unknown) {
      setError(translateApiError(err, t) || t('admin.orders.detailLoadFailed'));
    }
  }

  return (
    <div className="store-layout">
      <h1 className="page-title">{t('admin.orders.title')}</h1>
      <p className="page-subtitle">{t('admin.orders.subtitle')}</p>

      {loading && (
        <div className="centered">
          <div className="spinner" />
        </div>
      )}

      {error && <div className="form-error">{error}</div>}

      {!loading && !error && (
        <div className="admin-layout">
          <div className="admin-panel">
            <h2 className="section-title">{t('admin.orders.listTitle')}</h2>
            {orders.length === 0 ? (
              <div className="empty-state">{t('admin.orders.empty')}</div>
            ) : (
              <table className="table">
                <thead>
                  <tr>
                    <th>{t('admin.orders.thId')}</th>
                    <th>{t('admin.orders.thDate')}</th>
                    <th>{t('admin.orders.thCustomer')}</th>
                    <th>{t('admin.orders.thEmail')}</th>
                    <th>{t('admin.orders.thTotal')}</th>
                    <th>{t('admin.orders.thStatus')}</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map((o) => (
                    <tr
                      key={o.id}
                      className={
                        selectedOrderId === o.id ? 'table-row-selected' : 'table-row'
                      }
                      onClick={() => openOrder(o.id)}
                    >
                      <td>#{o.id}</td>
                      <td>{new Date(o.created_at).toLocaleString(dateLocale)}</td>
                      <td>{o.customer_name}</td>
                      <td>{o.customer_email}</td>
                      <td>{Number(Number(o.total_amount) % 1 === 0 ? Number(o.total_amount) : Number(o.total_amount).toFixed(2))}DH</td>
                      <td>{formatOrderStatusLabel(String(o.status), t)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <div className="admin-panel">
            <h2 className="section-title">{t('admin.orders.detailTitle')}</h2>
            {!selectedOrderId && (
              <div className="empty-state">{t('admin.orders.selectPrompt')}</div>
            )}
            {selectedOrderId && !orderDetail && (
              <div className="centered">
                <div className="spinner" />
              </div>
            )}
            {orderDetail && (
              <div className="order-detail">
                <p>
                  <strong>{t('admin.orders.labelOrder')}</strong> #{orderDetail.order.id}
                </p>
                <p>
                  <strong>{t('admin.orders.labelCustomer')}</strong>{' '}
                  {orderDetail.order.customer_name} ({orderDetail.order.customer_email})
                </p>
                <p>
                  <strong>{t('admin.orders.labelAddress')}</strong>{' '}
                  {orderDetail.order.customer_address}
                </p>
                <p>
                  <strong>{t('admin.orders.labelTotal')}</strong>{' '}
                  {Number(Number(orderDetail.order.total_amount) % 1 === 0 ? Number(orderDetail.order.total_amount) : Number(orderDetail.order.total_amount).toFixed(2))}DH
                </p>
                <p>
                  <strong>{t('admin.orders.labelStatus')}</strong>{' '}
                  {formatOrderStatusLabel(String(orderDetail.order.status), t)}
                </p>

                <h3 className="section-title">{t('admin.orders.itemsTitle')}</h3>
                <table className="table">
                  <thead>
                    <tr>
                      <th>{t('admin.orders.thProduct')}</th>
                      <th>{t('admin.orders.thQuantity')}</th>
                      <th>{t('admin.orders.thUnitPrice')}</th>
                      <th>{t('admin.orders.thLineTotal')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {orderDetail.items.map((item) => (
                      <tr key={item.id}>
                        <td>{item.name}</td>
                        <td>{item.quantity}</td>
                        <td>{Number(Number(item.unit_price) % 1 === 0 ? Number(item.unit_price) : Number(item.unit_price).toFixed(2))}DH</td>
                        <td>{Number(Number(item.quantity * item.unit_price) % 1 === 0 ? Number(item.quantity * item.unit_price) : Number(item.quantity * item.unit_price).toFixed(2))}DH</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

