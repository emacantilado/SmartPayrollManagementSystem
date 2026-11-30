<?php

namespace App\Http\Controllers;

use App\Models\Employee;
use App\Models\User;
use App\Services\EmployeeService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;

class EmployeesController extends Controller
{
    public function __construct(
        protected EmployeeService $employeeService
    ) {}

    public function index(Request $request)
    {
        return Inertia::render('employee', [
            'stats' => $this->employeeService->getStats(),

            'employees' => $this->employeeService->getEmployees($request),

            'departments' => $this->employeeService->getDepartments(),

            'statuses' => $this->employeeService->getStatuses(),

            'employment_type' => $this->employeeService->getEmploymentTypes(),

            // Users with the "employee" role that don't have an employee record yet.
            'availableUsers' => User::role('employee')
                ->whereNotIn(
                    'users.id',
                    Employee::whereNotNull('user_id')->select('user_id'),
                    'and'
                )
                ->orderBy('users.name', 'asc')
                ->get(['users.id', 'users.name', 'users.email']),

            'selectedDepartment' => $request->input('department', ''),

            'selectedStatus' => $request->input('status', ''),

            'search' => $request->input('search', ''),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'user_id' => [
                'required',
                'integer',
                Rule::exists('users', 'id'),
                Rule::unique('employees', 'user_id'),
            ],
            'department' => ['required', 'string', 'max:255'],
            'position' => ['required', 'string', 'max:255'],
            'employment_type' => [
                'required',
                Rule::in(['full_time', 'part_time', 'contract']),
            ],
            'status' => [
                'required',
                Rule::in(['active', 'on_leave', 'terminated']),
            ],
            'hire_date' => ['required', 'date'],
            'salary' => ['required', 'numeric', 'min:0'],
        ], [
            'user_id.unique' => 'This user already has an employee record.',
        ]);

        // Only users that actually have the "employee" role can be added.
        $user = User::role('employee')->find($validated['user_id']);

        if (! $user) {
            throw ValidationException::withMessages([
                'user_id' => 'The selected user does not have the employee role.',
            ]);
        }

        DB::transaction(function () use ($validated, $user) {
            $nameParts = preg_split('/\s+/', trim($user->name), 2);

            $employee = Employee::create([
                'user_id' => $user->id,
                'employee_code' => 'EMP-' . str_pad($user->id, 4, '0', STR_PAD_LEFT),
                'first_name' => $nameParts[0] ?? '',
                'last_name' => $nameParts[1] ?? '',
                'email' => $user->email,
                'department' => $validated['department'],
                'position' => $validated['position'],
                'hire_date' => $validated['hire_date'],
                'employment_type' => $validated['employment_type'],
                'status' => $validated['status'],
            ]);

            $employee->salaryStructures()->create([
                'base_salary' => $validated['salary'],
                'effective_from' => $validated['hire_date'],
            ]);
        });

        return redirect()
            ->back()
            ->with('success', 'Employee added successfully.');
    }

    public function update(
        Request $request,
        Employee $employee
    ): RedirectResponse {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],

            'email' => [
                'required',
                'email',
                Rule::unique('employees', 'email')->ignore($employee->id),
            ],

            'department' => ['required', 'string', 'max:255'],

            'position' => ['required', 'string', 'max:255'],

            'employment_type' => [
                'required',
                Rule::in(['full_time', 'part_time', 'contract']),
            ],

            'status' => [
                'required',
                Rule::in(['active', 'on_leave', 'terminated']),
            ],

            'hire_date' => ['required', 'date'],

            'salary' => ['required', 'numeric', 'min:0'],
        ]);

        DB::transaction(function () use ($validated, $employee) {
            $nameParts = preg_split('/\s+/', trim($validated['name']), 2);

            $employee->update([
                'first_name' => $nameParts[0] ?? '',
                'last_name' => $nameParts[1] ?? '',
                'email' => $validated['email'],
                'department' => $validated['department'],
                'employment_type' => $validated['employment_type'],
                'position' => $validated['position'],
                'status' => $validated['status'],
                'hire_date' => $validated['hire_date'],
            ]);

            if ($employee->user) {
                $employee->user->update([
                    'name' => $validated['name'],
                    'email' => $validated['email'],
                ]);
            }

            $salaryStructure = $employee
                ->salaryStructures()
                ->latest()
                ->first();

            if ($salaryStructure) {
                $salaryStructure->update([
                    'base_salary' => $validated['salary'],
                ]);
            } else {
                $employee->salaryStructures()->create([
                    'base_salary' => $validated['salary'],
                    'effective_from' => $validated['hire_date'],
                ]);
            }
        });

        return redirect()
            ->back()
            ->with('success', 'Employee updated successfully.');
    }

    public function destroy(Employee $employee)
    {
        DB::table($employee->getTable())
            ->where($employee->getKeyName(), $employee->getKey())
            ->delete();

        return redirect()
            ->back()
            ->with('success', 'Employee Deleted successfully');
    }
}