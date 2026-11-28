'use client';

import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Plus, Search, Pencil, Trash2, Tag } from 'lucide-react';
import { toast } from 'sonner';
import { AdminShell } from '@/components/layout/admin-shell';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input, Textarea } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Modal } from '@/components/ui/modal';
import { adminApi, extractApiError } from '@/lib/api';
import { categoryFormSchema, type CategoryFormValues } from '@/lib/validators';
import type { AssignmentCategory } from '@/types';

export default function AdminCategoriesPage() {
  const [categories, setCategories] = React.useState<AssignmentCategory[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [search, setSearch] = React.useState('');

  const [formOpen, setFormOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<AssignmentCategory | null>(null);
  const [saving, setSaving] = React.useState(false);

  const [deleteTarget, setDeleteTarget] = React.useState<AssignmentCategory | null>(null);
  const [deleting, setDeleting] = React.useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CategoryFormValues>({
    resolver: zodResolver(categoryFormSchema),
    defaultValues: { name: '', description: '' },
  });

  const loadCategories = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.get<{ data: AssignmentCategory[] }>('/admin/categories', {
        params: { search: search.trim() || undefined },
      });
      setCategories(res.data.data);
    } catch (err) {
      toast.error(extractApiError(err, 'Gagal memuat daftar kategori.'));
    } finally {
      setLoading(false);
    }
  }, [search]);

  React.useEffect(() => {
    const t = setTimeout(() => loadCategories(), 200);
    return () => clearTimeout(t);
  }, [loadCategories]);

  const openCreateModal = () => {
    setEditing(null);
    reset({ name: '', description: '' });
    setFormOpen(true);
  };

  const openEditModal = (cat: AssignmentCategory) => {
    setEditing(cat);
    reset({ name: cat.name, description: cat.description || '' });
    setFormOpen(true);
  };

  const onSubmit = async (values: CategoryFormValues) => {
    setSaving(true);
    try {
      if (editing) {
        await adminApi.put(`/admin/categories/${editing.id}`, values);
        toast.success('Kategori tugas berhasil diperbarui.');
      } else {
        await adminApi.post('/admin/categories', values);
        toast.success('Kategori tugas berhasil ditambahkan.');
      }
      setFormOpen(false);
      await loadCategories();
    } catch (err) {
      toast.error(extractApiError(err, 'Gagal menyimpan kategori tugas.'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await adminApi.delete(`/admin/categories/${deleteTarget.id}`);
      toast.success('Kategori tugas berhasil dihapus.');
      setDeleteTarget(null);
      await loadCategories();
    } catch (err) {
      toast.error(extractApiError(err, 'Gagal menghapus kategori tugas.'));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <AdminShell>
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900">
              Kategori Tugas
            </h2>
            <p className="text-sm text-slate-500">
              Kelola kategori materi coding untuk mengelompokkan tugas siswa.
            </p>
          </div>
          <Button onClick={openCreateModal}>
            <Plus className="h-4 w-4" />
            Tambah Kategori
          </Button>
        </div>

        <Card>
          <CardContent className="p-4">
            <div className="relative max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama atau deskripsi kategori..."
                className="h-9 pl-9"
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold uppercase text-slate-500">
                    <th className="px-5 py-3">Nama Kategori</th>
                    <th className="px-4 py-3">Slug</th>
                    <th className="px-4 py-3">Deskripsi</th>
                    <th className="px-4 py-3 text-center">Jumlah Tugas</th>
                    <th className="px-5 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loading ? (
                    <tr>
                      <td colSpan={5} className="px-5 py-10 text-center text-xs text-slate-500">
                        Memuat daftar kategori...
                      </td>
                    </tr>
                  ) : categories.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-5 py-12 text-center text-xs text-slate-500">
                        <Tag className="mx-auto mb-2 h-8 w-8 text-slate-300" />
                        Belum ada kategori tugas.
                      </td>
                    </tr>
                  ) : (
                    categories.map((cat) => (
                      <tr key={cat.id} className="hover:bg-slate-50/70">
                        <td className="px-5 py-3.5 font-semibold text-slate-900">
                          {cat.name}
                        </td>
                        <td className="px-4 py-3.5 font-mono text-xs text-slate-500">
                          {cat.slug}
                        </td>
                        <td className="max-w-md px-4 py-3.5 text-xs text-slate-600">
                          {cat.description || '—'}
                        </td>
                        <td className="px-4 py-3.5 text-center">
                          <Badge variant="indigo" className="font-mono">
                            {cat.assignments_count ?? 0} tugas
                          </Badge>
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <Button
                              size="icon"
                              variant="ghost"
                              title="Edit"
                              onClick={() => openEditModal(cat)}
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              title="Hapus"
                              onClick={() => setDeleteTarget(cat)}
                              className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Create / Edit Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Edit Kategori Tugas' : 'Tambah Kategori Tugas'}
        description="Kategori akan tersedia sebagai pilihan saat membuat tugas dan filter di portal siswa."
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Nama Kategori <span className="text-rose-500">*</span>
            </label>
            <Input placeholder="Contoh: Python Dasar" {...register('name')} />
            {errors.name && (
              <p className="mt-1 text-xs text-rose-600">{errors.name.message}</p>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Deskripsi (Opsional)
            </label>
            <Textarea
              rows={3}
              placeholder="Ringkasan materi yang termasuk dalam kategori ini..."
              {...register('description')}
            />
            {errors.description && (
              <p className="mt-1 text-xs text-rose-600">{errors.description.message}</p>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setFormOpen(false)}>
              Batal
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Menyimpan...' : editing ? 'Simpan Perubahan' : 'Tambah Kategori'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Hapus Kategori Tugas?"
        description="Tugas yang sudah menggunakan kategori ini tidak akan ikut terhapus (hanya menjadi tanpa kategori)."
      >
        <p className="text-sm text-slate-700">
          Apakah Anda yakin ingin menghapus kategori{' '}
          <strong>{deleteTarget?.name}</strong>?
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setDeleteTarget(null)}>
            Batal
          </Button>
          <Button variant="destructive" disabled={deleting} onClick={handleDelete}>
            {deleting ? 'Menghapus...' : 'Ya, Hapus Kategori'}
          </Button>
        </div>
      </Modal>
    </AdminShell>
  );
}
