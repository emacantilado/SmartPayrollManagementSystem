import { router } from '@inertiajs/react';
import { LoaderCircle } from 'lucide-react';
import { useMemo, useState } from 'react';

type Employee = {
    id: number;
    employee_code: string;
    first_name: string;
    last_name: string;
};

type PayrollRun = {
    id: number;
    period_start: string;
    period_end: string;
    pay_date?: string;
    status: string;
};

type GeneratePayslipFormProps = {
    employees: Employee[];
    payrollRuns: PayrollRun[];
    onSuccess?: () => void;
    onCancel?: () => void;
};

type FormData = {
    employee_id: string;
    payroll_run_id: string;
    base_pay: string;
    overtime_pay: string;
    allowances_total: string;
    gross_pay: string;
    tax_amount: string;
    other_deductions: string;
    net_pay: string;
};

const initialForm: FormData = {
    employee_id: '',
    payroll_run_id: '',
    base_pay: '',
    overtime_pay: '0',
    allowances_total: '0',
    gross_pay: '0.00',
    tax_amount: '0',
    other_deductions: '0',
    net_pay: '0.00',
};

const labelClass = 'text-xs font-medium text-slate-600 dark:text-slate-300';

const fieldClass =
    'w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-[#2F6B4F] focus:bg-white focus:ring-4 focus:ring-[#2F6B4F]/15 disabled:cursor-not-allowed disabled:opacity-60 dark:border-white/10 dark:bg-white/5 dark:text-white dark:placeholder:text-slate-500 dark:hover:border-white/20 dark:focus:border-[#5FA37F] dark:focus:bg-white/10 dark:focus:ring-[#5FA37F]/20';

const fieldErrorClass =
    'border-red-400 focus:border-red-500 focus:ring-red-500/15 dark:border-red-400/60';

const formatCurrency = (amount: string | number) =>
    `₱ ${(Number(amount) || 0).toLocaleString('en-PH', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    })}`;

function getInitials(name: string) {
    return name
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase())
        .join('');
}

// Recomputes gross and net pay from the editable amounts.
function calculatePays(data: FormData): FormData {
    const grossPay =
        (parseFloat(data.base_pay) || 0) +
        (parseFloat(data.overtime_pay) || 0) +
        (parseFloat(data.allowances_total) || 0);

    const netPay =
        grossPay -
        (parseFloat(data.tax_amount) || 0) -
        (parseFloat(data.other_deductions) || 0);

    return {
        ...data,
        gross_pay: grossPay.toFixed(2),
        net_pay: Math.max(netPay, 0).toFixed(2),
    };
}

type MoneyFieldProps = {
    id: keyof FormData;
    label: string;
    value: string;
    required?: boolean;
    disabled?: boolean;
    error?: string;
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
};

function MoneyField({
    id,
    label,
    value,
    required,
    disabled,
    error,
    onChange,
}: MoneyFieldProps) {
    return (
        <div className="grid gap-1.5">
            <label htmlFor={id} className={labelClass}>
                {label}
            </label>

            <div className="relative">
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-slate-400">
                    ₱
                </span>
                <input
                    id={id}
                    name={id}
                    type="number"
                    min="0"
                    step="0.01"
                    required={required}
                    value={value}
                    onChange={onChange}
                    disabled={disabled}
                    placeholder="0.00"
                    className={`${fieldClass} pl-8 ${error ? fieldErrorClass : ''}`}
                />
            </div>

            {error && <p className="text-xs text-red-500">{error}</p>}
        </div>
    );
}

