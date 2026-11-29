<?php

namespace App\Support;

use Carbon\Carbon;

class AttendanceCalculator
{
    public const SHIFT_START          = '08:00';
    public const SHIFT_END            = '17:00';
    public const GRACE_MINUTES        = 10;   // late lang pagkatapos ng 8:10
    public const BREAK_MINUTES        = 60;   // unpaid break
    public const MIN_OVERTIME_MINUTES = 30;   // OT bibilangin 30 min pagkatapos ng shift end
    public const HALF_DAY_MAX_HOURS   = 4;

    /**
     * @return array{status:string,late_minutes:int,undertime_minutes:int,hours_worked:float,overtime_hours:float}
     */
    public static function compute(?string $timeIn, ?string $timeOut): array
    {
        $result = [
            'status'            => 'absent',
            'late_minutes'      => 0,
            'undertime_minutes' => 0,
            'hours_worked'      => 0.0,
            'overtime_hours'    => 0.0,
        ];

        if (! $timeIn) {
            return $result;
        }

        $day   = '2000-01-01';
        $start = Carbon::parse("$day " . self::SHIFT_START);
        $end   = Carbon::parse("$day " . self::SHIFT_END);
        $in    = Carbon::parse("$day $timeIn");

        // Late: bilang mula shift start kapag lampas na sa grace period
        $isLate = $in->gt($start->copy()->addMinutes(self::GRACE_MINUTES));
        $result['late_minutes'] = $isLate ? self::minutes($start, $in) : 0;
        $result['status']       = $isLate ? 'late' : 'present';

        // Naka-clock in pa lang
        if (! $timeOut) {
            return $result;
        }

        $out = Carbon::parse("$day $timeOut");

        // Bilang ng oras ay mula shift start (hindi binabayaran ang maagang dating)
        $countedIn = $in->lt($start) ? $start : $in;
        $span      = self::minutes($countedIn, $out);
        $net       = $span > 300 ? $span - self::BREAK_MINUTES : $span;
        $net       = max(0, $net);

        $undertime = $out->lt($end) ? self::minutes($out, $end) : 0;
        $otMinutes = self::minutes($end, $out);
        $overtime  = $otMinutes >= self::MIN_OVERTIME_MINUTES ? $otMinutes : 0;

        $result['hours_worked']      = round($net / 60, 2);
        $result['undertime_minutes'] = $undertime;
        $result['overtime_hours']    = round($overtime / 60, 2);

        // Priority: half day > late > undertime > overtime > present
        if ($net < self::HALF_DAY_MAX_HOURS * 60) {
            $result['status'] = 'half_day';
        } elseif ($isLate) {
            $result['status'] = 'late';
        } elseif ($undertime > 0) {
            $result['status'] = 'undertime';
        } elseif ($overtime > 0) {
            $result['status'] = 'overtime';
        } else {
            $result['status'] = 'present';
        }

        return $result;
    }

    private static function minutes(Carbon $from, Carbon $to): int
    {
        return max(0, intdiv($to->timestamp - $from->timestamp, 60));
    }
}