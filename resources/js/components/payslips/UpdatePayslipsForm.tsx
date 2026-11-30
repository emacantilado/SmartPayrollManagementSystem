import { router } from '@inertiajs/react';
import { LoaderCircle } from 'lucide-react';
import { useState } from 'react';

type PayslipStatus = 'paid' | 'pending' | 'draft';

type Payslip = {
    id: number;
    payslip_number: string;
    employee_code: string;
    employee_firstname: string;
    employee_lastname: string;
    email: string;
    department: string;
    position: string;
    pay_period: string;
    pay_date: string | null;

    base_pay: number;
    overtime_pay: number;
    allowances_total: number;
    gross_pay: number;
    tax_amount: number;
    total_deductions: number;
    net_pay: number;

    status: PayslipStatus;
};

type UpdatePayslipFormProps = {
    payslip: Payslip | null;
    onSuccess?: () => void;
    onCancel?: () => void;
};

type FormData = {
    base_pay: string;
    overtime_pay: string;
    allowances_total: string;
    gross_pay: string;
    tax_amount: string;
    total_deductions: string;
    net_pay: string;
    status: PayslipStatus;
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
    const gross =
        (parseFloat(data.base_pay) || 0) +
        (parseFloat(data.overtime_pay) || 0) +
        (parseFloat(data.allowances_total) || 0);

    const net =
        gross -
        (parseFloat(data.tax_amount) || 0) -
        (parseFloat(data.total_deductions) || 0);

    return {
        ...data,
        gross_pay: gross.toFixed(2),
        net_pay: Math.max(net, 0).toFixed(2),
    };
}

const calculatedFields = [
    'base_pay',
    'overtime_pay',
    'allowances_total',
    'tax_amount',
    'total_deductions',
];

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

export default function UpdatePayslipForm({
    payslip,
    onSuccess,
    onCancel,
}: UpdatePayslipFormProps) {
    const [form, setForm] = useState<FormData>({
        base_pay: payslip?.base_pay?.toString() ?? '',
        overtime_pay: payslip?.overtime_pay?.toString() ?? '',
        allowances_total: payslip?.allowances_total?.toString() ?? '',
        gross_pay: payslip?.gross_pay?.toString() ?? '',
        tax_amount: payslip?.tax_amount?.toString() ?? '',
        total_deductions: payslip?.total_deductions?.toString() ?? '',
        net_pay: payslip?.net_pay?.toString() ?? '',
        status: payslip?.status ?? 'draft',
    });

    const [processing, setProcessing] = useState(false);
    const [errors, setErrors] = useState<Record<string, string>>({});

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = e.target;

        setForm((current) => {
            const updated = { ...current, [name]: value };

            return calculatedFields.includes(name)
                ? calculatePays(updated)
                : updated;
        });

        setErrors((current) => ({ ...current, [name]: '' }));
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();

        if (!payslip) {
            return;
        }

        setProcessing(true);
        setErrors({});

        router.put(`/payslips/update/${payslip.id}`, form, {
            preserveScroll: true,

            onSuccess: () => {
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

    const fullName = [payslip?.employee_firstname, payslip?.employee_lastname]
        .filter(Boolean)
        .join(' ');

    const moneyProps = (id: keyof FormData, label: string) => ({
        id,
        label,
        value: form[id],
        disabled: processing,
        error: errors[id],
        onChange: handleChange,
    });

    return (
        <form onSubmit={handleSubmit} className="grid gap-7">
            {/* Employee */}
            <section className="grid gap-4">
                <div className="flex items-center gap-4 rounded-2xl border border-[#2F6B4F]/30 bg-[#2F6B4F]/5 p-4 dark:border-[#5FA37F]/30 dark:bg-[#5FA37F]/10">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#2F6B4F] text-base font-semibold text-white">
                        {getInitials(fullName) || '?'}
                    </div>

                    <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                            {fullName || 'Unknown employee'}
                        </p>
                        <p className="mt-0.5 truncate text-sm text-slate-500 dark:text-slate-400">
                            Pay period: {payslip?.pay_period ?? '—'}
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
                        {...moneyProps('total_deductions', 'Other deductions')}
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
                    disabled={processing || !payslip}
                    className="flex items-center justify-center gap-2 rounded-xl bg-[#b98a2e] px-6 py-2.5 text-sm font-semibold text-[#16241c] shadow-sm transition hover:bg-[#a97d28] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#b98a2e]/30 disabled:cursor-not-allowed disabled:opacity-50"
                >
                    {processing && (
                        <LoaderCircle className="h-4 w-4 animate-spin" />
                    )}

                    {processing ? 'Saving…' : 'Save changes'}
                </button>
            </div>
        </form>
    );
}