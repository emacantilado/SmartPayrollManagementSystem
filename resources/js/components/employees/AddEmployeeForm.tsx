import { router } from '@inertiajs/react';
import { Banknote, CalendarDays, LoaderCircle, Mail } from 'lucide-react';
import { useMemo, useState } from 'react';

export type AvailableUser = {
    id: number;
    name: string;
    email: string;
};

type AddEmployeeFormProps = {
    users: AvailableUser[];
    onSuccess?: () => void;
    onCancel?: () => void;
};

type FormData = {
    user_id: string;
    department: string;
    position: string;
    employment_type: string;
    status: string;
    hire_date: string;
    salary: string;
};

const initialForm: FormData = {
    user_id: '',
    department: '',
    position: '',
    employment_type: 'full_time',
    status: 'active',
    hire_date: '',
    salary: '',
};

const employmentTypes = [
    { value: 'full_time', label: 'Full time' },
    { value: 'part_time', label: 'Part time' },
    { value: 'contract', label: 'Contract' },
];

const statuses = [
    { value: 'active', label: 'Active', dot: 'bg-emerald-500' },
    { value: 'on_leave', label: 'On leave', dot: 'bg-amber-500' },
    { value: 'terminated', label: 'Terminated', dot: 'bg-red-500' },
];

const labelClass =
    'text-xs font-medium text-slate-600 dark:text-slate-300';

const fieldClass =
    'w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-[#2F6B4F] focus:bg-white focus:ring-4 focus:ring-[#2F6B4F]/15 disabled:cursor-not-allowed disabled:opacity-60 dark:border-white/10 dark:bg-white/5 dark:text-white dark:placeholder:text-slate-500 dark:hover:border-white/20 dark:focus:border-[#5FA37F] dark:focus:bg-white/10 dark:focus:ring-[#5FA37F]/20';

const fieldErrorClass =
    'border-red-400 focus:border-red-500 focus:ring-red-500/15 dark:border-red-400/60';

function getInitials(name: string) {
    return name
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase())
        .join('');
}

