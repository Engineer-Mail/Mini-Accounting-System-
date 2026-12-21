import axios from 'axios';
import type { ApiErrorResponse } from '../types/api.types';

const NUMBER_FORMATTER_2 = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const NUMBER_FORMATTER_QTY = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 3,
});

const DATE_FORMATTER = new Intl.DateTimeFormat('ar-YE', {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const DATETIME_FORMATTER = new Intl.DateTimeFormat('ar-YE', {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
});

export function formatMoney(
  value: string | number | null | undefined,
  currency = 'YER',
  includeCurrency = true,
): string {
  const num = Number(value ?? 0);
  const formatted = Number.isFinite(num) ? NUMBER_FORMATTER_2.format(num) : '0.00';
  return includeCurrency ? `${formatted} ${currency}` : formatted;
}

export function formatQty(value: string | number | null | undefined): string {
  const num = Number(value ?? 0);
  return Number.isFinite(num) ? NUMBER_FORMATTER_QTY.format(num) : '0';
}

export function formatDate(value: string | Date | null | undefined): string {
  if (!value) return '—';
  const date = typeof value === 'string' ? new Date(value) : value;
  return Number.isNaN(date.getTime()) ? '—' : DATE_FORMATTER.format(date);
}

export function formatDateTime(value: string | Date | null | undefined): string {
  if (!value) return '—';
  const date = typeof value === 'string' ? new Date(value) : value;
  return Number.isNaN(date.getTime()) ? '—' : DATETIME_FORMATTER.format(date);
}

export function toDateInputValue(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseApiError(error: unknown, fallback = 'حدث خطأ غير متوقع'): string {
  if (axios.isAxiosError(error)) {
    const payload = error.response?.data as ApiErrorResponse | undefined;
    const message = payload?.error?.message;
    const issues = (payload?.error?.details as { issues?: string[] } | undefined)
      ?.issues;
    if (issues && issues.length > 0) {
      return `${message ?? fallback}: ${issues.join('، ')}`;
    }
    if (message) return message;
    if (error.message === 'Network Error') {
      return 'تعذر الاتصال بالخادم. تحقق من تشغيل Backend.';
    }
  }
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}
