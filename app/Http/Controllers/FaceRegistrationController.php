<?php

namespace App\Http\Controllers;

use App\Models\Employee;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class FaceRegistrationController extends Controller
{
    /** face-api.js uses 0.6 as the "same person" threshold. */
    private const SAME_PERSON_MAX_DISTANCE = 0.6;

    /** GET /face-registration */
    public function show(Request $request): Response
    {
        $employee = $this->employeeFor($request);

        return Inertia::render('employee/faceRegistration', [
            'registered'   => $employee->hasFaceEnrolled(),
            'registeredAt' => $employee->face_enrolled_at?->toIso8601String(),
        ]);
    }

    /** POST /face-registration */
    public function store(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'descriptors'     => ['required', 'array', 'min:3', 'max:10'],
            'descriptors.*'   => ['required', 'array', 'size:128'],
            'descriptors.*.*' => ['required', 'numeric', 'between:-5,5'],
        ], [
            'descriptors.required' => 'No face data was received. Please retake the photos.',
            'descriptors.min'      => 'At least 3 face samples are required.',
            'descriptors.*.size'   => 'One of the face samples is invalid. Please retake the photos.',
        ]);

        // Cast everything to float so JSON storage is clean.
        $descriptors = array_map(
            fn (array $d) => array_map('floatval', array_values($d)),
            array_values($data['descriptors'])
        );

        // Sanity check: all samples must be the same person.
        $reference = $descriptors[0];
        foreach ($descriptors as $i => $descriptor) {
            if ($this->distance($reference, $descriptor) > self::SAME_PERSON_MAX_DISTANCE) {
                throw ValidationException::withMessages([
                    'descriptors' => 'The samples do not look like the same person (check sample '
                        . ($i + 1) . '). Make sure only you are in the frame and try again.',
                ]);
            }
        }

        $this->employeeFor($request)->enrollFace($descriptors);

        return back()->with('success', 'Face registered.');
    }

    private function employeeFor(Request $request): Employee
    {
        $employee = Employee::query()
            ->where('user_id', $request->user()->id)
            ->first();

        if (! $employee) {
            abort(403, 'Your account is not linked to an employee record.');
        }

        return $employee;
    }

    /** Euclidean distance between two 128-d descriptors. */
    private function distance(array $a, array $b): float
    {
        $sum = 0.0;
        foreach ($a as $i => $v) {
            $sum += ($v - $b[$i]) ** 2;
        }

        return sqrt($sum);
    }
}