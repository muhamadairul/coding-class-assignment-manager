'use client';

import * as React from 'react';
import { Eye, EyeOff, KeyRound, Save, UserCog } from 'lucide-react';
import { toast } from 'sonner';
import { AdminShell } from '@/components/layout/admin-shell';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { adminApi, extractApiError } from '@/lib/api';
import { getAdminUserHint, setAdminUserHint } from '@/lib/storage';
import type { AdminUser } from '@/types';

export default function AdminSettingsPage() {
  const [name, setName] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [savingProfile, setSavingProfile] = React.useState(false);

  const [currentPassword, setCurrentPassword] = React.useState('');
  const [newPassword, setNewPassword] = React.useState('');
  const [confirmPassword, setConfirmPassword] = React.useState('');
  const [revokeOtherSessions, setRevokeOtherSessions] = React.useState(true);
  const [savingPassword, setSavingPassword] = React.useState(false);

  const [showCurrent, setShowCurrent] = React.useState(false);
  const [showNew, setShowNew] = React.useState(false);
  const [showConfirm, setShowConfirm] = React.useState(false);

  React.useEffect(() => {
    const cached = getAdminUserHint();
    if (cached) {
      setName(cached.name);
      setEmail(cached.email);
    }

    adminApi
      .get<{ data: AdminUser }>('/admin/me')
      .then((res) => {
        setName(res.data.data.name);
        setEmail(res.data.data.email);
        setAdminUserHint(res.data.data);
      })
      .catch(() => null);
  }, []);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      toast.error('Nama minimal 2 karakter.');
      return;
    }
    setSavingProfile(true);
    try {
      const res = await adminApi.put<{ data: AdminUser }>('/admin/profile', {
        name: name.trim(),
        email: email.trim(),
      });
      setAdminUserHint(res.data.data);
      toast.success('Profil akun admin berhasil diperbarui.');
    } catch (err) {
      toast.error(extractApiError(err, 'Gagal memperbarui profil.'));
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSavePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      toast.error('Password baru minimal 8 karakter.');
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error('Konfirmasi password baru tidak cocok.');
      return;
    }

    setSavingPassword(true);
    try {
      const res = await adminApi.put<{
        data: { revoked_other_sessions: number };
      }>('/admin/password', {
        current_password: currentPassword,
        password: newPassword,
        password_confirmation: confirmPassword,
        revoke_other_sessions: revokeOtherSessions,
      });

      const revoked = res.data.data?.revoked_other_sessions || 0;
      toast.success(
        revoked > 0
          ? `Password berhasil diubah & ${revoked} sesi perangkat lain telah dikeluarkan.`
          : 'Password berhasil diperbarui.'
      );
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      toast.error(extractApiError(err, 'Gagal mengubah password.'));
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <AdminShell>
      <div className="mx-auto max-w-3xl space-y-6">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">
            Pengaturan Akun
          </h2>
          <p className="text-sm text-slate-500">
            Kelola informasi profil admin dan keamanan password tanpa perlu akses langsung ke database.
          </p>
        </div>

        {/* Profil Admin */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UserCog className="h-4 w-4 text-indigo-600" />
              Profil Guru / Admin
            </CardTitle>
            <CardDescription>
              Perbarui nama tampilan dan alamat email untuk login.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700">
                    Nama Lengkap
                  </label>
                  <Input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700">
                    Email Login
                  </label>
                  <Input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
              </div>
              <div className="flex justify-end">
                <Button type="submit" disabled={savingProfile}>
                  <Save className="h-4 w-4" />
                  {savingProfile ? 'Menyimpan...' : 'Simpan Profil'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        {/* Ubah Password */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-indigo-600" />
              Ubah Password
            </CardTitle>
            <CardDescription>
              Gunakan kombinasi minimal 8 karakter. Anda juga dapat mengeluarkan sesi aktif di perangkat lain.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSavePassword} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">
                  Password Saat Ini
                </label>
                <div className="relative">
                  <Input
                    type={showCurrent ? 'text' : 'password'}
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Masukkan password saat ini"
                    className="pr-10"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrent((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                    aria-label="Toggle password saat ini"
                  >
                    {showCurrent ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700">
                    Password Baru
                  </label>
                  <div className="relative">
                    <Input
                      type={showNew ? 'text' : 'password'}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Minimal 8 karakter"
                      className="pr-10"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowNew((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                      aria-label="Toggle password baru"
                    >
                      {showNew ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700">
                    Konfirmasi Password Baru
                  </label>
                  <div className="relative">
                    <Input
                      type={showConfirm ? 'text' : 'password'}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Ulangi password baru"
                      className="pr-10"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirm((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                      aria-label="Toggle konfirmasi password"
                    >
                      {showConfirm ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>
              </div>

              <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={revokeOtherSessions}
                  onChange={(e) => setRevokeOtherSessions(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                <span>Keluar dari semua sesi aktif di perangkat lain setelah ganti password</span>
              </label>

              <div className="flex justify-end">
                <Button type="submit" disabled={savingPassword}>
                  <KeyRound className="h-4 w-4" />
                  {savingPassword ? 'Memproses...' : 'Perbarui Password'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </AdminShell>
  );
}
