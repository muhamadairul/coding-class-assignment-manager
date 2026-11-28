<?php

namespace App\Modules\Submissions\Requests;

use App\Models\Student;
use App\Modules\Files\Services\FileStorageService;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreSubmissionRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'min:2', 'max:150'],
            'nis' => ['required', 'string', 'min:3', 'max:50', 'regex:/^[A-Za-z0-9\-_.]+$/'],
            'class' => ['required', 'string', Rule::in(Student::VALID_CLASSES)],
            'confirm_existing' => ['nullable', 'boolean'],
            'assignment_id' => ['required', 'integer', 'exists:assignments,id'],
            'repository_url' => ['nullable', 'url', 'max:500'],
            'demo_url' => ['nullable', 'url', 'max:500'],
            'notes' => ['nullable', 'string', 'max:2000'],
            'files' => [
                'nullable',
                'array',
                'max:'.FileStorageService::MAX_FILES_PER_SUBMISSION,
                'required_without_all:repository_url,demo_url',
            ],
            'files.*' => [
                'required',
                'file',
                'max:'.FileStorageService::MAX_FILE_SIZE_KB,
            ],
        ];
    }

    public function messages(): array
    {
        return [
            'repository_url.url' => 'Link repository harus berupa URL yang valid (diawali https:// atau http://).',
            'demo_url.url' => 'Link demo harus berupa URL yang valid (diawali https:// atau http://).',
            'files.required_without_all' => 'Unggah minimal 1 file atau cantumkan minimal 1 link proyek (Repository / Demo).',
            'files.max' => 'Maksimal '.FileStorageService::MAX_FILES_PER_SUBMISSION.' file per pengumpulan.',
            'files.*.max' => 'Ukuran setiap file maksimal 10 MB.',
        ];
    }
}
