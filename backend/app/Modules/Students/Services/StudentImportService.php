<?php

namespace App\Modules\Students\Services;

use App\Models\Student;
use App\Shared\Support\ExcelExporter;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use PhpOffice\PhpSpreadsheet\IOFactory;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use Symfony\Component\HttpFoundation\StreamedResponse;

class StudentImportService
{
    public function downloadTemplate(): StreamedResponse
    {
        $spreadsheet = new Spreadsheet();

        // Sheet 1: Data Siswa
        $dataSheet = $spreadsheet->getActiveSheet();
        $dataSheet->setTitle('Data Siswa');

        ExcelExporter::populateSheet(
            $dataSheet,
            ['nama', 'nis', 'kelas'],
            [
                ['Alya Putri Ramadhani', '1026001', '10'],
                ['Dimas Arya Nugroho', '1125001', '11'],
            ]
        );

        // Sheet 2: Petunjuk
        $guideSheet = $spreadsheet->createSheet();
        $guideSheet->setTitle('Petunjuk');
        ExcelExporter::populateSheet(
            $guideSheet,
            ['Kolom', 'Wajib', 'Keterangan & Aturan Format'],
            [
                ['nama', 'Ya', 'Nama lengkap siswa (minimal 2 karakter, maksimal 150 karakter).'],
                ['nis', 'Ya', 'Nomor Induk Siswa unik (huruf/angka/tanda hubung). Jika NIS sudah terdaftar aktif, baris akan dilewati otomatis.'],
                ['kelas', 'Ya', 'Isi dengan angka 10 atau 11 (juga menerima X / XI / Kelas 10 / Kelas 11).'],
            ]
        );

        $spreadsheet->setActiveSheetIndex(0);

        return ExcelExporter::download($spreadsheet, 'template-import-siswa.xlsx');
    }

    /**
     * @return array{
     *   imported_count: int,
     *   skipped_count: int,
     *   failed_count: int,
     *   errors: array<int, array{row: int, nis: string, reason: string}>
     * }
     */
    public function import(UploadedFile $file): array
    {
        $spreadsheet = IOFactory::load($file->getRealPath());
        $sheet = $spreadsheet->getSheet(0);
        $rawRows = $sheet->toArray(null, true, true, false);
        $spreadsheet->disconnectWorksheets();

        if (count($rawRows) < 2) {
            return [
                'imported_count' => 0,
                'skipped_count' => 0,
                'failed_count' => 0,
                'errors' => [
                    ['row' => 1, 'nis' => '-', 'reason' => 'File kosong atau tidak memiliki baris data di bawah header.'],
                ],
            ];
        }

        $headerRow = array_map(
            fn ($v) => mb_strtolower(trim((string) $v)),
            $rawRows[0]
        );

        $nameCol = $this->findColumnIndex($headerRow, ['nama', 'name', 'nama lengkap', 'nama_lengkap', 'nama siswa']);
        $nisCol = $this->findColumnIndex($headerRow, ['nis', 'nomor induk', 'no induk', 'nisn']);
        $classCol = $this->findColumnIndex($headerRow, ['kelas', 'class', 'tingkat']);

        if ($nameCol === null || $nisCol === null || $classCol === null) {
            return [
                'imported_count' => 0,
                'skipped_count' => 0,
                'failed_count' => 1,
                'errors' => [[
                    'row' => 1,
                    'nis' => '-',
                    'reason' => 'Header kolom wajib memuat: nama, nis, dan kelas.',
                ]],
            ];
        }

        $imported = 0;
        $skipped = 0;
        $failed = 0;
        $errors = [];
        $seenNisInFile = [];

        DB::transaction(function () use (
            $rawRows,
            $nameCol,
            $nisCol,
            $classCol,
            &$imported,
            &$skipped,
            &$failed,
            &$errors,
            &$seenNisInFile
        ) {
            foreach (array_slice($rawRows, 1) as $idx => $row) {
                $rowNumber = $idx + 2;
                $name = trim((string) ($row[$nameCol] ?? ''));
                $nis = trim((string) ($row[$nisCol] ?? ''));
                $rawClass = trim((string) ($row[$classCol] ?? ''));

                // Skip completely blank rows
                if ($name === '' && $nis === '' && $rawClass === '') {
                    continue;
                }

                if (mb_strlen($name) < 2 || mb_strlen($name) > 150) {
                    $failed++;
                    $errors[] = [
                        'row' => $rowNumber,
                        'nis' => $nis ?: '-',
                        'reason' => 'Nama harus antara 2 sampai 150 karakter.',
                    ];
                    continue;
                }

                if (mb_strlen($nis) < 3 || mb_strlen($nis) > 50 || ! preg_match('/^[A-Za-z0-9\-_.]+$/', $nis)) {
                    $failed++;
                    $errors[] = [
                        'row' => $rowNumber,
                        'nis' => $nis ?: '-',
                        'reason' => 'Format NIS tidak valid (3-50 karakter huruf/angka/tanda hubung).',
                    ];
                    continue;
                }

                $normalizedClass = $this->normalizeClass($rawClass);
                if (! in_array($normalizedClass, Student::VALID_CLASSES, true)) {
                    $failed++;
                    $errors[] = [
                        'row' => $rowNumber,
                        'nis' => $nis,
                        'reason' => "Kelas '{$rawClass}' tidak valid (gunakan 10 atau 11).",
                    ];
                    continue;
                }

                $nisKey = mb_strtolower($nis);
                if (isset($seenNisInFile[$nisKey])) {
                    $skipped++;
                    continue;
                }
                $seenNisInFile[$nisKey] = true;

                $existing = Student::withTrashed()->where('nis', $nis)->first();
                if ($existing) {
                    if ($existing->trashed()) {
                        $existing->restore();
                        $existing->update([
                            'name' => $name,
                            'class' => $normalizedClass,
                        ]);
                        $imported++;
                    } else {
                        $skipped++;
                    }
                    continue;
                }

                Student::create([
                    'name' => $name,
                    'nis' => $nis,
                    'class' => $normalizedClass,
                ]);
                $imported++;
            }
        });

        return [
            'imported_count' => $imported,
            'skipped_count' => $skipped,
            'failed_count' => $failed,
            'errors' => $errors,
        ];
    }

    /**
     * @param array<int, string> $headers
     * @param array<int, string> $candidates
     */
    private function findColumnIndex(array $headers, array $candidates): ?int
    {
        foreach ($headers as $index => $header) {
            if (in_array($header, $candidates, true)) {
                return $index;
            }
        }

        return null;
    }

    private function normalizeClass(string $raw): string
    {
        $clean = strtoupper(trim($raw));
        $clean = trim(str_replace('KELAS', '', $clean));

        if ($clean === '10' || $clean === 'X' || str_starts_with($clean, '10 ') || str_starts_with($clean, 'X ')) {
            return '10';
        }
        if ($clean === '11' || $clean === 'XI' || str_starts_with($clean, '11 ') || str_starts_with($clean, 'XI ')) {
            return '11';
        }

        return $raw;
    }
}
