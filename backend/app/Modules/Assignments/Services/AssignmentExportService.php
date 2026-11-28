<?php

namespace App\Modules\Assignments\Services;

use App\Models\Assignment;
use App\Shared\Support\ExcelExporter;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use Symfony\Component\HttpFoundation\StreamedResponse;

class AssignmentExportService
{
    /**
     * @param Collection<int, Assignment> $assignments
     */
    public function exportAssignments(Collection $assignments): StreamedResponse
    {
        $spreadsheet = new Spreadsheet();
        $sheet = $spreadsheet->getActiveSheet();
        $sheet->setTitle('Daftar Tugas');

        $headers = [
            'No',
            'Judul Tugas',
            'Kategori',
            'Target Kelas',
            'Tanggal Mulai (WIB)',
            'Deadline (WIB)',
            'Status',
            'Sudah Mengumpulkan',
            'Belum Mengumpulkan',
        ];

        $rows = [];
        foreach ($assignments as $idx => $assignment) {
            $targetLabel = (! $assignment->class_target || $assignment->class_target === 'all')
                ? 'Semua Kelas'
                : 'Kelas '.$assignment->class_target;

            $rows[] = [
                $idx + 1,
                $assignment->title,
                $assignment->category?->name ?? '-',
                $targetLabel,
                ExcelExporter::formatWib($assignment->start_date),
                ExcelExporter::formatWib($assignment->deadline),
                ucfirst($assignment->status),
                (int) ($assignment->submissions_count ?? 0),
                (int) ($assignment->not_submitted_count ?? 0),
            ];
        }

        ExcelExporter::populateSheet($sheet, $headers, $rows);

        $filename = 'daftar-tugas-'.now()->timezone('Asia/Jakarta')->format('Ymd-His').'.xlsx';

        return ExcelExporter::download($spreadsheet, $filename);
    }

    public function exportAssignmentSubmissions(Assignment $assignment, array $statusData): StreamedResponse
    {
        $spreadsheet = new Spreadsheet();

        // Sheet 1: Sudah Mengumpulkan
        $submittedSheet = $spreadsheet->getActiveSheet();
        $submittedSheet->setTitle('Sudah Mengumpulkan');

        $submittedHeaders = [
            'No',
            'Nama Siswa',
            'NIS',
            'Kelas',
            'Waktu Pengumpulan (WIB)',
            'Ketepatan Waktu',
            'Status Pemeriksaan',
            'Nilai (0-100)',
            'Link Repository',
            'Link Demo',
            'Catatan Guru',
        ];

        $submittedRows = [];
        foreach ($statusData['submitted_students'] as $idx => $item) {
            $student = $item['student'];
            $submission = $item['submission'];
            $isLate = (bool) $item['is_late'];

            $submittedRows[] = [
                $idx + 1,
                $student->name,
                (string) $student->nis,
                'Kelas '.$student->class,
                ExcelExporter::formatWib($submission->submitted_at),
                $isLate ? 'Terlambat' : 'Tepat Waktu',
                match ($submission->status) {
                    'reviewed' => 'Reviewed',
                    'revision_required' => 'Revision Required',
                    default => 'Submitted',
                },
                $submission->score !== null ? (int) $submission->score : '-',
                $submission->repository_url ?? '-',
                $submission->demo_url ?? '-',
                $submission->admin_notes ?? '-',
            ];
        }

        ExcelExporter::populateSheet($submittedSheet, $submittedHeaders, $submittedRows);

        // Sheet 2: Belum Mengumpulkan
        $missingSheet = $spreadsheet->createSheet();
        $missingSheet->setTitle('Belum Mengumpulkan');

        $missingHeaders = ['No', 'Nama Siswa', 'NIS', 'Kelas'];
        $missingRows = [];
        foreach ($statusData['not_submitted_students'] as $idx => $student) {
            $missingRows[] = [
                $idx + 1,
                $student->name,
                (string) $student->nis,
                'Kelas '.$student->class,
            ];
        }

        ExcelExporter::populateSheet($missingSheet, $missingHeaders, $missingRows);
        $spreadsheet->setActiveSheetIndex(0);

        $slug = Str::slug(Str::limit($assignment->title, 40, '')) ?: 'tugas';
        $filename = "rekap-tugas-{$slug}-".now()->timezone('Asia/Jakarta')->format('Ymd').'.xlsx';

        return ExcelExporter::download($spreadsheet, $filename);
    }
}
