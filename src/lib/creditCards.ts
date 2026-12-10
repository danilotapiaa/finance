import type { Account } from '../types/database';
import type { Reminder } from './reminders';

const DAY_MS = 24 * 60 * 60 * 1000;

export interface CreditCardSummary {
  cards: Account[];
  count: number;
  totalLimit: number;
  totalAvailable: number;
  totalSpent: number;
}

/**
 * Devuelve el cupo o límite total de una tarjeta de crédito.
 * Si aún no tiene `credit_limit` registrado, usa el mayor entre el saldo inicial y el actual.
 */
export const getCreditLimit = (account: Account): number => {
  if (account.credit_limit !== null && account.credit_limit !== undefined) {
    return Math.max(0, Number(account.credit_limit));
  }
  return Math.max(0, Number(account.initial_balance ?? 0), Number(account.current_balance ?? 0));
};

/** Devuelve el cupo disponible (lo que sobra) de una tarjeta de crédito. */
export const getCreditAvailable = (account: Account): number =>
  Math.max(0, Number(account.current_balance ?? 0));

/** Devuelve el monto gastado / utilizado de una tarjeta de crédito. */
export const getCreditSpent = (account: Account): number =>
  Math.max(0, getCreditLimit(account) - Number(account.current_balance ?? 0));

/** Consolida el cupo total, lo disponible y lo gastado de todas las tarjetas de crédito. */
export const summarizeCreditCards = (accounts: Account[]): CreditCardSummary => {
  const cards = accounts.filter((acc) => acc.type === 'credit');
  const totalLimit = cards.reduce((sum, card) => sum + getCreditLimit(card), 0);
  const totalAvailable = cards.reduce((sum, card) => sum + getCreditAvailable(card), 0);
  const totalSpent = cards.reduce((sum, card) => sum + getCreditSpent(card), 0);

  return {
    cards,
    count: cards.length,
    totalLimit,
    totalAvailable,
    totalSpent,
  };
};

/**
 * Calcula cuántos días faltan desde `today` hasta la próxima ocurrencia de `dayOfMonth` (1-31),
 * ajustando el día al último día del mes cuando el mes tiene menos días.
 */
export const daysUntilDayOfMonth = (dayOfMonth: number, today: Date = new Date()): number => {
  const startToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const daysInCurrentMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
  const targetThisMonth = Math.min(dayOfMonth, daysInCurrentMonth);

  if (targetThisMonth >= today.getDate()) {
    const candidate = new Date(today.getFullYear(), today.getMonth(), targetThisMonth);
    return Math.round((candidate.getTime() - startToday.getTime()) / DAY_MS);
  }

  const daysInNextMonth = new Date(today.getFullYear(), today.getMonth() + 2, 0).getDate();
  const targetNextMonth = Math.min(dayOfMonth, daysInNextMonth);
  const candidate = new Date(today.getFullYear(), today.getMonth() + 1, targetNextMonth);
  return Math.round((candidate.getTime() - startToday.getTime()) / DAY_MS);
};

/**
 * Genera notificaciones para tarjetas de crédito con gastos pendientes:
 * - Recordatorio de pago cuando se acerca la fecha límite (o recordatorio permanente si no tiene día configurado).
 * - Aviso de fecha de corte próxima (hasta 3 días antes).
 */
export const buildCreditCardReminders = (
  accounts: Account[],
  today: Date = new Date(),
  horizonDays = 7
): Reminder[] => {
  const reminders: Reminder[] = [];

  for (const card of accounts) {
    if (card.type !== 'credit') continue;

    const spent = getCreditSpent(card);
    if (spent <= 0) continue;

    if (card.payment_due_day) {
      const daysUntil = daysUntilDayOfMonth(card.payment_due_day, today);
      if (daysUntil <= horizonDays) {
        reminders.push({
          id: `credit-payment-${card.id}`,
          type: 'credit_payment',
          title: card.name,
          amountDue: spent,
          daysUntil,
          paymentDueDay: card.payment_due_day,
        });
      }
    } else {
      reminders.push({
        id: `credit-payment-${card.id}`,
        type: 'credit_payment',
        title: card.name,
        amountDue: spent,
        daysUntil: null,
        paymentDueDay: null,
      });
    }

    if (card.billing_day) {
      const daysUntilCutoff = daysUntilDayOfMonth(card.billing_day, today);
      if (daysUntilCutoff <= 3) {
        reminders.push({
          id: `credit-cutoff-${card.id}`,
          type: 'credit_cutoff',
          title: card.name,
          spent,
          daysUntil: daysUntilCutoff,
          billingDay: card.billing_day,
        });
      }
    }
  }

  return reminders;
};
