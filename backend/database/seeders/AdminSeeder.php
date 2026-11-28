<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class AdminSeeder extends Seeder
{
    public function run(): void
    {
        $email = mb_strtolower(trim((string) env('ADMIN_DEFAULT_EMAIL', 'admin@codingclass.local')));
        $name = trim((string) env('ADMIN_DEFAULT_NAME', 'Guru Coding'));
        $password = (string) env('ADMIN_DEFAULT_PASSWORD', 'AdminCoding123!');

        // Gunakan firstOrCreate agar perubahan password manual di database
        // tidak tertimpa saat container Render restart / cold start.
        User::firstOrCreate(
            ['email' => $email],
            [
                'name' => $name,
                'password' => Hash::make($password),
            ]
        );
    }
}
