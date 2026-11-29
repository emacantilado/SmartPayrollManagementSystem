<?php

namespace App\Http\Controllers;

use App\Models\Attendance;
use App\Models\Employee;
use App\Support\AttendanceCalculator;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Schema;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class GuestAttendanceController extends Controller
{
    /** Max Euclidean distance para ituring na match (face-api default 0.6; 0.5 mas mahigpit). */
    private const MATCH_MAX_DISTANCE = 0.5;

    /** Kung malapit ang pangalawang empleyado sa best match, tanggihan bilang malabo. */
    private const AMBIGUITY_MARGIN = 0.05;

    /** Timezone ng lahat ng attendance dates at times. */
    private const TIMEZONE = 'Asia/Manila';

    public function show(): Response
    {
        return Inertia::render('GuestCamera');
    }

    public function punch(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'type'         => ['required', 'in:in,out'],
            'descriptor'   => ['required', 'array', 'size:128'],
            'descriptor.*' => ['required', 'numeric', 'between:-5,5'],
            'photo'        => ['nullable', 'image', 'max:4096'],
        ]);

        $probe = array_map('floatval', array_values($data['descriptor']));

        $employee = $this->matchEmployee($probe);

        if (! $employee) {
            throw ValidationException::withMessages([
                'punch' => 'Face not recognized. Try again, or ask HR to re-register your face.',
            ]);
        }

        $now  = now(self::TIMEZONE);
        $path = $request->hasFile('photo')
            ? $request->file('photo')->store('attendance-photos', 'public')
            : null;

        $attendance = Attendance::firstOrNew([
            'employee_id' => $employee->id,
            'work_date'   => $now->toDateString(),
        ]);

        /* ---------- CLOCK IN ---------- */
        if ($data['type'] === 'in') {
            if ($attendance->exists && $attendance->time_in !== null) {
                throw ValidationException::withMessages([
                    'punch' => "{$employee->name}, you already clocked in today.",
                ]);
            }

            $calc = AttendanceCalculator::compute($now->format('H:i:s'), null);

            $attendance->time_in           = $now->format('H:i:s');
            $attendance->status            = $calc['status'];   // present o late
            $attendance->late_minutes      = $calc['late_minutes'];
            $attendance->undertime_minutes = 0;
            $attendance->hours_worked      = 0;
            $attendance->overtime_hours    = 0;
            $this->savePhoto($attendance, 'time_in_photo', $path);
            $attendance->save();

            $note = $calc['late_minutes'] > 0 ? " (Late {$calc['late_minutes']} min)" : '';

            return back()->with('status', "Welcome, {$employee->name}! Clocked in at {$now->format('g:i A')}.{$note}");
        }

        /* ---------- CLOCK OUT ---------- */
        if (! $attendance->exists || $attendance->time_in === null) {
            throw ValidationException::withMessages([
                'punch' => "{$employee->name}, you haven't clocked in today.",
            ]);
        }

        if ($attendance->time_out !== null) {
            throw ValidationException::withMessages([
                'punch' => "{$employee->name}, you already clocked out today.",
            ]);
        }

        $calc = AttendanceCalculator::compute($attendance->time_in, $now->format('H:i:s'));

        $attendance->time_out          = $now->format('H:i:s');
        $attendance->status            = $calc['status'];
        $attendance->late_minutes      = $calc['late_minutes'];
        $attendance->undertime_minutes = $calc['undertime_minutes'];
        $attendance->hours_worked      = $calc['hours_worked'];
        $attendance->overtime_hours    = $calc['overtime_hours'];
        $this->savePhoto($attendance, 'time_out_photo', $path);
        $attendance->save();

        $notes = [];
        if ($calc['undertime_minutes'] > 0) {
            $notes[] = "Undertime {$calc['undertime_minutes']} min";
        }
        if ($calc['overtime_hours'] > 0) {
            $notes[] = "Overtime {$calc['overtime_hours']} hrs";
        }
        $note = $notes ? ' (' . implode(', ', $notes) . ')' : '';

        return back()->with('status', "Goodbye, {$employee->name}! Clocked out at {$now->format('g:i A')}.{$note}");
    }

    /** Hanapin ang empleyadong pinakamalapit ang naka-store na descriptors sa $probe. */
    private function matchEmployee(array $probe): ?Employee
    {
        $best       = null;   // [Employee, distance]
        $secondBest = INF;    // pinakamalapit sa *ibang* empleyado

        foreach (Employee::whereNotNull('face_descriptor')->get() as $e) {
            $min = INF;

            foreach ((array) $e->face_descriptor as $stored) {
                $stored = array_values((array) $stored);

                if (count($stored) !== 128) {
                    continue;
                }

                $min = min($min, $this->distance($probe, $stored));
            }

            if (! $best || $min < $best[1]) {
                if ($best) {
                    $secondBest = min($secondBest, $best[1]);
                }
                $best = [$e, $min];
            } else {
                $secondBest = min($secondBest, $min);
            }
        }

        if (! $best || $best[1] > self::MATCH_MAX_DISTANCE) {
            return null;
        }

        if (($secondBest - $best[1]) < self::AMBIGUITY_MARGIN) {
            return null;
        }

        return $best[0];
    }

    /** Euclidean distance ng dalawang 128-d descriptors. */
    private function distance(array $a, array $b): float
    {
        $sum = 0.0;
        foreach ($a as $i => $v) {
            $sum += ($v - $b[$i]) ** 2;
        }

        return sqrt($sum);
    }

    /** I-store lang ang photo path kung may column at may ipinadalang photo. */
    private function savePhoto(Attendance $attendance, string $column, ?string $path): void
    {
        if ($path && Schema::hasColumn($attendance->getTable(), $column)) {
            $attendance->{$column} = $path;
        }
    }
}