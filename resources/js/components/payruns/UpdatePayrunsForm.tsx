import { router } from '@inertiajs/react';
import { Banknote, CalendarDays, LoaderCircle, Wallet } from 'lucide-react';
import { useState } from 'react';

type PayRun = {
    id: number;
    name: string;
    period_start: string;
    period_end: string;
    pay_date: string;
    employees_count: number;
    gross_pay: number;
    net_pay: number;
    status: 'draft' | 'paid';
};

type Props = {
    payrun: PayRun | null;
    onSuccess?: () => void;
    onCancel?: () => void;
};

type FormData = {
    name: string;
    period_start: string;
    period_end: string;
    pay_date: string;
    status: 'draft' | 'paid';
};

const statuses: { value: PayRun['status']; label: string; dot: string }[] = [
    { value: 'draft', label: 'Draft', dot: 'bg-amber-500' },
    { value: 'paid', label: 'Paid', dot: 'bg-emerald-500' },
];

const pad = (n: number) => String(n).padStart(2, '0');

// Converts whatever string the API sends into the database format (YYYY-MM-DD),
// which is also what <input type="date"> needs.
//   "2026-10-08"                    -> "2026-10-08"
//   "10/08/2026"                    -> "2026-10-08"
//   "2026-10-07T16:00:00.000000Z"   -> "2026-10-08" (UTC timestamp, shown in local time)
const toDateInput = (value?: string | null) => {
    if (!value) return '';

    const v = value.trim();

    // Already in database format
    if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return v;

    // mm/dd/yyyy
    const us = v.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    if (us) return `${us[3]}-${us[1]}-${us[2]}`;

    // ISO datetime or any other parseable string
    const parsed = new Date(v);
    if (Number.isNaN(parsed.getTime())) return '';

    return `${parsed.getFullYear()}-${pad(parsed.getMonth() + 1)}-${pad(parsed.getDate())}`;
};

function getPayrunNumber(payrun: PayRun) {
    return `PR-${String(payrun.id).padStart(4, '0')}`;
}

const formatCurrency = (amount: number) =>
    `₱ ${Number(amount || 0).toLocaleString('en-PH', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    })}`;

const labelClass = 'text-xs font-medium text-slate-600 dark:text-slate-300';

const fieldClass =
    'w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-[#2F6B4F] focus:bg-white focus:ring-4 focus:ring-[#2F6B4F]/15 disabled:cursor-not-allowed disabled:opacity-60 dark:border-white/10 dark:bg-white/5 dark:text-white dark:hover:border-white/20 dark:focus:border-[#5FA37F] dark:focus:bg-white/10 dark:focus:ring-[#5FA37F]/20';

const fieldErrorClass =
    'border-red-400 focus:border-red-500 focus:ring-red-500/15 dark:border-red-400/60';

