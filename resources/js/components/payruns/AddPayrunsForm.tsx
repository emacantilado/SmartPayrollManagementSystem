import { useForm } from '@inertiajs/react';
import { CalendarDays, Info, LoaderCircle } from 'lucide-react';

type CreatePayRunFormProps = {
    onSuccess?: () => void;
    onCancel?: () => void;
};

const statuses = [
    { value: 'draft', label: 'Draft', dot: 'bg-amber-500' },
    { value: 'paid', label: 'Paid', dot: 'bg-emerald-500' },
];

const labelClass = 'text-xs font-medium text-slate-600 dark:text-slate-300';

const fieldClass =
    'w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 pl-10 text-sm text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-[#2F6B4F] focus:bg-white focus:ring-4 focus:ring-[#2F6B4F]/15 disabled:cursor-not-allowed disabled:opacity-60 dark:border-white/10 dark:bg-white/5 dark:text-white dark:hover:border-white/20 dark:focus:border-[#5FA37F] dark:focus:bg-white/10 dark:focus:ring-[#5FA37F]/20';

const fieldErrorClass =
    'border-red-400 focus:border-red-500 focus:ring-red-500/15 dark:border-red-400/60';

export default function CreatePayRunForm({
    onSuccess,
    onCancel,
}: CreatePayRunFormProps) {
    const { data, setData, post, processing, errors, reset } = useForm({
        period_start: '',
        period_end: '',
        pay_date: '',
        status: 'draft',
    });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();

        post('/payroll-runs/store', {
            onSuccess: () => {
                reset();
                onSuccess?.();
            },
        });
    };

    const inputClass = (field: keyof typeof errors) =>
        `${fieldClass} ${errors[field] ? fieldErrorClass : ''}`;

    const renderError = (field: keyof typeof errors) =>
        errors[field] ? (
            <p className="text-xs text-red-500">{errors[field]}</p>
        ) : null;

    return (
        <form onSubmit={submit} className="grid gap-7">
            {/* Pay period */}
            <section className="grid gap-4">
                <div>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                        Pay period
                    </h3>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        Set the starting and ending date for this payroll run.
                    </p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                    <div className="grid gap-1.5">
                        <label htmlFor="period_start" className={labelClass}>
                            Period start
                        </label>
                        <div className="relative">
                            <CalendarDays className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                            <input
                                id="period_start"
                                type="date"
                                required
                                value={data.period_start}
                                onChange={(e) =>
                                    setData('period_start', e.target.value)
                                }
                                disabled={processing}
                                className={inputClass('period_start')}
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
                                type="date"
                                required
                                min={data.period_start || undefined}
                                value={data.period_end}
                                onChange={(e) =>
                                    setData('period_end', e.target.value)
                                }
                                disabled={processing}
                                className={inputClass('period_end')}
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
                        Pay day
                    </label>
                    <div className="relative">
                        <CalendarDays className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                        <input
                            id="pay_date"
                            type="date"
                            required
                            min={data.period_end || undefined}
                            value={data.pay_date}
                            onChange={(e) =>
                                setData('pay_date', e.target.value)
                            }
                            disabled={processing}
                            className={inputClass('pay_date')}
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
                            const active = data.status === status.value;

                            return (
                                <button
                                    key={status.value}
                                    type="button"
                                    role="radio"
                                    aria-checked={active}
                                    disabled={processing}
                                    onClick={() =>
                                        setData('status', status.value)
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

            {/* Information */}
            <div className="flex items-start gap-3 rounded-2xl border border-[#b98a2e]/25 bg-[#b98a2e]/5 p-4">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#b98a2e]" />
                <p className="text-sm text-slate-600 dark:text-slate-300">
                    Payroll totals and flagged anomalies are calculated
                    automatically when payslips are generated.
                </p>
            </div>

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
                    disabled={processing}
                    className="flex items-center justify-center gap-2 rounded-xl bg-[#b98a2e] px-6 py-2.5 text-sm font-semibold text-[#16241c] shadow-sm transition hover:bg-[#a97d28] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#b98a2e]/30 disabled:cursor-not-allowed disabled:opacity-50"
                >
                    {processing && (
                        <LoaderCircle className="h-4 w-4 animate-spin" />
                    )}

                    {processing ? 'Creating…' : 'Create pay run'}
                </button>
            </div>
        </form>
    );
}