export default function AddEmployeeForm({
    users,
    onSuccess,
    onCancel,
}: AddEmployeeFormProps) {
    const [form, setForm] = useState<FormData>(initialForm);
    const [processing, setProcessing] = useState(false);
    const [errors, setErrors] = useState<Record<string, string>>({});

    const selectedUser = useMemo(
        () => users.find((user) => String(user.id) === form.user_id) ?? null,
        [users, form.user_id],
    );

    const setField = (name: keyof FormData, value: string) => {
        setForm((current) => ({ ...current, [name]: value }));
        setErrors((current) => ({ ...current, [name]: '' }));
    };

    const handleChange = (
        e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
    ) => {
        setField(e.target.name as keyof FormData, e.target.value);
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();

        if (!selectedUser) {
            setErrors({ user_id: 'Please select an employee.' });
            return;
        }

        setProcessing(true);
        setErrors({});

        router.post('/employees/store', form, {
            preserveScroll: true,

            onSuccess: () => {
                setForm(initialForm);
                onSuccess?.();
            },

            onError: (errors) => {
                setErrors(errors as Record<string, string>);
            },

            onFinish: () => {
                setProcessing(false);
            },
        });
    };

    const renderError = (field: string) =>
        errors[field] ? (
            <p className="text-xs text-red-500">{errors[field]}</p>
        ) : null;

    const inputClass = (field: string) =>
        `${fieldClass} ${errors[field] ? fieldErrorClass : ''}`;

    return (
        <form onSubmit={handleSubmit} className="grid gap-7">
            {/* Employee */}
            <section className="grid gap-4">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Employee
                </h3>

                <div className="grid gap-1.5">
                    <label htmlFor="user_id" className={labelClass}>
                        Select employee
                    </label>

                    <select
                        id="user_id"
                        name="user_id"
                        required
                        autoFocus
                        value={form.user_id}
                        onChange={handleChange}
                        disabled={processing || users.length === 0}
                        className={inputClass('user_id')}
                    >
                        <option value="">
                            {users.length === 0
                                ? 'No employees available'
                                : 'Select employee…'}
                        </option>

                        {users.map((user) => (
                            <option key={user.id} value={user.id}>
                                {user.name}
                            </option>
                        ))}
                    </select>

                    {renderError('user_id')}
                </div>

                {/* Selected user preview (name + email from users table) */}
                <div
                    className={`flex items-center gap-4 rounded-2xl border p-4 transition ${
                        selectedUser
                            ? 'border-[#2F6B4F]/30 bg-[#2F6B4F]/5 dark:border-[#5FA37F]/30 dark:bg-[#5FA37F]/10'
                            : 'border-dashed border-slate-300 bg-slate-50/60 dark:border-white/15 dark:bg-white/[0.03]'
                    }`}
                >
                    <div
                        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-base font-semibold ${
                            selectedUser
                                ? 'bg-[#2F6B4F] text-white'
                                : 'bg-slate-200 text-slate-400 dark:bg-white/10 dark:text-slate-500'
                        }`}
                    >
                        {selectedUser ? getInitials(selectedUser.name) : '?'}
                    </div>

                    <div className="min-w-0">
                        <p
                            className={`truncate text-sm font-semibold ${
                                selectedUser
                                    ? 'text-slate-900 dark:text-white'
                                    : 'text-slate-400 dark:text-slate-500'
                            }`}
                        >
                            {selectedUser?.name ?? 'No employee selected'}
                        </p>

                        <p className="mt-0.5 flex items-center gap-1.5 truncate text-sm text-slate-500 dark:text-slate-400">
                            <Mail className="h-3.5 w-3.5 shrink-0" />
                            {selectedUser?.email ?? 'Name and email appear here'}
                        </p>
                    </div>
                </div>
            </section>

            <div className="h-px bg-slate-200 dark:bg-white/10" />

            {/* Job details */}
            <section className="grid gap-4">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Job details
                </h3>

                <div className="grid gap-4 sm:grid-cols-2">
                    <div className="grid gap-1.5">
                        <label htmlFor="department" className={labelClass}>
                            Department
                        </label>
                        <input
                            id="department"
                            name="department"
                            type="text"
                            required
                            placeholder="e.g. Engineering"
                            value={form.department}
                            onChange={handleChange}
                            disabled={processing}
                            className={inputClass('department')}
                        />
                        {renderError('department')}
                    </div>

                    <div className="grid gap-1.5">
                        <label htmlFor="position" className={labelClass}>
                            Position
                        </label>
                        <input
                            id="position"
                            name="position"
                            type="text"
                            required
                            placeholder="e.g. Software Engineer"
                            value={form.position}
                            onChange={handleChange}
                            disabled={processing}
                            className={inputClass('position')}
                        />
                        {renderError('position')}
                    </div>
                </div>

                {/* Employment type: segmented control */}
                <div className="grid gap-1.5">
                    <span className={labelClass}>Employment type</span>

                    <div
                        role="radiogroup"
                        aria-label="Employment type"
                        className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-white/5"
                    >
                        {employmentTypes.map((type) => {
                            const active = form.employment_type === type.value;

                            return (
                                <button
                                    key={type.value}
                                    type="button"
                                    role="radio"
                                    aria-checked={active}
                                    disabled={processing}
                                    onClick={() =>
                                        setField('employment_type', type.value)
                                    }
                                    className={`rounded-lg px-3 py-2 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#2F6B4F]/20 disabled:opacity-60 ${
                                        active
                                            ? 'bg-white text-slate-900 shadow-sm dark:bg-[#2F6B4F] dark:text-white'
                                            : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                                    }`}
                                >
                                    {type.label}
                                </button>
                            );
                        })}
                    </div>

                    {renderError('employment_type')}
                </div>

                {/* Status: pill choices */}
                <div className="grid gap-1.5">
                    <span className={labelClass}>Status</span>

                    <div
                        role="radiogroup"
                        aria-label="Status"
                        className="flex flex-wrap gap-2"
                    >
                        {statuses.map((status) => {
                            const active = form.status === status.value;

                            return (
                                <button
                                    key={status.value}
                                    type="button"
                                    role="radio"
                                    aria-checked={active}
                                    disabled={processing}
                                    onClick={() =>
                                        setField('status', status.value)
                                    }
                                    className={`flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#2F6B4F]/20 disabled:opacity-60 ${
                                        active
                                            ? 'border-[#2F6B4F] bg-[#2F6B4F]/10 text-[#16241C] dark:border-[#5FA37F] dark:bg-[#5FA37F]/15 dark:text-white'
                                            : 'border-slate-200 text-slate-600 hover:border-slate-300 dark:border-white/10 dark:text-slate-300 dark:hover:border-white/25'
                                    }`}
                                >
                                    <span
                                        className={`h-2 w-2 rounded-full ${status.dot}`}
                                    />
                                    {status.label}
                                </button>
                            );
                        })}
                    </div>

                    {renderError('status')}
                </div>
            </section>

            <div className="h-px bg-slate-200 dark:bg-white/10" />

            {/* Hire date and pay */}
            <section className="grid gap-4">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Hire date and pay
                </h3>

                <div className="grid gap-4 sm:grid-cols-2">
                    <div className="grid gap-1.5">
                        <label htmlFor="hire_date" className={labelClass}>
                            Hire date
                        </label>

                        <div className="relative">
                            <CalendarDays className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                            <input
                                id="hire_date"
                                name="hire_date"
                                type="date"
                                required
                                value={form.hire_date}
                                onChange={handleChange}
                                disabled={processing}
                                className={`${inputClass('hire_date')} pl-10`}
                            />
                        </div>

                        {renderError('hire_date')}
                    </div>

                    <div className="grid gap-1.5">
                        <label htmlFor="salary" className={labelClass}>
                            Base salary
                        </label>

                        <div className="relative">
                            <Banknote className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                            <input
                                id="salary"
                                name="salary"
                                type="number"
                                min="0"
                                step="0.01"
                                required
                                placeholder="0.00"
                                value={form.salary}
                                onChange={handleChange}
                                disabled={processing}
                                className={`${inputClass('salary')} pl-10`}
                            />
                        </div>

                        {renderError('salary')}
                    </div>
                </div>
            </section>

            {/* Buttons */}
            <div className="flex flex-col-reverse gap-3 border-t border-slate-200 pt-5 sm:flex-row sm:justify-end dark:border-white/10">
                <button
                    type="button"
                    onClick={onCancel}
                    disabled={processing}
                    className="rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-slate-300/40 disabled:opacity-50 dark:border-white/10 dark:text-white dark:hover:bg-white/5"
                >
                    Cancel
                </button>

                <button
                    type="submit"
                    disabled={processing || !selectedUser}
                    className="flex items-center justify-center gap-2 rounded-xl bg-[#b98a2e] px-6 py-2.5 text-sm font-semibold text-[#16241c] shadow-sm transition hover:bg-[#a97d28] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#b98a2e]/30 disabled:cursor-not-allowed disabled:opacity-50"
                >
                    {processing && (
                        <LoaderCircle className="h-4 w-4 animate-spin" />
                    )}

                    {processing ? 'Creating…' : 'Create employee'}
                </button>
            </div>
        </form>
    );
}