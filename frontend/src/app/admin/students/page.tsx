'use client';

import * as React from 'react';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Search,
  Eye,
  Plus,
  Upload,
  Download,
  Trash2,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { AdminShell } from '@/components/layout/admin-shell';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input, Select } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Modal } from '@/components/ui/modal';
import { adminApi, downloadAdminFile, extractApiError } from '@/lib/api';
import {
  studentIdentifySchema,
  type StudentIdentifyValues,
} from '@/lib/validators';
import type {
  PaginatedResponse,
  PaginationMeta,
  Student,
  StudentImportResult,
} from '@/types';

export default function AdminStudentsPage() {
  const [students, setStudents] = React.useState<Student[]>([]);
  const [meta, setMeta] = React.useState<PaginationMeta | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [search, setSearch] = React.useState('');
  const [filterClass, setFilterClass] = React.useState('all');
  const [page, setPage] = React.useState(1);

  // Add Student Modal
  const [createOpen, setCreateOpen] = React.useState(false);
  const [creating, setCreating] = React.useState(false);

  // Import Excel/CSV Modal
  const [importOpen, setImportOpen] = React.useState(false);
  const [importFile, setImportFile] = React.useState<File | null>(null);
  const [importing, setImporting] = React.useState(false);
  const [downloadingTemplate, setDownloadingTemplate] = React.useState(false);
  const [importResult, setImportResult] = React.useState<StudentImportResult | null>(
    null
  );

  // Delete Modal
  const [deleteTarget, setDeleteTarget] = React.useState<Student | null>(null);
  const [deleting, setDeleting] = React.useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<StudentIdentifyValues>({
    resolver: zodResolver(studentIdentifySchema),
    defaultValues: { name: '', nis: '', class: '10' },
  });

  const loadStudents = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.get<PaginatedResponse<Student>>('/admin/students', {
        params: {
          search: search.trim() || undefined,
          class: filterClass !== 'all' ? filterClass : undefined,
          page,
          per_page: 15,
        },
      });
      setStudents(res.data.data);
      setMeta(res.data.meta);
    } catch (err) {
      toast.error(extractApiError(err, 'Gagal memuat data siswa.'));
    } finally {
      setLoading(false);
    }
  }, [search, filterClass, page]);

  React.useEffect(() => {
    const t = setTimeout(() => loadStudents(), 200);
    return () => clearTimeout(t);
  }, [loadStudents]);

  const handleCreateStudent = async (values: StudentIdentifyValues) => {
    setCreating(true);
    try {
      await adminApi.post('/admin/students', values);
      toast.success('Siswa baru berhasil ditambahkan.');
      setCreateOpen(false);
      reset({ name: '', nis: '', class: '10' });
      await loadStudents();
    } catch (err) {
      toast.error(extractApiError(err, 'Gagal menambahkan siswa.'));
    } finally {
      setCreating(false);
    }
  };

  const handleDownloadTemplate = async () => {
    setDownloadingTemplate(true);
    try {
      await downloadAdminFile(
        '/admin/students/import-template',
        'template-import-siswa.xlsx'
      );
      toast.success('Template Excel berhasil diunduh.');
    } catch (err) {
      toast.error(extractApiError(err, 'Gagal mengunduh template.'));
    } finally {
      setDownloadingTemplate(false);
    }
  };

  const handleImportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!importFile) {
      toast.error('Pilih file Excel (.xlsx) atau CSV terlebih dahulu.');
      return;
    }

    setImporting(true);
    try {
      const fd = new FormData();
      fd.append('file', importFile);

      const res = await adminApi.post<{
        message: string;
        data: StudentImportResult;
      }>('/admin/students/import', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      setImportResult(res.data.data);
      toast.success(res.data.message);
      setImportFile(null);
      await loadStudents();
    } catch (err) {
      toast.error(extractApiError(err, 'Gagal mengimpor file siswa.'));
    } finally {
      setImporting(false);
    }
  };

  const handleDeleteStudent = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await adminApi.delete(`/admin/students/${deleteTarget.id}`);
      toast.success('Data siswa berhasil dihapus dengan aman.');
      setDeleteTarget(null);
      await loadStudents();
    } catch (err) {
      toast.error(extractApiError(err, 'Gagal menghapus siswa.'));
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
              Master Data Siswa
            </h2>
            <p className="text-sm text-slate-500">
              Kelola data siswa secara manual, otomatis saat pengumpulan pertama, atau import massal dari Excel/CSV.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              onClick={() => {
                setImportResult(null);
                setImportFile(null);
                setImportOpen(true);
              }}
            >
              <Upload className="h-4 w-4 text-emerald-600" />
              Import Excel / CSV
            </Button>
            <Button
              onClick={() => {
                reset({ name: '', nis: '', class: '10' });
                setCreateOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              Tambah Siswa
            </Button>
          </div>
        </div>

        <Card>
          <CardContent className="flex flex-col gap-3 p-4 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Cari nama siswa atau NIS..."
                className="h-9 pl-9"
              />
            </div>
            <Select
              value={filterClass}
              onChange={(e) => {
                setFilterClass(e.target.value);
                setPage(1);
              }}
              className="h-9 sm:w-44"
            >
              <option value="all">Semua Kelas</option>
              <option value="10">Kelas 10</option>
              <option value="11">Kelas 11</option>
            </Select>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold uppercase text-slate-500">
                    <th className="px-5 py-3">Nama Siswa</th>
                    <th className="px-4 py-3">NIS</th>
                    <th className="px-4 py-3">Kelas</th>
                    <th className="px-4 py-3 text-center">Total Tugas</th>
                    <th className="px-4 py-3 text-center">Sudah</th>
                    <th className="px-4 py-3 text-center">Belum</th>
                    <th className="px-5 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loading ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="px-5 py-10 text-center text-xs text-slate-500"
                      >
                        Memuat data siswa...
                      </td>
                    </tr>
                  ) : students.length === 0 ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="px-5 py-10 text-center text-xs text-slate-500"
                      >
                        Belum ada data siswa yang ditemukan.
                      </td>
                    </tr>
                  ) : (
                    students.map((student) => (
                      <tr key={student.id} className="hover:bg-slate-50/70">
                        <td className="px-5 py-3.5 font-medium text-slate-900">
                          {student.name}
                        </td>
                        <td className="px-4 py-3.5 font-mono text-xs text-slate-600">
                          {student.nis}
                        </td>
                        <td className="px-4 py-3.5">
                          <Badge variant="slate">Kelas {student.class}</Badge>
                        </td>
                        <td className="px-4 py-3.5 text-center font-mono text-xs text-slate-700">
                          {student.total_assignments ?? 0}
                        </td>
                        <td className="px-4 py-3.5 text-center font-mono text-xs font-semibold text-emerald-700">
                          {student.submitted_assignments ?? 0}
                        </td>
                        <td className="px-4 py-3.5 text-center font-mono text-xs font-semibold text-amber-700">
                          {student.not_submitted_assignments ?? 0}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <Link href={`/admin/students/${student.id}`}>
                              <Button size="sm" variant="outline">
                                <Eye className="h-3.5 w-3.5" />
                                Detail
                              </Button>
                            </Link>
                            <Button
                              size="icon"
                              variant="ghost"
                              title="Hapus siswa"
                              onClick={() => setDeleteTarget(student)}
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

            {meta && meta.last_page > 1 && (
              <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3 text-xs text-slate-600">
                <span>
                  Halaman {meta.current_page} dari {meta.last_page} (Total{' '}
                  {meta.total} siswa)
                </span>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => p - 1)}
                  >
                    Sebelumnya
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={page >= meta.last_page}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Berikutnya
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Modal Tambah Siswa */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Tambah Siswa Baru"
        description="Tambahkan master data siswa secara manual sebelum mereka mengumpulkan tugas."
      >
        <form onSubmit={handleSubmit(handleCreateStudent)} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Nama Lengkap <span className="text-rose-500">*</span>
            </label>
            <Input placeholder="Contoh: Alya Putri Ramadhani" {...register('name')} />
            {errors.name && (
              <p className="mt-1 text-xs text-rose-600">{errors.name.message}</p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">
                NIS <span className="text-rose-500">*</span>
              </label>
              <Input
                placeholder="Contoh: 1026015"
                className="font-mono"
                {...register('nis')}
              />
              {errors.nis && (
                <p className="mt-1 text-xs text-rose-600">{errors.nis.message}</p>
              )}
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">
                Kelas <span className="text-rose-500">*</span>
              </label>
              <Select {...register('class')}>
                <option value="10">Kelas 10</option>
                <option value="11">Kelas 11</option>
              </Select>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setCreateOpen(false)}
            >
              Batal
            </Button>
            <Button type="submit" disabled={creating}>
              {creating ? 'Menyimpan...' : 'Simpan Siswa'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal Import Excel / CSV */}
      <Modal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title="Import Data Siswa (Excel / CSV)"
        description="Unggah file .xlsx, .xls, atau .csv dengan kolom nama, nis, dan kelas. NIS yang sudah terdaftar aktif akan dilewati otomatis."
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between rounded-xl border border-indigo-100 bg-indigo-50/70 p-3.5 text-xs">
            <div className="text-indigo-950">
              <p className="font-semibold">Belum punya format file?</p>
              <p className="text-indigo-700">
                Unduh template Excel resmi lengkap dengan contoh dan petunjuk pengisian.
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={downloadingTemplate}
              onClick={handleDownloadTemplate}
              className="shrink-0 bg-white"
            >
              <Download className="h-3.5 w-3.5" />
              {downloadingTemplate ? 'Mengunduh...' : 'Template .xlsx'}
            </Button>
          </div>

          <form onSubmit={handleImportSubmit} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">
                Pilih File Excel / CSV
              </label>
              <Input
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={(e) => setImportFile(e.target.files?.[0] || null)}
              />
              <p className="mt-1 text-xs text-slate-500">
                Mendukung format .xlsx, .xls, dan .csv (maksimal 5 MB).
              </p>
            </div>

            {importResult && (
              <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
                <div className="flex flex-wrap items-center gap-3 font-medium">
                  <span className="inline-flex items-center gap-1 text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Ditambahkan: {importResult.imported_count}
                  </span>
                  <span className="text-slate-600">
                    Dilewati (duplikat): {importResult.skipped_count}
                  </span>
                  {importResult.failed_count > 0 && (
                    <span className="inline-flex items-center gap-1 text-rose-600">
                      <AlertCircle className="h-3.5 w-3.5" />
                      Gagal: {importResult.failed_count}
                    </span>
                  )}
                </div>

                {importResult.errors.length > 0 && (
                  <ul className="max-h-36 space-y-1 overflow-auto border-t border-slate-200 pt-2 text-[11px] text-rose-700">
                    {importResult.errors.map((errItem, idx) => (
                      <li key={idx}>
                        Baris {errItem.row} (NIS: {errItem.nis}): {errItem.reason}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                onClick={() => setImportOpen(false)}
              >
                Tutup
              </Button>
              <Button type="submit" disabled={importing || !importFile}>
                <Upload className="h-4 w-4" />
                {importing ? 'Memproses...' : 'Mulai Import'}
              </Button>
            </div>
          </form>
        </div>
      </Modal>

      {/* Modal Hapus Siswa */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Hapus Data Siswa?"
        description="Siswa akan dinonaktifkan secara aman (soft delete) tanpa merusak riwayat pengumpulan yang sudah ada."
      >
        <p className="text-sm text-slate-700">
          Yakin ingin menghapus data siswa{' '}
          <strong>
            {deleteTarget?.name} (NIS {deleteTarget?.nis})
          </strong>
          ?
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setDeleteTarget(null)}>
            Batal
          </Button>
          <Button
            variant="destructive"
            disabled={deleting}
            onClick={handleDeleteStudent}
          >
            {deleting ? 'Menghapus...' : 'Ya, Hapus Siswa'}
          </Button>
        </div>
      </Modal>
    </AdminShell>
  );
}
