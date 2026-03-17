import { useEffect, useState } from 'react';
import { listOrders, getOrder } from '../api/orders';

export function AdminOrdersPage() {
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
      } catch (err: any) {
        setError(err?.message || 'Impossible de charger les commandes');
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
    } catch (err: any) {
      setError(err?.message || 'Impossible de charger le détail de la commande');
    }
  }

  return (
    <div className="store-layout">
      <h1 className="page-title">Commandes</h1>
      <p className="page-subtitle">
        Vue d’ensemble des commandes passées sur la boutique.
      </p>

      {loading && (
        <div className="centered">
          <div className="spinner" />
        </div>
      )}

      {error && <div className="form-error">{error}</div>}

      {!loading && !error && (
        <div className="admin-layout">
          <div className="admin-panel">
            <h2 className="section-title">Liste des commandes</h2>
            {orders.length === 0 ? (
              <div className="empty-state">Aucune commande pour le moment.</div>
            ) : (
              <table className="table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Date</th>
                    <th>Client</th>
                    <th>E‑mail</th>
                    <th>Total</th>
                    <th>Statut</th>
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
                      <td>{new Date(o.created_at).toLocaleString()}</td>
                      <td>{o.customer_name}</td>
                      <td>{o.customer_email}</td>
                      <td>{Number(Number(o.total_amount) % 1 === 0 ? Number(o.total_amount) : Number(o.total_amount).toFixed(2))}DH</td>
                      <td>{o.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <div className="admin-panel">
            <h2 className="section-title">Détail de la commande</h2>
            {!selectedOrderId && (
              <div className="empty-state">
                Sélectionnez une commande pour voir le détail.
              </div>
            )}
            {selectedOrderId && !orderDetail && (
              <div className="centered">
                <div className="spinner" />
              </div>
            )}
            {orderDetail && (
              <div className="order-detail">
                <p>
                  <strong>Commande :</strong> #{orderDetail.order.id}
                </p>
                <p>
                  <strong>Client :</strong> {orderDetail.order.customer_name} (
                  {orderDetail.order.customer_email})
                </p>
                <p>
                  <strong>Adresse :</strong> {orderDetail.order.customer_address}
                </p>
                <p>
                  <strong>Total :</strong>{' '}
                  {Number(Number(orderDetail.order.total_amount) % 1 === 0 ? Number(orderDetail.order.total_amount) : Number(orderDetail.order.total_amount).toFixed(2))}DH
                </p>
                <p>
                  <strong>Statut :</strong> {orderDetail.order.status}
                </p>

                <h3 className="section-title">Articles</h3>
                <table className="table">
                  <thead>
                    <tr>
                      <th>Produit</th>
                      <th>Quantité</th>
                      <th>Prix unitaire</th>
                      <th>Total ligne</th>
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

