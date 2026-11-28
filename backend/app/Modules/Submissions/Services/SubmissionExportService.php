<?php

namespace App\Modules\Submissions\Services;

use App\Models\Submission;
use App\Shared\Support\ExcelExporter;
use Illuminate\Support\Collection;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use Symfony\Component\HttpFoundation\StreamedResponse;

class SubmissionExportService
{
    /**
     * @param Collection<int, Submission> $submissions
     */
    public function export(Collection $submissions): StreamedResponse
    {
        $spreadsheet = new Spreadsheet();
        $sheet = $spreadsheet->getActiveSheet();
        $sheet->setTitle('Rekap Pengumpulan');

        $headers = [
            'No',
            'Nama Siswa',
            'NIS',
            'Kelas',
            'Judul Tugas',
            'Kategori',
            'Waktu Pengumpulan (WIB)',
            'Ketepatan Waktu',
            'Status Pemeriksaan',
            'Nilai (0-100)',
            'Jumlah File',
            'Link Repository',
            'Link Demo',
            'Catatan Guru',
        ];

        $rows = [];
        foreach ($submissions as $idx => $sub) {
            $rows[] = [
                $idx + 1,
                $sub->student?->name ?? '-',
                (string) ($sub->student?->nis ?? '-'),
                $sub->student ? 'Kelas '.$sub->student->class : '-',
                $sub->assignment?->title ?? '-',
                $sub->assignment?->category?->name ?? '-',
                ExcelExporter::formatWib($sub->submitted_at),
                $sub->isLate() ? 'Terlambat' : 'Tepat Waktu',
                match ($sub->status) {
                    'reviewed' => 'Reviewed',
                    'revision_required' => 'Revision Required',
                    default => 'Submitted',
                },
                $sub->score !== null ? (int) $sub->score : '-',
                (int) ($sub->files_count ?? $sub->files?->count() ?? 0),
                $sub->repository_url ?? '-',
                $sub->demo_url ?? '-',
                $sub->admin_notes ?? '-',
            ];
        }

        ExcelExporter::populateSheet($sheet, $headers, $rows);

        $filename = 'rekap-pengumpulan-nilai-'.now()->timezone('Asia/Jakarta')->format('Ymd-His').'.xlsx';

        return ExcelExporter::download($spreadsheet, $filename);
    }
}
