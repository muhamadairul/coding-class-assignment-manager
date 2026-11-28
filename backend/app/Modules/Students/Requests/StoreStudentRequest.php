<?php

namespace App\Modules\Students\Requests;

use App\Models\Student;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreStudentRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'min:2', 'max:150'],
            'nis' => [
                'required',
                'string',
                'min:3',
                'max:50',
                'regex:/^[A-Za-z0-9\-_.]+$/',
                Rule::unique('students', 'nis')->whereNull('deleted_at'),
            ],
            'class' => ['required', 'string', Rule::in(Student::VALID_CLASSES)],
        ];
    }

    public function messages(): array
    {
        return [
            'nis.unique' => 'NIS ini sudah terdaftar pada data siswa aktif.',
            'nis.regex' => 'NIS hanya boleh berisi huruf, angka, tanda hubung, atau garis bawah.',
        ];
    }
}
