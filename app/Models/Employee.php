<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Employee extends Model
{
    use HasFactory;

    protected $fillable = [
        'user_id',
        'employee_code',
        'first_name',
        'last_name',
        'email',
        'department',
        'position',
        'hire_date',
        'employment_type',
        'status',
        'face_descriptor',
        'face_enrolled_at',
    ];

    /**
     * Never leak biometric data in JSON / Inertia props by accident.
     * In the attendance controller use ->makeVisible('face_descriptor')
     * when you really need to send descriptors to the matcher.
     */
    protected $hidden = ['face_descriptor'];

    protected $casts = [
        'hire_date'        => 'date',
        'face_descriptor'  => 'array',     // array of 128-float arrays
        'face_enrolled_at' => 'datetime',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function attendance(): HasMany
    {
        return $this->hasMany(Attendance::class);
    }

    /** Full salary history, newest first. */
    public function salaryStructures(): HasMany
    {
        return $this->hasMany(SalaryStructure::class)->orderByDesc('effective_from');
    }

    /** The most recent salary structure (the one currently in effect). */
    public function currentSalaryStructure(): HasOne
    {
        return $this->hasOne(SalaryStructure::class)->latestOfMany('effective_from');
    }

    public function getFullNameAttribute(): string
    {
        return "{$this->first_name} {$this->last_name}";
    }

    public function hasFaceEnrolled(): bool
    {
        return ! empty($this->face_descriptor) && $this->face_enrolled_at !== null;
    }

    /** Replace any existing face data with the new descriptors. */
    public function enrollFace(array $descriptors): void
    {
        $this->forceFill([
            'face_descriptor'  => $descriptors,
            'face_enrolled_at' => now(),
        ])->save();
    }
}