export default function UpdatePayrunsForm({
    payrun,
    onSuccess,
    onCancel,
}: Props) {
    const [form, setForm] = useState<FormData>({
        name: payrun ? getPayrunNumber(payrun) : '',
        period_start: toDateInput(payrun?.period_start),
        period_end: toDateInput(payrun?.period_end),
        pay_date: toDateInput(payrun?.pay_date),
        status: payrun?.status ?? 'draft',
    });

    const [processing, setProcessing] = useState(false);
    const [errors, setErrors] = useState<Record<string, string>>({});

    const setField = <K extends keyof FormData>(name: K, value: FormData[K]) => {
        setForm((current) => ({ ...current, [name]: value }));
        setErrors((current) => ({ ...current, [name]: '' }));
    };

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setField(e.target.name as keyof FormData, e.target.value as never);
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!payrun || processing) return;

        router.put(route('payruns.update', payrun.id), form, {
            preserveScroll: true,
            onStart: () => {
                setProcessing(true);
                setErrors({});
            },
            onSuccess: () => onSuccess?.(),
            onError: (errs) => setErrors(errs as Record<string, string>),
            onFinish: () => setProcessing(false),
        });
    };

    const inputClass = (field: string) =>
        `${fieldClass} ${errors[field] ? fieldErrorClass : ''}`;

    const renderError = (field: string) =>
        errors[field] ? (
            <p className="text-xs text-red-500">{errors[field]}</p>
        ) : null;

    return (
        <form onSubmit={handleSubmit} className="grid gap-7">
            {/* Summary: pay run number + read-only totals */}
            <section className="grid gap-4">
                <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#2F6B4F]/30 bg-[#2F6B4F]/5 p-4 dark:border-[#5FA37F]/30 dark:bg-[#5FA37F]/10">
                    <div className="min-w-0">
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                            Pay run
                        </p>
                        <p className="truncate text-lg font-semibold text-slate-900 dark:text-white">
                            {form.name || 'Untitled pay run'}
                        </p>
                    </div>

                    <div className="flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1 text-sm font-medium text-slate-700 dark:border-white/10 dark:bg-white/5 dark:text-white">
                        <span
                            className={`h-2 w-2 rounded-full ${
                                statuses.find((s) => s.value === form.status)
                                    ?.dot
                            }`}
                        />
                        {statuses.find((s) => s.value === form.status)?.label}
                    </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                    <div className="flex items-center gap-3 rounded-2xl border border-slate-200 p-4 dark:border-white/10">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 dark:bg-white/10">
                            <Banknote className="h-5 w-5 text-slate-600 dark:text-slate-300" />
                        </div>
                        <div className="min-w-0">
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                                Gross pay
                            </p>
                            <p className="truncate text-base font-semibold text-slate-900 dark:text-white">
                                {formatCurrency(payrun?.gross_pay ?? 0)}
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-3 rounded-2xl border border-slate-200 p-4 dark:border-white/10">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 dark:bg-white/10">
                            <Wallet className="h-5 w-5 text-slate-600 dark:text-slate-300" />
                        </div>
                        <div className="min-w-0">
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                                Net pay
                            </p>
                            <p className="truncate text-base font-semibold text-slate-900 dark:text-white">
                                {formatCurrency(payrun?.net_pay ?? 0)}
                            </p>
                        </div>
                    </div>
                </div>

                {/* Hidden from editing: name is generated from the pay run ID */}
                <input type="hidden" name="name" value={form.name} readOnly />
                {renderError('name')}
            </section>

            <div className="h-px bg-slate-200 dark:bg-white/10" />

            {/* Pay period */}
            <section className="grid gap-4">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Pay period
                </h3>

                <div className="grid gap-4 sm:grid-cols-2">
                    <div className="grid gap-1.5">
                        <label htmlFor="period_start" className={labelClass}>
                            Period start
                        </label>
                        <div className="relative">
                            <CalendarDays className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                            <input
                                id="period_start"
                                name="period_start"
                                type="date"
                                required
                                value={form.period_start}
                                onChange={handleChange}
                                disabled={processing}
                                className={`${inputClass('period_start')} pl-10`}
                            />
                        </div>
                        {renderError('period_start')}
                    </div>

                    <div className="grid gap-1.5">
                        <label htmlFor="period_end" className={labelClass}>
                            Period end
                        </label>
                        <div className="relative">
                            <CalendarDays className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                            <input
                                id="period_end"
                                name="period_end"
                                type="date"
                                required
                                min={form.period_start || undefined}
                                value={form.period_end}
                                onChange={handleChange}
                                disabled={processing}
                                className={`${inputClass('period_end')} pl-10`}
                            />
                        </div>
                        {renderError('period_end')}
                    </div>
                </div>
            </section>

            <div className="h-px bg-slate-200 dark:bg-white/10" />

            {/* Payment */}
            <section className="grid gap-4">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Payment
                </h3>

                <div className="grid gap-1.5">
                    <label htmlFor="pay_date" className={labelClass}>
                        Pay date
                    </label>
                    <div className="relative">
                        <CalendarDays className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                        <input
                            id="pay_date"
                            name="pay_date"
                            type="date"
                            required
                            min={form.period_end || undefined}
                            value={form.pay_date}
                            onChange={handleChange}
                            disabled={processing}
                            className={`${inputClass('pay_date')} pl-10`}
                        />
                    </div>
                    {renderError('pay_date')}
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
                    disabled={processing || !payrun}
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