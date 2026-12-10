import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AccountsScreen } from './AccountsScreen'
import { financeServiceMock } from '../test/mocks/financeService'
import { makeAccount } from '../test/fixtures'
import type { Account } from '../types/database'

vi.mock('../services/financeService', async () => {
  const { financeServiceMock: mock } = await import('../test/mocks/financeService')
  return { financeService: mock }
})

vi.mock('./TransferModal', () => ({
  TransferModal: ({ isOpen }: { isOpen: boolean }) =>
    isOpen ? <div>Modal de transferencia</div> : null,
}))

vi.mock('./AccountModal', () => ({
  AccountModal: ({
    isOpen,
    accountToEdit,
  }: {
    isOpen: boolean
    accountToEdit: Account | null
  }) =>
    isOpen ? (
      <div>Modal de cuenta {accountToEdit ? accountToEdit.name : 'nueva'}</div>
    ) : null,
}))

const accounts = [
  makeAccount({ id: 'acc-1', name: 'Banco Pichincha', type: 'bank', current_balance: 100 }),
  makeAccount({
    id: 'acc-2',
    name: 'Tarjeta Visa',
    type: 'credit',
    credit_limit: 200,
    initial_balance: 200,
    current_balance: 50,
    billing_day: 15,
    payment_due_day: 25,
  }),
  makeAccount({ id: 'acc-3', name: 'Efectivo', type: 'cash', current_balance: 25 }),
  makeAccount({ id: 'acc-5', name: 'Visa Débito', type: 'debit', current_balance: 75 }),
  makeAccount({
    id: 'acc-4',
    name: 'Fondo viaje',
    type: 'savings',
    current_balance: 200,
    target_amount: 400,
  }),
]

describe('AccountsScreen', () => {
  beforeEach(() => {
    financeServiceMock.getAccounts.mockReset()
    financeServiceMock.getAccounts.mockResolvedValue(accounts)
  })

  it('muestra el spinner mientras carga', () => {
    financeServiceMock.getAccounts.mockReturnValue(new Promise(() => {}))

    const { container } = render(<AccountsScreen />)

    expect(container.querySelector('.animate-spin')).toBeInTheDocument()
  })

  it('muestra el balance disponible con débito pero sin crédito ni ahorros', async () => {
    render(<AccountsScreen />)

    await screen.findByText('Balance de crédito')
    expect(screen.getAllByText('$200.00').length).toBeGreaterThanOrEqual(1)
    expect(screen.getByText('Bancos 50%')).toBeInTheDocument()
    expect(screen.getByText('Débito 38%')).toBeInTheDocument()
    expect(screen.getByText('Efectivo 13%')).toBeInTheDocument()
    expect(screen.getAllByText('$50.00').length).toBeGreaterThanOrEqual(1)
    expect(screen.getAllByText('Gastado: $150.00').length).toBeGreaterThanOrEqual(1)
    expect(screen.getAllByText('Cupo: $200.00').length).toBeGreaterThanOrEqual(1)
  })

  it('muestra el bloque de ahorros con su progreso', async () => {
    render(<AccountsScreen />)

    await screen.findByText('Balance de crédito')

    expect(screen.getByText('Balance en ahorros')).toBeInTheDocument()
    expect(screen.getByText(/Objetivo: \$400\.00/)).toBeInTheDocument()
    expect(screen.getByText(/Faltan: \$200\.00/)).toBeInTheDocument()
  })

  it('lista todas las cuentas', async () => {
    render(<AccountsScreen />)

    await screen.findByText('Balance de crédito')

    expect(screen.getByText('Banco Pichincha')).toBeInTheDocument()
    expect(screen.getByText('Tarjeta Visa')).toBeInTheDocument()
    expect(screen.getByText('Visa Débito')).toBeInTheDocument()
    expect(screen.getByText('Efectivo')).toBeInTheDocument()
    expect(screen.getByText('Fondo viaje')).toBeInTheDocument()
    expect(screen.getByText('Corte: día 15 · Pago: día 25')).toBeInTheDocument()
  })

  it('abre el modal de transferencia desde el encabezado', async () => {
    const user = userEvent.setup()
    render(<AccountsScreen />)
    await screen.findByText('Balance de crédito')

    await user.click(screen.getByRole('button', { name: /Transferir/ }))

    expect(screen.getByText('Modal de transferencia')).toBeInTheDocument()
  })

  it('abre el modal de transferencia desde la acción rápida', async () => {
    const user = userEvent.setup()
    render(<AccountsScreen />)
    await screen.findByText('Balance de crédito')

    await user.click(screen.getByText('Transferir entre cuentas'))

    expect(screen.getByText('Modal de transferencia')).toBeInTheDocument()
  })

  it('abre el modal de nueva cuenta', async () => {
    const user = userEvent.setup()
    render(<AccountsScreen />)
    await screen.findByText('Balance de crédito')

    await user.click(screen.getByTitle('Añadir nueva cuenta'))

    expect(screen.getByText('Modal de cuenta nueva')).toBeInTheDocument()
  })

  it('abre el modal de edición con la cuenta seleccionada', async () => {
    const user = userEvent.setup()
    render(<AccountsScreen />)
    await screen.findByText('Balance de crédito')

    await user.click(screen.getByText('Banco Pichincha'))

    expect(screen.getByText('Modal de cuenta Banco Pichincha')).toBeInTheDocument()
  })

  it('registra el error y deja de cargar si el servicio falla', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    financeServiceMock.getAccounts.mockRejectedValue(new Error('boom'))

    render(<AccountsScreen />)

    await screen.findByText('Cuentas')
    expect(error).toHaveBeenCalled()
    expect(screen.queryByText('$175.00')).not.toBeInTheDocument()
  })
})