export default function GeneratePayslipForm({
    employees,
    payrollRuns,
    onSuccess,
    onCancel,
}: GeneratePayslipFormProps) {
    const [form, setForm] = useState<FormData>(initialForm);
    const [processing, setProcessing] = useState(false);
    const [errors, setErrors] = useState<Record<string, string>>({});

    const selectedEmployee = useMemo(
        () =>
            employees.find(
                (employee) => String(employee.id) === form.employee_id,
            ) ?? null,
        [employees, form.employee_id],
    );

    const handleChange = (
        e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
    ) => {
        const { name, value } = e.target;

        setForm((current) => calculatePays({ ...current, [name]: value }));
        setErrors((current) => ({ ...current, [name]: '' }));
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();

        setProcessing(true);
        setErrors({});

        router.post('/payroll/payslips/generate-payslips', form, {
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

    const selectClass = (field: string) =>
        `${fieldClass} ${errors[field] ? fieldErrorClass : ''}`;

    const moneyProps = (id: keyof FormData, label: string) => ({
        id,
        label,
        value: form[id],
        disabled: processing,
        error: errors[id],
        onChange: handleChange,
    });

    const employeeName = selectedEmployee
        ? `${selectedEmployee.first_name} ${selectedEmployee.last_name}`.trim()
        : '';

    return (
        <form onSubmit={handleSubmit} className="grid gap-7">
            {/* Employee and period */}
            <section className="grid gap-4">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Employee and pay period
                </h3>

                <div className="grid gap-4 sm:grid-cols-2">
                    <div className="grid gap-1.5">
                        <label htmlFor="employee_id" className={labelClass}>
                            Employee
                        </label>
                        <select
                            id="employee_id"
                            name="employee_id"
                            required
                            value={form.employee_id}
                            onChange={handleChange}
                            disabled={processing}
                            className={selectClass('employee_id')}
                        >
                            <option value="">Select employee</option>

                            {employees.map((employee) => (
                                <option key={employee.id} value={employee.id}>
                                    {employee.employee_code} -{' '}
                                    {employee.first_name} {employee.last_name}
                                </option>
                            ))}
                        </select>
                        {errors.employee_id && (
                            <p className="text-xs text-red-500">
                                {errors.employee_id}
                            </p>
                        )}
                    </div>

                    <div className="grid gap-1.5">
                        <label htmlFor="payroll_run_id" className={labelClass}>
                            Pay period
                        </label>
                        <select
                            id="payroll_run_id"
                            name="payroll_run_id"
                            required
                            value={form.payroll_run_id}
                            onChange={handleChange}
                            disabled={processing}
                            className={selectClass('payroll_run_id')}
                        >
                            <option value="">Select pay period</option>

                            {payrollRuns.map((payrollRun) => (
                                <option
                                    key={payrollRun.id}
                                    value={payrollRun.id}
                                >
                                    {payrollRun.period_start} -{' '}
                                    {payrollRun.period_end}
                                </option>
                            ))}
                        </select>
                        {errors.payroll_run_id && (
                            <p className="text-xs text-red-500">
                                {errors.payroll_run_id}
                            </p>
                        )}
                    </div>
                </div>

                {/* Selected employee preview */}
                <div
                    className={`flex items-center gap-4 rounded-2xl border p-4 transition ${
                        selectedEmployee
                            ? 'border-[#2F6B4F]/30 bg-[#2F6B4F]/5 dark:border-[#5FA37F]/30 dark:bg-[#5FA37F]/10'
                            : 'border-dashed border-slate-300 bg-slate-50/60 dark:border-white/15 dark:bg-white/[0.03]'
                    }`}
                >
                    <div
                        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-base font-semibold ${
                            selectedEmployee
                                ? 'bg-[#2F6B4F] text-white'
                                : 'bg-slate-200 text-slate-400 dark:bg-white/10 dark:text-slate-500'
                        }`}
                    >
                        {selectedEmployee ? getInitials(employeeName) : '?'}
                    </div>

                    <div className="min-w-0">
                        <p
                            className={`truncate text-sm font-semibold ${
                                selectedEmployee
                                    ? 'text-slate-900 dark:text-white'
                                    : 'text-slate-400 dark:text-slate-500'
                            }`}
                        >
                            {employeeName || 'No employee selected'}
                        </p>
                        <p className="mt-0.5 truncate text-sm text-slate-500 dark:text-slate-400">
                            {selectedEmployee?.employee_code ??
                                'Choose an employee to generate a payslip'}
                        </p>
                    </div>
                </div>
            </section>

            <div className="h-px bg-slate-200 dark:bg-white/10" />

            {/* Earnings */}
            <section className="grid gap-4">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Earnings
                </h3>

                <div className="grid gap-4 sm:grid-cols-3">
                    <MoneyField
                        {...moneyProps('base_pay', 'Base pay')}
                        required
                    />
                    <MoneyField
                        {...moneyProps('overtime_pay', 'Overtime pay')}
                    />
                    <MoneyField
                        {...moneyProps('allowances_total', 'Total allowances')}
                    />
                </div>
            </section>

            <div className="h-px bg-slate-200 dark:bg-white/10" />

            {/* Deductions */}
            <section className="grid gap-4">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Deductions
                </h3>

                <div className="grid gap-4 sm:grid-cols-2">
                    <MoneyField {...moneyProps('tax_amount', 'Tax amount')} />
                    <MoneyField
                        {...moneyProps('other_deductions', 'Other deductions')}
                    />
                </div>
            </section>

            {/* Summary */}
            <section className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-2xl border border-slate-200 p-4 dark:border-white/10">
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                        Gross pay
                    </p>
                    <p className="mt-1 text-lg font-semibold tabular-nums text-slate-900 dark:text-white">
                        {formatCurrency(form.gross_pay)}
                    </p>
                    <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
                        Base pay + overtime + allowances
                    </p>
                </div>

                <div className="rounded-2xl border border-[#2F6B4F]/30 bg-[#2F6B4F]/5 p-4 dark:border-[#5FA37F]/30 dark:bg-[#5FA37F]/10">
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                        Net pay
                    </p>
                    <p className="mt-1 text-lg font-semibold tabular-nums text-slate-900 dark:text-white">
                        {formatCurrency(form.net_pay)}
                    </p>
                    <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
                        Gross pay − tax − other deductions
                    </p>
                </div>

                {errors.gross_pay && (
                    <p className="text-xs text-red-500">{errors.gross_pay}</p>
                )}
                {errors.net_pay && (
                    <p className="text-xs text-red-500">{errors.net_pay}</p>
                )}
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
                    disabled={
                        processing || !form.employee_id || !form.payroll_run_id
                    }
                    className="flex items-center justify-center gap-2 rounded-xl bg-[#b98a2e] px-6 py-2.5 text-sm font-semibold text-[#16241c] shadow-sm transition hover:bg-[#a97d28] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#b98a2e]/30 disabled:cursor-not-allowed disabled:opacity-50"
                >
                    {processing && (
                        <LoaderCircle className="h-4 w-4 animate-spin" />
                    )}

                    {processing ? 'Generating…' : 'Generate payslip'}
                </button>
            </div>
        </form>
    );
}