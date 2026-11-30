import {
    Banknote,
    CalendarCheck,
    CalendarRange,
    Users,
    Wallet,
    X,
    type LucideIcon,
} from 'lucide-react';
import { useEffect } from 'react';
import type { ReactNode } from 'react';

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

type ViewPayrunsProps = {
    open: boolean;
    payrun: PayRun | null;
    onClose: () => void;
};

function getStatusLabel(status: PayRun['status']) {
    return String(status)
        .replace(/[_-]+/g, ' ')
        .replace(/\b\w/g, (character) => character.toUpperCase());
}

function formatCurrency(amount: number) {
    return new Intl.NumberFormat('en-PH', {
        style: 'currency',
        currency: 'PHP',
    }).format(amount);
}

function getPayrunNumber(payrun: PayRun) {
    return `PR-${String(payrun.id).padStart(4, '0')}`;
}

function formatDate(value: string) {
    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return value;
    }

    return new Intl.DateTimeFormat('en-PH', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
    }).format(date);
}

type DetailItemProps = {
    icon: LucideIcon;
    label: string;
    children: ReactNode;
};

function DetailItem({ icon: Icon, label, children }: DetailItemProps) {
    return (
        <div className="flex items-center gap-3 rounded-2xl border border-slate-200 p-4 dark:border-white/10">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 dark:bg-white/10">
                <Icon
                    className="h-5 w-5 text-slate-600 dark:text-slate-300"
                    aria-hidden="true"
                />
            </div>

            <div className="min-w-0">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                    {label}
                </p>
                <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                    {children}
                </p>
            </div>
        </div>
    );
}

export default function ViewPayruns({
    open,
    payrun,
    onClose,
}: ViewPayrunsProps) {
    useEffect(() => {
        if (!open) return;

        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') onClose();
        };

        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [open, onClose]);

    if (!open || !payrun) {
        return null;
    }

    const isPaid = payrun.status === 'paid';

    return (
        <div
            onMouseDown={onClose}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-label="Pay run details"
                onMouseDown={(event) => event.stopPropagation()}
                className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl dark:bg-[#16241c] sm:p-8"
            >
                {/* Header */}
                <div className="flex items-start justify-between gap-4">
                    <div>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                            Pay run details
                        </p>
                        <h2 className="mt-1 text-2xl font-semibold text-slate-900 dark:text-white">
                            {getPayrunNumber(payrun)}
                        </h2>
                    </div>

                    <div className="flex items-center gap-2">
                        <span
                            className={`flex items-center gap-2 rounded-full border px-3 py-1 text-sm font-medium ${
                                isPaid
                                    ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                                    : 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                            }`}
                        >
                            <span
                                className={`h-2 w-2 rounded-full ${
                                    isPaid ? 'bg-emerald-500' : 'bg-amber-500'
                                }`}
                            />
                            {getStatusLabel(payrun.status)}
                        </span>

                        <button
                            type="button"
                            onClick={onClose}
                            aria-label="Close"
                            className="rounded-full p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-slate-300/40 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
                        >
                            <X className="h-5 w-5" />
                        </button>
                    </div>
                </div>

                {/* Net pay highlight */}
                <div className="mt-6 rounded-2xl border border-[#2F6B4F]/30 bg-[#2F6B4F]/5 p-5 dark:border-[#5FA37F]/30 dark:bg-[#5FA37F]/10">
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                        Net pay
                    </p>
                    <p className="mt-1 text-3xl font-semibold text-slate-900 dark:text-white">
                        {formatCurrency(Number(payrun.net_pay))}
                    </p>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        For {payrun.employees_count}{' '}
                        {payrun.employees_count === 1
                            ? 'employee'
                            : 'employees'}
                    </p>
                </div>

                {/* Details */}
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                    <DetailItem icon={Banknote} label="Gross pay">
                        {formatCurrency(Number(payrun.gross_pay))}
                    </DetailItem>

                    <DetailItem icon={Wallet} label="Net pay">
                        {formatCurrency(Number(payrun.net_pay))}
                    </DetailItem>

                    <DetailItem icon={CalendarRange} label="Pay period">
                        {formatDate(payrun.period_start)} –{' '}
                        {formatDate(payrun.period_end)}
                    </DetailItem>

                    <DetailItem icon={CalendarCheck} label="Pay date">
                        {formatDate(payrun.pay_date)}
                    </DetailItem>

                    <DetailItem icon={Users} label="Employees">
                        {payrun.employees_count}
                    </DetailItem>
                </div>
            </div>
        </div>
    );
}