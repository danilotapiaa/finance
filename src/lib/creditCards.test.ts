import { describe, expect, it } from 'vitest'
import {
  buildCreditCardReminders,
  daysUntilDayOfMonth,
  getCreditAvailable,
  getCreditLimit,
  getCreditSpent,
  summarizeCreditCards,
} from './creditCards'
import { makeAccount } from '../test/fixtures'

describe('creditCards', () => {
  it('calcula límite, disponible y gastado de una tarjeta de crédito', () => {
    const card = makeAccount({
      id: 'cc-1',
      type: 'credit',
      credit_limit: 1000,
      initial_balance: 1000,
      current_balance: 720,
    })

    expect(getCreditLimit(card)).toBe(1000)
    expect(getCreditAvailable(card)).toBe(720)
    expect(getCreditSpent(card)).toBe(280)
  })

  it('usa initial_balance como respaldo si credit_limit es null', () => {
    const card = makeAccount({
      id: 'cc-1',
      type: 'credit',
      credit_limit: null,
      initial_balance: 500,
      current_balance: 350,
    })

    expect(getCreditLimit(card)).toBe(500)
    expect(getCreditSpent(card)).toBe(150)
  })

  it('consolida múltiples tarjetas de crédito e ignora débito y banco', () => {
    const summary = summarizeCreditCards([
      makeAccount({ id: 'b-1', type: 'bank', current_balance: 1000 }),
      makeAccount({ id: 'd-1', type: 'debit', current_balance: 400 }),
      makeAccount({
        id: 'cc-1',
        type: 'credit',
        credit_limit: 1000,
        current_balance: 700,
      }),
      makeAccount({
        id: 'cc-2',
        type: 'credit',
        credit_limit: 2000,
        current_balance: 1500,
      }),
    ])

    expect(summary.count).toBe(2)
    expect(summary.totalLimit).toBe(3000)
    expect(summary.totalAvailable).toBe(2200)
    expect(summary.totalSpent).toBe(800)
  })

  it('calcula los días hasta el día del mes ajustando meses cortos', () => {
    const feb25 = new Date(2026, 1, 25)
    expect(daysUntilDayOfMonth(25, feb25)).toBe(0)
    expect(daysUntilDayOfMonth(31, feb25)).toBe(3) // 28 de febrero

    const feb28 = new Date(2026, 1, 28)
    expect(daysUntilDayOfMonth(5, feb28)).toBe(5) // 5 de marzo
  })

  it('genera recordatorios de pago y corte cuando hay gastos en la tarjeta', () => {
    const today = new Date(2026, 4, 10) // 10 de mayo
    const reminders = buildCreditCardReminders(
      [
        makeAccount({
          id: 'cc-1',
          name: 'Visa Oro',
          type: 'credit',
          credit_limit: 1000,
          current_balance: 800,
          billing_day: 12,
          payment_due_day: 15,
        }),
        makeAccount({
          id: 'cc-2',
          name: 'Mastercard Sin Gasto',
          type: 'credit',
          credit_limit: 1000,
          current_balance: 1000,
          billing_day: 11,
          payment_due_day: 12,
        }),
        makeAccount({
          id: 'cc-3',
          name: 'Amex Sin Fecha',
          type: 'credit',
          credit_limit: 500,
          current_balance: 400,
        }),
      ],
      today
    )

    expect(reminders).toEqual([
      {
        id: 'credit-payment-cc-1',
        type: 'credit_payment',
        title: 'Visa Oro',
        amountDue: 200,
        daysUntil: 5,
        paymentDueDay: 15,
      },
      {
        id: 'credit-cutoff-cc-1',
        type: 'credit_cutoff',
        title: 'Visa Oro',
        spent: 200,
        daysUntil: 2,
        billingDay: 12,
      },
      {
        id: 'credit-payment-cc-3',
        type: 'credit_payment',
        title: 'Amex Sin Fecha',
        amountDue: 100,
        daysUntil: null,
        paymentDueDay: null,
      },
    ])
  })
})
