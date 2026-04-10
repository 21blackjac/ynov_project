import { useEffect, useState } from 'react';
import {
  createUser,
  deleteUser,
  getUserPurchasedProducts,
  listUsers,
  updateUser,
} from '../api/users';
import type { User, PurchasedProduct } from '../api/users';
import type { UserFormPayload } from '../components/UserForm';
import { useAuth } from '../context/AuthContext';
import { UserForm } from '../components/UserForm';
import { useI18n } from '../context/I18nContext';
import { translateApiError } from '../utils/translateApiError';

export function AdminUsersPage() {
  const { user: currentUser, logout } = useAuth();
  const { t, locale } = useI18n();
  const dateLocale = locale === 'fr' ? 'fr-FR' : 'en-GB';
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<User | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [search, setSearch] = useState('');
  const [purchasesUser, setPurchasesUser] = useState<User | null>(null);
  const [purchasedProducts, setPurchasedProducts] = useState<PurchasedProduct[]>([]);
  const [purchasesLoading, setPurchasesLoading] = useState(false);

  useEffect(() => {
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const res = await listUsers({ page: 1, pageSize: 100, search });
        setUsers(res.items);
      } catch (err: unknown) {
        setError(translateApiError(err, t) || t('admin.users.loadFailed'));
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [search]);

  async function handleCreateOrUpdate(payload: UserFormPayload) {
    if (editing) {
      const updatePayload: Parameters<typeof updateUser>[1] = {
        name: payload.name,
        email: payload.email,
        is_admin: payload.is_admin,
      };
      if (payload.password && payload.password.trim() !== '') {
        updatePayload.newPassword = payload.password;
      }
      const res = await updateUser(editing.id, updatePayload);
      setUsers((prev) =>
        prev.map((u) => (u.id === res.user.id ? res.user : u)),
      );
    } else {
      if (!payload.password || payload.password.trim() === '') {
        throw new Error(t('admin.users.passwordRequiredNew'));
      }
      const res = await createUser({
        name: payload.name,
        email: payload.email,
        password: payload.password,
        is_admin: payload.is_admin,
      });
      setUsers((prev) => [res.user, ...prev]);
    }
    setShowForm(false);
    setEditing(null);
  }

  async function handleDelete(u: User) {
    if (
      !window.confirm(
        t('admin.users.deleteConfirm')
          .replace('{name}', u.name)
          .replace('{email}', u.email),
      )
    )
      return;
    try {
      await deleteUser(u.id);
      setUsers((prev) => prev.filter((item) => item.id !== u.id));
    } catch (err: unknown) {
      alert(translateApiError(err, t) || t('admin.users.deleteFailed'));
    }
  }

  function openCreate() {
    setEditing(null);
    setShowForm(true);
  }

  function openEdit(u: User) {
    setEditing(u);
    setShowForm(true);
  }

  async function openPurchases(u: User) {
    setPurchasesUser(u);
    setPurchasedProducts([]);
    setPurchasesLoading(true);
    try {
      const res = await getUserPurchasedProducts(u.id);
      setPurchasedProducts(res.purchasedProducts ?? []);
    } catch {
      setPurchasedProducts([]);
    } finally {
      setPurchasesLoading(false);
    }
  }

  function closePurchases() {
    setPurchasesUser(null);
    setPurchasedProducts([]);
  }

  function formatDate(createdAt: string | undefined) {
    if (!createdAt) return '—';
    try {
      return new Date(createdAt).toLocaleDateString(dateLocale);
    } catch {
      return createdAt;
    }
  }

  return (
    <div className="admin-layout">
      <div className="admin-header">
        <div>
          <h1 className="page-title">{t('admin.users.title')}</h1>
          <p className="page-subtitle">{t('admin.users.subtitle')}</p>
        </div>
        <div className="admin-header-right">
          {currentUser && (
            <span className="user-chip">
              {currentUser.name}{' '}
              {currentUser.is_admin ? t('nav.adminSuffix') : ''}
            </span>
          )}
          <button className="secondary-button" onClick={logout}>
            {t('admin.users.logout')}
          </button>
        </div>
      </div>

      <div className="admin-toolbar">
        <input
          type="search"
          className="form-input"
          placeholder={t('admin.users.searchPlaceholder')}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ maxWidth: 280 }}
        />
        <button className="primary-button" onClick={openCreate}>
          {t('admin.users.newUser')}
        </button>
      </div>

      {loading && (
        <div className="centered">
          <div className="spinner" />
        </div>
      )}

      {error && <div className="form-error">{error}</div>}

      {!loading && !error && (
        <div className="table-wrapper">
          <table className="table">
            <thead>
              <tr>
                <th>{t('admin.users.thId')}</th>
                <th>{t('admin.users.thEmail')}</th>
                <th>{t('admin.users.thName')}</th>
                <th>{t('admin.users.thAdmin')}</th>
                <th>{t('admin.users.thCreated')}</th>
                <th>{t('admin.users.thPurchased')}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td>{u.id}</td>
                  <td>{u.email}</td>
                  <td>{u.name}</td>
                  <td>{u.is_admin ? t('admin.users.yes') : t('admin.users.no')}</td>
                  <td>{formatDate(u.created_at)}</td>
                  <td>
                    <button
                      type="button"
                      className="link-button"
                      onClick={() => openPurchases(u)}
                    >
                      {t('admin.users.viewPurchases')}
                    </button>
                  </td>
                  <td className="table-actions">
                    <button
                      className="link-button"
                      onClick={() => openEdit(u)}
                    >
                      {t('admin.users.edit')}
                    </button>
                    <button
                      className="link-button danger"
                      onClick={() => handleDelete(u)}
                      disabled={currentUser?.id === u.id}
                      title={
                        currentUser?.id === u.id
                          ? t('admin.users.cannotDeleteSelf')
                          : undefined
                      }
                    >
                      {t('admin.users.delete')}
                    </button>
                  </td>
                </tr>
              ))}
              {users.length === 0 && (
                <tr>
                  <td colSpan={7} className="empty-state">
                    {t('admin.users.empty')}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {showForm && (
        <div className="modal-backdrop" onClick={() => setShowForm(false)}>
          <div
            className="modal"
            onClick={(e) => {
              e.stopPropagation();
            }}
          >
            <h2 className="modal-title">
              {editing ? t('admin.users.modalEdit') : t('admin.users.modalNew')}
            </h2>
            <UserForm
              initial={editing}
              onSubmit={handleCreateOrUpdate}
              onCancel={() => {
                setShowForm(false);
                setEditing(null);
              }}
            />
          </div>
        </div>
      )}

      {purchasesUser && (
        <div className="modal-backdrop" onClick={closePurchases}>
          <div
            className="modal"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: 520 }}
          >
            <h2 className="modal-title">
              {t('admin.users.purchasesTitle').replace('{name}', purchasesUser.name)}
            </h2>
            {purchasesLoading ? (
              <div className="centered" style={{ padding: '1.5rem' }}>
                <div className="spinner" />
              </div>
            ) : purchasedProducts.length === 0 ? (
              <p className="empty-state" style={{ padding: '1rem 0' }}>
                {t('admin.users.noPurchases')}
              </p>
            ) : (
              <div className="table-wrapper" style={{ marginTop: '0.5rem' }}>
                <table className="table">
                  <thead>
                    <tr>
                      <th>{t('admin.users.purchasesThProduct')}</th>
                      <th>{t('admin.users.purchasesThQty')}</th>
                      <th>{t('admin.users.purchasesThLastOrdered')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {purchasedProducts.map((p) => (
                      <tr key={p.product_id}>
                        <td>{p.product_name}</td>
                        <td>{p.total_quantity}</td>
                        <td>
                          {p.last_ordered_at
                            ? formatDate(p.last_ordered_at)
                            : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <div style={{ marginTop: '1rem', textAlign: 'right' }}>
              <button className="secondary-button" onClick={closePurchases}>
                {t('admin.users.close')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
