import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { BriefcaseBusiness, Edit3, Plus, Power, RefreshCw, Search } from 'lucide-react';
import api from '../../api';
import {
  AdminConfirmDialog,
  AdminEmptyState,
  AdminErrorState,
  AdminLoadingState,
  AdminModal,
  AdminPageHeader,
  AdminStatusBadge,
  formatDate,
} from '../../components/admin/AdminUI';

const emptyForm = { name: '', description: '', icon: 'Wrench', isActive: true };

export default function AdminCategoriesPage() {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const [toggleTarget, setToggleTarget] = useState(null);
  const [toggling, setToggling] = useState(false);

  const fetchCategories = useCallback(async () => {
    try {
      const { data } = await api.get('/categories/admin/all');
      setCategories(data.data || []);
      setError('');
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to load categories.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCategories();
  }, [fetchCategories]);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setModalOpen(true);
  };

  const openEdit = (category) => {
    setEditing(category);
    setForm({
      name: category.name || '',
      description: category.description || '',
      icon: category.icon || 'Wrench',
      isActive: Boolean(category.isActive),
    });
    setModalOpen(true);
  };

  const handleSave = async (event) => {
    event.preventDefault();
    const payload = {
      name: form.name.trim(),
      description: form.description.trim(),
      icon: form.icon.trim() || 'Wrench',
      isActive: Boolean(form.isActive),
    };
    if (!payload.name) return toast.error('Category name is required');
    setSaving(true);
    try {
      if (editing) {
        const { data } = await api.patch(`/categories/${editing._id}`, payload);
        setCategories((items) => items.map((c) => (c._id === editing._id ? data.data : c)).sort((a, b) => a.name.localeCompare(b.name)));
        toast.success('Category updated');
      } else {
        const { data } = await api.post('/categories', payload);
        setCategories((items) => [...items, data.data].sort((a, b) => a.name.localeCompare(b.name)));
        toast.success('Category created');
      }
      setModalOpen(false);
    } catch (requestError) {
      toast.error(requestError.response?.data?.message || 'Unable to save category');
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async () => {
    if (!toggleTarget) return;
    setToggling(true);
    try {
      if (toggleTarget.isActive) {
        const { data } = await api.delete(`/categories/${toggleTarget._id}`);
        setCategories((items) => items.map((c) => (c._id === toggleTarget._id ? data.data : c)));
        toast.success('Category deactivated');
      } else {
        const { data } = await api.patch(`/categories/${toggleTarget._id}`, { isActive: true });
        setCategories((items) => items.map((c) => (c._id === toggleTarget._id ? data.data : c)));
        toast.success('Category reactivated');
      }
      setToggleTarget(null);
    } catch (requestError) {
      toast.error(requestError.response?.data?.message || 'Unable to update category');
    } finally {
      setToggling(false);
    }
  };

  const filtered = categories.filter((item) => {
    const matchesSearch = !search.trim() || `${item.name} ${item.description || ''}`.toLowerCase().includes(search.toLowerCase());
    const matchesStatus = !statusFilter
      || (statusFilter === 'active' && item.isActive)
      || (statusFilter === 'inactive' && !item.isActive);
    return matchesSearch && matchesStatus;
  });

  return (
    <div>
      <AdminPageHeader
        kicker="Catalogue Structure"
        title="Categories"
        subtitle="Create, update, activate, or deactivate NEEDHUB service categories."
        actions={(
          <>
            <button type="button" className="adm-btn adm-btn-soft" onClick={() => { setLoading(true); fetchCategories(); }}>
              <RefreshCw size={15} /> Refresh
            </button>
            <button type="button" className="adm-btn adm-btn-primary" onClick={openCreate}>
              <Plus size={15} /> Add Category
            </button>
          </>
        )}
      />

      <section className="adm-card">
        <div className="adm-toolbar">
          <div className="adm-search-box">
            <Search size={16} aria-hidden="true" />
            <input
              type="search"
              placeholder="Filter categories by name or description…"
              aria-label="Filter categories"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
          <select className="adm-select" aria-label="Filter by status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="">All statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
          <span style={{ fontSize: 12.5, color: '#6b7893', fontWeight: 600 }}>
            {filtered.length} of {categories.length} categories
          </span>
        </div>

        {loading ? (
          <AdminLoadingState message="Loading categories…" />
        ) : error ? (
          <AdminErrorState message={error} onRetry={() => { setLoading(true); fetchCategories(); }} />
        ) : !filtered.length ? (
          <AdminEmptyState
            icon={BriefcaseBusiness}
            title="No categories found"
            message="Create a category to organize services across the marketplace."
            action={<button type="button" className="adm-btn adm-btn-primary" onClick={openCreate}><Plus size={14} /> Add Category</button>}
          />
        ) : (
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Description</th>
                  <th>Icon</th>
                  <th>Updated</th>
                  <th>Status</th>
                  <th className="is-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((item) => (
                  <tr key={item._id}>
                    <td><strong>{item.name}</strong></td>
                    <td style={{ maxWidth: 360, color: '#5c6a87' }}>{item.description || 'No description'}</td>
                    <td style={{ fontFamily: 'monospace', fontSize: 12, color: '#64718d' }}>{item.icon || 'Wrench'}</td>
                    <td>{formatDate(item.updatedAt || item.createdAt)}</td>
                    <td><AdminStatusBadge status={item.isActive ? 'active' : 'inactive'} /></td>
                    <td className="is-right">
                      <div className="adm-cell-actions">
                        <button type="button" className="adm-btn adm-btn-soft" onClick={() => openEdit(item)}>
                          <Edit3 size={14} /> Edit
                        </button>
                        <button
                          type="button"
                          className={`adm-btn ${item.isActive ? 'adm-btn-danger' : 'adm-btn-success'}`}
                          onClick={() => setToggleTarget(item)}
                        >
                          <Power size={14} /> {item.isActive ? 'Deactivate' : 'Activate'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <AdminModal
        open={modalOpen}
        title={editing ? `Edit Category: ${editing.name}` : 'Add Service Category'}
        onClose={() => setModalOpen(false)}
        footer={(
          <>
            <button type="button" className="adm-btn adm-btn-soft" onClick={() => setModalOpen(false)} disabled={saving}>Cancel</button>
            <button type="submit" form="adm-category-form" className="adm-btn adm-btn-primary" disabled={saving}>
              {saving ? 'Saving…' : editing ? 'Save Changes' : 'Create Category'}
            </button>
          </>
        )}
      >
        <form id="adm-category-form" className="adm-form-grid" onSubmit={handleSave}>
          <label className="adm-field is-full">
            <span>Category Name</span>
            <input
              className="adm-input"
              required
              maxLength={80}
              value={form.name}
              onChange={(event) => setForm((f) => ({ ...f, name: event.target.value }))}
              placeholder="e.g., Electrical Services"
            />
          </label>
          <label className="adm-field is-full">
            <span>Description</span>
            <textarea
              className="adm-textarea"
              value={form.description}
              onChange={(event) => setForm((f) => ({ ...f, description: event.target.value }))}
              placeholder="Brief summary of services included in this category"
            />
          </label>
          <label className="adm-field">
            <span>Icon Name (Lucide)</span>
            <input
              className="adm-input"
              value={form.icon}
              onChange={(event) => setForm((f) => ({ ...f, icon: event.target.value }))}
              placeholder="Wrench"
            />
          </label>
          <label className="adm-field">
            <span>Status</span>
            <select
              className="adm-select"
              value={form.isActive ? 'active' : 'inactive'}
              onChange={(event) => setForm((f) => ({ ...f, isActive: event.target.value === 'active' }))}
            >
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </label>
        </form>
      </AdminModal>

      <AdminConfirmDialog
        open={Boolean(toggleTarget)}
        title={toggleTarget?.isActive ? 'Deactivate category?' : 'Reactivate category?'}
        message={toggleTarget?.isActive
          ? `Deactivating "${toggleTarget.name}" prevents providers from selecting it for new services until reactivated.`
          : `Reactivating "${toggleTarget?.name}" makes it available for service creation and discovery again.`}
        confirmLabel={toggleTarget?.isActive ? 'Deactivate' : 'Reactivate'}
        variant={toggleTarget?.isActive ? 'danger' : 'primary'}
        loading={toggling}
        onConfirm={handleToggle}
        onCancel={() => setToggleTarget(null)}
      />
    </div>
  );
}
