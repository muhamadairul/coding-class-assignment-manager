<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('submissions', function (Blueprint $table) {
            $table->smallInteger('score')->nullable()->after('status');
            $table->string('repository_url', 500)->nullable()->after('score');
            $table->string('demo_url', 500)->nullable()->after('repository_url');
        });

        Schema::table('submission_histories', function (Blueprint $table) {
            $table->string('repository_url', 500)->nullable()->after('assignment_id');
            $table->string('demo_url', 500)->nullable()->after('repository_url');
        });
    }

    public function down(): void
    {
        Schema::table('submission_histories', function (Blueprint $table) {
            $table->dropColumn(['repository_url', 'demo_url']);
        });

        Schema::table('submissions', function (Blueprint $table) {
            $table->dropColumn(['score', 'repository_url', 'demo_url']);
        });
    }
};
