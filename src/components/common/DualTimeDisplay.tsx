import React, { useState, useEffect } from 'react';
import { Clock } from 'lucide-react';
import { getCurrentTimeInZone, isBusinessHours } from '../../utils/timezone';

interface DualTimeDisplayProps {
  clientTimezone?: string;
  clientCity?: string;
  className?: string;
  compact?: boolean;
}

export const DualTimeDisplay: React.FC<DualTimeDisplayProps> = ({
  clientTimezone = 'Asia/Kolkata',
  clientCity = 'Local',
  className = '',
  compact = false,
}) => {
  const [times, setTimes] = useState({
    ist: getCurrentTimeInZone('Asia/Kolkata'),
    client: getCurrentTimeInZone(clientTimezone),
  });

  useEffect(() => {
    const timer = setInterval(() => {
      setTimes({
        ist: getCurrentTimeInZone('Asia/Kolkata'),
        client: getCurrentTimeInZone(clientTimezone),
      });
    }, 10000); // 10s tick
    return () => clearInterval(timer);
  }, [clientTimezone]);

  const isInternational = clientTimezone !== 'Asia/Kolkata';
  const { isWorkingHours } = isBusinessHours(clientTimezone);

  if (compact) {
    return (
      <div className={`inline-flex items-center gap-1.5 text-xs tabular-nums font-medium ${className}`}>
        <Clock className="w-3.5 h-3.5 text-slate-500" />
        {isInternational ? (
          <span className="flex items-center gap-1.5 text-slate-700">
            <span className="font-semibold text-slate-900">{times.client}</span>
            <span className="text-xs text-slate-500">({clientCity})</span>
            <span className="text-slate-300">/</span>
            <span className="text-slate-500 text-xs">{times.ist} IST</span>
          </span>
        ) : (
          <span className="text-slate-700">{times.ist} IST</span>
        )}
      </div>
    );
  }

  return (
    <div
      className={`inline-flex items-center gap-3 px-3 py-1.5 rounded-xl border border-slate-200/80 bg-white text-xs shadow-2xs ${className}`}
    >
      <div className="flex items-center gap-1.5">
        <span className="w-2 h-2 rounded-full bg-emerald-500" />
        <span className="text-slate-500 font-medium">IST:</span>
        <span className="tabular-nums font-bold text-slate-800">{times.ist}</span>
      </div>

      {isInternational && (
        <>
          <div className="h-3 w-px bg-slate-200" />
          <div className="flex items-center gap-1.5">
            <span className="text-slate-500 font-medium">{clientCity}:</span>
            <span className="tabular-nums font-bold text-slate-800">{times.client}</span>
            <span className="text-xs text-slate-500">·</span>
            <span
              className={`text-xs font-bold ${
                isWorkingHours ? 'text-emerald-700' : 'text-amber-700'
              }`}
            >
              {isWorkingHours ? 'Business Hours' : 'After Hours'}
            </span>
          </div>
        </>
      )}
    </div>
  );
};
