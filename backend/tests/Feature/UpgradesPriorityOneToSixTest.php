<?php

namespace Tests\Feature;

use App\Models\Assignment;
use App\Models\Student;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx;
use Tests\TestCase;

class UpgradesPriorityOneToSixTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;
    private string $adminToken;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('local');

        $this->admin = User::create([
            'name' => 'Guru Coding',
            'email' => 'admin@test.local',
            'password' => Hash::make('OldSecret123!'),
        ]);
        $this->adminToken = $this->admin->createToken('device-1')->plainTextToken;
    }

    public function test_admin_can_update_profile_and_change_password_revoking_other_sessions(): void
    {
        $otherDeviceToken = $this->admin->createToken('device-2');
        $headers = ['Authorization' => "Bearer {$this->adminToken}"];

        $this->withHeaders($headers)
            ->putJson('/api/v1/admin/profile', [
                'name' => 'Guru Pembina Coding',
                'email' => 'pembina@test.local',
            ])
            ->assertOk()
            ->assertJsonPath('data.name', 'Guru Pembina Coding')
            ->assertJsonPath('data.email', 'pembina@test.local');

        $this->withHeaders($headers)
            ->putJson('/api/v1/admin/password', [
                'current_password' => 'OldSecret123!',
                'password' => 'NewStrongPass99!',
                'password_confirmation' => 'NewStrongPass99!',
                'revoke_other_sessions' => true,
            ])
            ->assertOk()
            ->assertJsonPath('data.revoked_other_sessions', 1);

        $this->assertDatabaseMissing('personal_access_tokens', [
            'id' => $otherDeviceToken->accessToken->id,
        ]);
        $this->assertTrue(Hash::check('NewStrongPass99!', $this->admin->fresh()->password));
    }

    public function test_student_can_submit_links_without_files_and_admin_can_grade_score(): void
    {
        $assignment = Assignment::create([
            'title' => 'Proyek GitHub Portfolio',
            'slug' => 'proyek-github-portfolio',
            'description' => 'Kumpulkan link repository GitHub dan Vercel',
            'class_target' => '11',
            'status' => Assignment::STATUS_PUBLISHED,
        ]);

        // Submit with repository_url & demo_url only (no file upload)
        $res = $this->postJson('/api/v1/public/submissions', [
            'name' => 'Rizky Pratama',
            'nis' => '1126801',
            'class' => '11',
            'assignment_id' => $assignment->id,
            'repository_url' => 'https://github.com/rizky/portfolio',
            'demo_url' => 'https://rizky-portfolio.vercel.app',
            'notes' => 'Sudah deploy ke Vercel',
        ]);

        $res->assertCreated()
            ->assertJsonPath('data.submission.repository_url', 'https://github.com/rizky/portfolio')
            ->assertJsonPath('data.submission.demo_url', 'https://rizky-portfolio.vercel.app');

        $submissionId = $res->json('data.submission.id');

        // Admin grades with score 95
        $this->withHeader('Authorization', "Bearer {$this->adminToken}")
            ->putJson("/api/v1/admin/submissions/{$submissionId}/review", [
                'score' => 95,
                'admin_notes' => 'Desain rapi dan kode bersih!',
            ])
            ->assertOk()
            ->assertJsonPath('data.status', 'reviewed')
            ->assertJsonPath('data.score', 95);
    }

    public function test_excel_exports_and_student_excel_import_work_end_to_end(): void
    {
        $headers = ['Authorization' => "Bearer {$this->adminToken}"];

        $assignment = Assignment::create([
            'title' => 'Tugas Export Excel',
            'slug' => 'tugas-export-excel',
            'description' => 'Deskripsi tugas',
            'class_target' => '10',
            'status' => Assignment::STATUS_PUBLISHED,
        ]);

        Student::create(['name' => 'Existing Siswa', 'nis' => '1026001', 'class' => '10']);

        // 1. Download import template (.xlsx)
        $this->withHeaders($headers)
            ->get('/api/v1/admin/students/import-template')
            ->assertOk()
            ->assertHeader('content-type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');

        // 2. Build a real .xlsx file in temp dir and import it
        $spreadsheet = new Spreadsheet();
        $sheet = $spreadsheet->getActiveSheet();
        $sheet->fromArray([
            ['nama', 'nis', 'kelas'],
            ['Siswa Baru Satu', '1026555', '10'],
            ['Siswa Baru Dua', '1126556', 'Kelas 11'],
            ['Duplikat Lama', '1026001', '10'],
            ['Kelas Salah', '1026999', '12'],
        ]);
        $tmpPath = sys_get_temp_dir().DIRECTORY_SEPARATOR.'import_test_'.uniqid().'.xlsx';
        (new Xlsx($spreadsheet))->save($tmpPath);
        $uploadedXlsx = new UploadedFile(
            $tmpPath,
            'siswa.xlsx',
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            null,
            true
        );

        $importRes = $this->withHeaders($headers)
            ->post('/api/v1/admin/students/import', ['file' => $uploadedXlsx], ['Accept' => 'application/json']);

        @unlink($tmpPath);

        $importRes->assertOk()
            ->assertJsonPath('data.imported_count', 2)
            ->assertJsonPath('data.skipped_count', 1)
            ->assertJsonPath('data.failed_count', 1);

        $this->assertDatabaseHas('students', ['nis' => '1026555', 'class' => '10']);
        $this->assertDatabaseHas('students', ['nis' => '1126556', 'class' => '11']);

        // 3. Export assignments, assignment submissions, and global submissions (.xlsx)
        $this->withHeaders($headers)
            ->get('/api/v1/admin/assignments/export')
            ->assertOk()
            ->assertHeader('content-type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');

        $this->withHeaders($headers)
            ->get("/api/v1/admin/assignments/{$assignment->id}/export-submissions")
            ->assertOk()
            ->assertHeader('content-type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');

        $this->withHeaders($headers)
            ->get('/api/v1/admin/submissions/export')
            ->assertOk()
            ->assertHeader('content-type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    }

    public function test_admin_can_quick_toggle_status_and_duplicate_assignment(): void
    {
        $headers = ['Authorization' => "Bearer {$this->adminToken}"];

        $assignment = Assignment::create([
            'title' => 'Latihan Flexbox',
            'slug' => 'latihan-flexbox',
            'description' => 'Buat navbar dengan Flexbox',
            'class_target' => '10',
            'status' => Assignment::STATUS_DRAFT,
        ]);

        // Quick toggle to published
        $this->withHeaders($headers)
            ->patchJson("/api/v1/admin/assignments/{$assignment->id}/status", [
                'status' => 'published',
            ])
            ->assertOk()
            ->assertJsonPath('data.status', 'published');

        // Duplicate assignment -> creates new draft copy
        $this->withHeaders($headers)
            ->postJson("/api/v1/admin/assignments/{$assignment->id}/duplicate")
            ->assertCreated()
            ->assertJsonPath('data.title', 'Latihan Flexbox (Salinan)')
            ->assertJsonPath('data.status', 'draft');
    }
}
