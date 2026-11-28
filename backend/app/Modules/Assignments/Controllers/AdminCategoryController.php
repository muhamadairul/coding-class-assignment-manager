<?php

namespace App\Modules\Assignments\Controllers;

use App\Http\Controllers\Controller;
use App\Models\AssignmentCategory;
use App\Modules\Assignments\Requests\StoreCategoryRequest;
use App\Modules\Assignments\Requests\UpdateCategoryRequest;
use App\Modules\Assignments\Resources\AssignmentCategoryResource;
use App\Modules\Assignments\Services\AssignmentCategoryService;
use App\Shared\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AdminCategoryController extends Controller
{
    public function __construct(
        private readonly AssignmentCategoryService $categoryService
    ) {}

    public function index(Request $request): JsonResponse
    {
        $query = AssignmentCategory::query()
            ->withCount('assignments')
            ->orderBy('name');

        if ($search = trim((string) $request->query('search', ''))) {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'ilike', "%{$search}%")
                    ->orWhere('description', 'ilike', "%{$search}%");
            });
        }

        $categories = $query->get();

        return ApiResponse::success(
            AssignmentCategoryResource::collection($categories)->resolve(),
            'Daftar kategori tugas berhasil diambil.'
        );
    }

    public function store(StoreCategoryRequest $request): JsonResponse
    {
        $category = $this->categoryService->create($request->validated());
        $category->loadCount('assignments');

        return ApiResponse::resource(
            new AssignmentCategoryResource($category),
            'Kategori tugas berhasil ditambahkan.',
            201
        );
    }

    public function update(UpdateCategoryRequest $request, int $id): JsonResponse
    {
        $category = AssignmentCategory::findOrFail($id);
        $updated = $this->categoryService->update($category, $request->validated());

        return ApiResponse::resource(
            new AssignmentCategoryResource($updated),
            'Kategori tugas berhasil diperbarui.'
        );
    }

    public function destroy(int $id): JsonResponse
    {
        $category = AssignmentCategory::findOrFail($id);
        $this->categoryService->delete($category);

        return ApiResponse::success(
            null,
            'Kategori tugas berhasil dihapus.'
        );
    }
}
