import React, { useState, useEffect } from 'react';
import { financeService } from '../services/financeService';
import { useFormat } from '../hooks/useFormat';
import {
  getCreditAvailable,
  getCreditLimit,
  getCreditSpent,
  summarizeCreditCards,
} from '../lib/creditCards';
import { toMaterialIcon } from '../lib/icons';
import type { Account } from '../types/database';
import { TransferModal } from './TransferModal';
import { AccountModal } from './AccountModal';
import { SavingsGoalsSection } from './SavingsGoalsSection';

export const AccountsScreen: React.FC = () => {
  const { formatMoney } = useFormat();
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loading, setLoading] = useState(true);
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [isAccountModalOpen, setIsAccountModalOpen] = useState(false);
  const [accountToEdit, setAccountToEdit] = useState<Account | null>(null);

  const loadAccounts = async () => {
    try {
      const data = await financeService.getAccounts();
      setAccounts(data);
    } catch (err) {
      console.error('Error cargando cuentas:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // Carga inicial: los cambios de estado ocurren después del await.
    const fetchAccounts = async () => {
      await loadAccounts();
    };
    void fetchAccounts();
  }, []);

  const spendableAccounts = accounts.filter((a) => a.type !== 'savings' && a.type !== 'credit');
  const savingsAccounts = accounts.filter((a) => a.type === 'savings');
  const creditSummary = summarizeCreditCards(accounts);

  const spendableBalance = spendableAccounts.reduce((sum, acc) => sum + Number(acc.current_balance), 0);
  const savingsBalance = savingsAccounts.reduce((sum, acc) => sum + Number(acc.current_balance), 0);

  // Cálculo de distribución porcentual de dinero real disponible (Bancos, Débito, Efectivo)
  const bankBalance = accounts
    .filter((a) => a.type === 'bank')
    .reduce((sum, a) => sum + Number(a.current_balance), 0);

  const debitBalance = accounts
    .filter((a) => a.type === 'debit')
    .reduce((sum, a) => sum + Number(a.current_balance), 0);

  const cashBalance = accounts
    .filter((a) => a.type === 'cash')
    .reduce((sum, a) => sum + Number(a.current_balance), 0);

  const bankPct = spendableBalance > 0 ? Math.round((bankBalance / spendableBalance) * 100) : 0;
  const debitPct = spendableBalance > 0 ? Math.round((debitBalance / spendableBalance) * 100) : 0;
  const cashPct = spendableBalance > 0 ? Math.round((cashBalance / spendableBalance) * 100) : 0;
  const creditUsedPct =
    creditSummary.totalLimit > 0
      ? Math.min(100, Math.round((creditSummary.totalSpent / creditSummary.totalLimit) * 100))
      : 0;

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center min-h-[60vh]">
        <div className="w-6 h-6 border-2 border-ink/20 border-t-ink rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col w-full bg-canvas text-ink relative">
      {/* Header Fijo con botones de Transferir y Nueva Cuenta (+) */}
      <header className="sticky top-0 w-full z-30 bg-canvas/90 backdrop-blur-xl border-b border-ink/[0.04]">
        <div className="h-16 px-5 flex items-center justify-between w-full">
          <h1 className="text-[24px] font-bold text-ink tracking-tight">Cuentas</h1>
          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={() => setIsTransferModalOpen(true)}
              className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-full bg-surface-muted hover:bg-ink/15 text-ink transition-colors active:scale-95 text-xs font-medium cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px]">swap_horiz</span>
              <span>Transferir</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setAccountToEdit(null);
                setIsAccountModalOpen(true);
              }}
              className="w-8 h-8 rounded-full bg-ink text-canvas flex items-center justify-center shadow-sm active:scale-95 transition cursor-pointer"
              title="Añadir nueva cuenta"
            >
              <span className="material-symbols-outlined text-[18px]">add</span>
            </button>
          </div>
        </div>
      </header>

      {/* Contenido Principal */}
      <main className="flex-1 flex flex-col w-full px-5 pb-32 pt-4 space-y-5">
        {/* Total Hero - Balance Disponible + Balance de Crédito al lado */}
        <div className={creditSummary.count > 0 ? 'grid grid-cols-2 gap-3' : ''}>
          <section className="bg-surface rounded-2xl p-4 shadow-sm border border-ink/[0.04] space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted">
                Balance disponible
              </span>
            </div>

            <div className="text-2xl font-bold tracking-tight text-ink tabular-nums">
              {formatMoney(spendableBalance)}
            </div>

            {/* Barra de Distribución Proporcional (Bancos, Débito, Efectivo) */}
            <div className="space-y-1.5 pt-1">
              <div className="h-2 w-full bg-surface-muted rounded-full overflow-hidden flex">
                <div className="h-full bg-ink" style={{ width: `${bankPct}%` }} title={`Bancos ${bankPct}%`}></div>
                <div className="h-full bg-accent" style={{ width: `${debitPct}%` }} title={`Débito ${debitPct}%`}></div>
                <div className="h-full bg-subtle" style={{ width: `${cashPct}%` }} title={`Efectivo ${cashPct}%`}></div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-1 text-[10px] text-muted pt-1">
                <span className="flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-ink"></span>Bancos {bankPct}%
                </span>
                {debitBalance > 0 && (
                  <span className="flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-accent"></span>Débito {debitPct}%
                  </span>
                )}
                <span className="flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-subtle"></span>Efectivo {cashPct}%
                </span>
              </div>
            </div>
          </section>

          {creditSummary.count > 0 && (
            <section className="bg-surface rounded-2xl p-4 shadow-sm border border-credit/20 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-credit">
                  Balance de crédito
                </span>
                <span className="text-[10px] text-muted font-medium">
                  {creditSummary.count} {creditSummary.count === 1 ? 'tarjeta' : 'tarjetas'}
                </span>
              </div>

              <div className="text-2xl font-bold tracking-tight text-ink tabular-nums">
                {formatMoney(creditSummary.totalAvailable)}
              </div>

              <div className="space-y-1.5 pt-1">
                <div className="h-2 w-full bg-surface-muted rounded-full overflow-hidden">
                  <div
                    className="h-full bg-credit rounded-full"
                    style={{ width: `${creditUsedPct}%` }}
                  ></div>
                </div>
                <div className="flex justify-between text-[10px] text-muted tabular-nums pt-1">
                  <span>Gastado: {formatMoney(creditSummary.totalSpent)}</span>
                  <span>Cupo: {formatMoney(creditSummary.totalLimit)}</span>
                </div>
              </div>
            </section>
          )}
        </div>

        {/* Tarjeta de Balance en Ahorros */}
        {savingsAccounts.length > 0 && (
          <section className="bg-accent-soft/60 rounded-2xl p-4 shadow-sm border border-accent/20 flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 rounded-xl bg-accent/10 text-accent flex items-center justify-center">
                <span className="material-symbols-outlined text-[22px]">savings</span>
              </div>
              <div>
                <span className="text-xs font-medium text-accent block">
                  Balance en ahorros
                </span>
                <div className="text-xl font-bold text-ink tabular-nums mt-0.5">
                  {formatMoney(savingsBalance)}
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Tarjeta de Acción Rápida: Transferir entre cuentas */}
        <section
          onClick={() => setIsTransferModalOpen(true)}
          className="bg-surface rounded-2xl p-4 shadow-sm border border-ink/[0.04] flex items-center justify-between cursor-pointer active:scale-[0.99] transition"
        >
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-surface-muted text-ink flex items-center justify-center">
              <span className="material-symbols-outlined text-[22px]">sync_alt</span>
            </div>
            <div>
              <h4 className="text-sm font-semibold text-ink">Transferir entre cuentas</h4>
            </div>
          </div>
          <span className="material-symbols-outlined text-subtle text-[20px]">chevron_right</span>
        </section>

        {/* Categorías de Cuentas */}
        <div className="space-y-4">
          <div className="flex items-center justify-between px-1">
            <h3 className="text-sm font-semibold text-ink">Mis cuentas</h3>
          </div>

          <div className="space-y-3">
            {accounts.map((acc) => {
              const isCredit = acc.type === 'credit';
              const isDebit = acc.type === 'debit';
              const balance = isCredit ? getCreditAvailable(acc) : Number(acc.current_balance);
              const creditLimit = isCredit ? getCreditLimit(acc) : 0;
              const creditSpent = isCredit ? getCreditSpent(acc) : 0;
              const creditPctItem =
                creditLimit > 0 ? Math.min(100, Math.round((creditSpent / creditLimit) * 100)) : 0;
              const target = acc.target_amount ? Number(acc.target_amount) : 0;
              const progressPct = target > 0 ? Math.min(100, Math.round((balance / target) * 100)) : 0;

              return (
                <div
                  key={acc.id}
                  onClick={() => {
                    setAccountToEdit(acc);
                    setIsAccountModalOpen(true);
                  }}
                  className="bg-surface rounded-2xl p-4 shadow-sm border border-ink/[0.04] space-y-3 cursor-pointer hover:border-ink/15 transition active:scale-[0.99]"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-3">
                      <div className="w-10 h-10 rounded-xl bg-surface-muted flex items-center justify-center text-ink">
                        <span className="material-symbols-outlined text-[20px]">{toMaterialIcon(acc.icon, 'account_balance')}</span>
                      </div>
                      <div>
                        <div className="flex items-center gap-1.5">
                          <h4 className="text-sm font-semibold text-ink">{acc.name}</h4>
                          {isCredit && (
                            <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-credit/10 text-credit">
                              Crédito
                            </span>
                          )}
                          {isDebit && (
                            <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-accent-soft text-accent">
                              Débito
                            </span>
                          )}
                        </div>
                        {acc.account_number_masked && (
                          <span className="text-[11px] text-muted font-mono">
                            {acc.account_number_masked}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="text-right">
                      <span className="text-base font-bold text-ink tabular-nums block">
                        {formatMoney(balance)}
                      </span>
                      {isCredit && (
                        <span className="text-[10px] text-muted block">Disponible</span>
                      )}
                    </div>
                  </div>

                  {/* Barra de Progreso si es tipo Crédito */}
                  {isCredit && (
                    <div className="space-y-1 pt-1">
                      <div className="h-1.5 w-full bg-surface-muted rounded-full overflow-hidden">
                        <div className="h-full bg-credit rounded-full" style={{ width: `${creditPctItem}%` }}></div>
                      </div>
                      <div className="flex justify-between text-[11px] text-muted tabular-nums">
                        <span>Gastado: {formatMoney(creditSpent)}</span>
                        <span>Cupo: {formatMoney(creditLimit)}</span>
                      </div>
                      {(acc.billing_day || acc.payment_due_day) && (
                        <div className="text-[10px] text-muted pt-0.5">
                          {acc.billing_day ? `Corte: día ${acc.billing_day}` : ''}
                          {acc.billing_day && acc.payment_due_day ? ' · ' : ''}
                          {acc.payment_due_day ? `Pago: día ${acc.payment_due_day}` : ''}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Barra de Progreso si es tipo Ahorro */}
                  {acc.type === 'savings' && target > 0 && (
                    <div className="space-y-1 pt-1">
                      <div className="h-1.5 w-full bg-surface-muted rounded-full overflow-hidden">
                        <div className="h-full bg-accent rounded-full" style={{ width: `${progressPct}%` }}></div>
                      </div>
                      <div className="flex justify-between text-[11px] text-muted">
                        <span>Objetivo: {formatMoney(target)}</span>
                        <span>Faltan: {formatMoney(Math.max(0, target - balance))}</span>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Metas de ahorro con aportes */}
        <SavingsGoalsSection />
      </main>

      {/* Modal de Transferencias */}
      <TransferModal
        isOpen={isTransferModalOpen}
        onClose={() => setIsTransferModalOpen(false)}
        accounts={accounts}
        onSuccess={loadAccounts}
      />

      {/* Modal de Crear / Editar Cuenta */}
      <AccountModal
        isOpen={isAccountModalOpen}
        onClose={() => setIsAccountModalOpen(false)}
        accountToEdit={accountToEdit}
        onSuccess={loadAccounts}
      />
    </div>
  );
};