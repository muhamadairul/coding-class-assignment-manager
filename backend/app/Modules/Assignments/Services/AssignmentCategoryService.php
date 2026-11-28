<?php

namespace App\Modules\Assignments\Services;

use App\Models\AssignmentCategory;
use Illuminate\Support\Str;

class AssignmentCategoryService
{
    public function create(array $data): AssignmentCategory
    {
        $name = trim($data['name']);

        return AssignmentCategory::create([
            'name' => $name,
            'slug' => $this->generateUniqueSlug($name),
            'description' => isset($data['description']) ? trim((string) $data['description']) ?: null : null,
        ]);
    }

    public function update(AssignmentCategory $category, array $data): AssignmentCategory
    {
        $name = trim($data['name']);
        $payload = [
            'name' => $name,
            'description' => isset($data['description']) ? trim((string) $data['description']) ?: null : null,
        ];

        if ($name !== $category->name) {
            $payload['slug'] = $this->generateUniqueSlug($name, $category->id);
        }

        $category->update($payload);

        return $category->fresh()->loadCount('assignments');
    }

    public function delete(AssignmentCategory $category): void
    {
        // assignments.category_id uses nullOnDelete, so existing assignments remain safe
        $category->delete();
    }

    private function generateUniqueSlug(string $name, ?int $ignoreId = null): string
    {
        $base = Str::slug($name) ?: 'kategori';
        $slug = $base;
        $counter = 1;

        while (
            AssignmentCategory::where('slug', $slug)
                ->when($ignoreId, fn ($q) => $q->where('id', '!=', $ignoreId))
                ->exists()
        ) {
            $slug = "{$base}-{$counter}";
            $counter++;
        }

        return $slug;
    }
}
