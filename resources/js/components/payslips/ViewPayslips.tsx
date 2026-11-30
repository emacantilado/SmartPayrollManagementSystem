import {
    CalendarCheck,
    CalendarRange,
    Hash,
    Mail,
    X,
} from 'lucide-react';
import { useEffect } from 'react';
import type { ReactNode } from 'react';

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

type ViewPayslipsProps = {
    open: boolean;
    payslip: Payslip | null;
    onClose: () => void;
};

function getStatusLabel(status: Payslip['status']) {
    return String(status)
        .replace(/[_-]+/g, ' ')
        .replace(/\b\w/g, (character) => character.toUpperCase());
}

function getStatusStyle(status: Payslip['status']) {
    switch (String(status).toLowerCase()) {
        case 'paid':
        case 'released':
            return {
                pill: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
                dot: 'bg-emerald-500',
            };
        case 'draft':
            return {
                pill: 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300',
                dot: 'bg-amber-500',
            };
        default:
            return {
                pill: 'border-slate-300 bg-slate-100 text-slate-700 dark:border-white/15 dark:bg-white/10 dark:text-slate-200',
                dot: 'bg-slate-400',
            };
    }
}

function formatCurrency(amount: number) {
    return new Intl.NumberFormat('en-PH', {
        style: 'currency',
        currency: 'PHP',
    }).format(Number(amount) || 0);
}

function formatDate(value: string | null) {
    if (!value) {
        return '—';
    }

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

function getFullName(payslip: Payslip) {
    const fullName = [payslip.employee_firstname, payslip.employee_lastname]
        .filter(Boolean)
        .join(' ');

    return fullName || 'Unknown employee';
}

function getInitials(name: string) {
    return name
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase())
        .join('');
}

type InfoTileProps = {
    icon: typeof Hash;
    label: string;
    children: ReactNode;
};

function InfoTile({ icon: Icon, label, children }: InfoTileProps) {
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

type LineProps = {
    label: string;
    value: number;
    negative?: boolean;
    strong?: boolean;
};

function Line({ label, value, negative, strong }: LineProps) {
    return (
        <div
            className={`flex items-center justify-between py-2.5 text-sm ${
                strong
                    ? 'font-semibold text-slate-900 dark:text-white'
                    : 'text-slate-600 dark:text-slate-300'
            }`}
        >
            <span>{label}</span>
            <span className="tabular-nums">
                {negative && value > 0 ? '− ' : ''}
                {formatCurrency(value)}
            </span>
        </div>
    );
}

export default function ViewPayslips({
    open,
    payslip,
    onClose,
}: ViewPayslipsProps) {
    useEffect(() => {
        if (!open) return;

        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') onClose();
        };

        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [open, onClose]);

    if (!open || !payslip) {
        return null;
    }

    const status = getStatusStyle(payslip.status);
    const fullName = getFullName(payslip);
    const jobLine = [payslip.position, payslip.department]
        .filter(Boolean)
        .join(' · ');

    return (
        <div
            onMouseDown={onClose}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-label="Payslip details"
                onMouseDown={(event) => event.stopPropagation()}
                className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl dark:bg-[#16241c] sm:p-8"
            >
                {/* Header */}
                <div className="flex items-start justify-between gap-4">
                    <div>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                            Payslip details
                        </p>
                        <h2 className="mt-1 text-2xl font-semibold text-slate-900 dark:text-white">
                            {payslip.payslip_number ?? '—'}
                        </h2>
                    </div>

                    <div className="flex items-center gap-2">
                        <span
                            className={`flex items-center gap-2 rounded-full border px-3 py-1 text-sm font-medium ${status.pill}`}
                        >
                            <span
                                className={`h-2 w-2 rounded-full ${status.dot}`}
                            />
                            {getStatusLabel(payslip.status)}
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

                {/* Employee */}
                <div className="mt-6 flex items-center gap-4 rounded-2xl border border-[#2F6B4F]/30 bg-[#2F6B4F]/5 p-4 dark:border-[#5FA37F]/30 dark:bg-[#5FA37F]/10">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#2F6B4F] text-base font-semibold text-white">
                        {getInitials(fullName) || '?'}
                    </div>

                    <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                            {fullName}
                            {payslip.employee_code && (
                                <span className="ml-2 font-normal text-slate-500 dark:text-slate-400">
                                    {payslip.employee_code}
                                </span>
                            )}
                        </p>

                        {jobLine && (
                            <p className="mt-0.5 truncate text-sm text-slate-500 dark:text-slate-400">
                                {jobLine}
                            </p>
                        )}

                        {payslip.email && (
                            <p className="mt-0.5 flex items-center gap-1.5 truncate text-sm text-slate-500 dark:text-slate-400">
                                <Mail className="h-3.5 w-3.5 shrink-0" />
                                {payslip.email}
                            </p>
                        )}
                    </div>
                </div>

                {/* Dates */}
                <div className="mt-4 grid gap-4 sm:grid-cols-3">
                    <InfoTile icon={Hash} label="Payslip number">
                        {payslip.payslip_number ?? '—'}
                    </InfoTile>

                    <InfoTile icon={CalendarRange} label="Pay period">
                        {payslip.pay_period}
                    </InfoTile>

                    <InfoTile icon={CalendarCheck} label="Pay date">
                        {formatDate(payslip.pay_date)}
                    </InfoTile>
                </div>

                {/* Breakdown */}
                <div className="mt-6 rounded-2xl border border-slate-200 px-5 py-2 dark:border-white/10">
                    <div className="divide-y divide-slate-200 dark:divide-white/10">
                        <Line label="Base pay" value={payslip.base_pay} />
                        <Line label="Overtime pay" value={payslip.overtime_pay} />
                        <Line
                            label="Allowances"
                            value={payslip.allowances_total}
                        />
                        <Line
                            label="Gross pay"
                            value={payslip.gross_pay}
                            strong
                        />
                        <Line
                            label="Tax"
                            value={payslip.tax_amount}
                            negative
                        />
                        <Line
                            label="Other deductions"
                            value={payslip.total_deductions}
                            negative
                        />
                    </div>
                </div>

                {/* Net pay */}
                <div className="mt-4 flex items-center justify-between rounded-2xl border border-[#2F6B4F]/30 bg-[#2F6B4F]/5 px-5 py-4 dark:border-[#5FA37F]/30 dark:bg-[#5FA37F]/10">
                    <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                        Net pay
                    </p>
                    <p className="text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
                        {formatCurrency(payslip.net_pay)}
                    </p>
                </div>
            </div>
        </div>
    );
}