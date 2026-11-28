<?php

namespace App\Modules\Auth\Controllers;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Modules\Auth\Requests\LoginRequest;
use App\Modules\Auth\Requests\UpdatePasswordRequest;
use App\Modules\Auth\Requests\UpdateProfileRequest;
use App\Modules\Auth\Resources\AdminUserResource;
use App\Shared\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

class AdminAuthController extends Controller
{
    public function login(LoginRequest $request): JsonResponse
    {
        $email = mb_strtolower(trim((string) $request->validated('email')));
        $user = User::whereRaw('LOWER(email) = ?', [$email])->first();

        if (! $user || ! Hash::check($request->validated('password'), $user->password)) {
            return ApiResponse::error('Email atau password salah.', 401);
        }

        $token = $user->createToken('admin-session', ['admin:*'], now()->addDays(7))->plainTextToken;

        return ApiResponse::success([
            'token' => $token,
            'user' => (new AdminUserResource($user))->resolve(),
        ], 'Login berhasil.');
    }

    public function logout(Request $request): JsonResponse
    {
        $request->user()?->currentAccessToken()?->delete();

        return ApiResponse::success(null, 'Logout berhasil.');
    }

    public function me(Request $request): JsonResponse
    {
        return ApiResponse::resource(new AdminUserResource($request->user()), 'Profil admin berhasil diambil.');
    }

    public function updateProfile(UpdateProfileRequest $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        $email = mb_strtolower(trim((string) $request->validated('email')));

        $emailUsedByOther = User::whereRaw('LOWER(email) = ?', [$email])
            ->where('id', '!=', $user->id)
            ->exists();

        if ($emailUsedByOther) {
            throw ValidationException::withMessages([
                'email' => ['Email ini sudah digunakan oleh akun lain.'],
            ]);
        }

        $user->update([
            'name' => trim((string) $request->validated('name')),
            'email' => $email,
        ]);

        return ApiResponse::resource(
            new AdminUserResource($user->fresh()),
            'Profil admin berhasil diperbarui.'
        );
    }

    public function updatePassword(UpdatePasswordRequest $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        if (! Hash::check($request->validated('current_password'), $user->password)) {
            throw ValidationException::withMessages([
                'current_password' => ['Password saat ini tidak sesuai.'],
            ]);
        }

        $user->update([
            'password' => Hash::make($request->validated('password')),
        ]);

        $revokedSessions = 0;
        if ($request->boolean('revoke_other_sessions')) {
            $currentTokenId = $user->currentAccessToken()?->id;
            $revokedSessions = $user->tokens()
                ->when($currentTokenId, fn ($q) => $q->where('id', '!=', $currentTokenId))
                ->delete();
        }

        return ApiResponse::success([
            'revoked_other_sessions' => $revokedSessions,
        ], 'Password berhasil diperbarui.');
    }
}
