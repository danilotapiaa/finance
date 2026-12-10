import React, { useState } from 'react';
import type { Account, AccountType } from '../types/database';
import { financeService } from '../services/financeService';

interface AccountModalProps {
  isOpen: boolean;
  onClose: () => void;
  accountToEdit?: Account | null;
  onSuccess: () => void;
}

export const AccountModal: React.FC<AccountModalProps> = ({
  isOpen,
  onClose,
  accountToEdit,
  onSuccess,
}) => {
  const [name, setName] = useState('');
  const [type, setType] = useState<AccountType>('bank');
  const [balanceStr, setBalanceStr] = useState('0.00');
  const [creditLimitStr, setCreditLimitStr] = useState('');
  const [billingDayStr, setBillingDayStr] = useState('');
  const [paymentDueDayStr, setPaymentDueDayStr] = useState('');
  const [hasEditedAvailable, setHasEditedAvailable] = useState(false);
  const [accountNumber, setAccountNumber] = useState('');
  const [targetAmountStr, setTargetAmountStr] = useState('');
  const [icon, setIcon] = useState('account_balance');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const availableIcons = [
    { name: 'account_balance', label: 'Banco' },
    { name: 'savings', label: 'Ahorro' },
    { name: 'wallet', label: 'Billetera' },
    { name: 'credit_card', label: 'Tarjeta' },
    { name: 'payments', label: 'Efectivo' },
  ];

  const [prevIsOpen, setPrevIsOpen] = useState<boolean | null>(null);
  const [prevAccountId, setPrevAccountId] = useState<string | null | undefined>(undefined);
  const accountId = accountToEdit?.id ?? null;

  // Al abrir el modal o cambiar de cuenta se reinicia el formulario durante el render.
  if (isOpen !== prevIsOpen || accountId !== prevAccountId) {
    setPrevIsOpen(isOpen);
    setPrevAccountId(accountId);

    if (isOpen) {
      if (accountToEdit) {
        setName(accountToEdit.name);
        setType(accountToEdit.type);
        setBalanceStr(Number(accountToEdit.current_balance).toFixed(2));
        setCreditLimitStr(
          accountToEdit.credit_limit !== null && accountToEdit.credit_limit !== undefined
            ? Number(accountToEdit.credit_limit).toFixed(2)
            : accountToEdit.type === 'credit'
              ? Math.max(Number(accountToEdit.initial_balance), Number(accountToEdit.current_balance)).toFixed(2)
              : ''
        );
        setBillingDayStr(
          accountToEdit.billing_day !== null && accountToEdit.billing_day !== undefined
            ? String(accountToEdit.billing_day)
            : ''
        );
        setPaymentDueDayStr(
          accountToEdit.payment_due_day !== null && accountToEdit.payment_due_day !== undefined
            ? String(accountToEdit.payment_due_day)
            : ''
        );
        setHasEditedAvailable(true);
        setAccountNumber(accountToEdit.account_number_masked || '');
        setTargetAmountStr(
          accountToEdit.target_amount !== null && accountToEdit.target_amount !== undefined
            ? Number(accountToEdit.target_amount).toFixed(2)
            : ''
        );
        setIcon(accountToEdit.icon || 'account_balance');
      } else {
        setName('');
        setType('bank');
        setBalanceStr('0.00');
        setCreditLimitStr('');
        setBillingDayStr('');
        setPaymentDueDayStr('');
        setHasEditedAvailable(false);
        setAccountNumber('');
        setTargetAmountStr('');
        setIcon('account_balance');
      }
      setErrorMessage(null);
    }
  }

  if (!isOpen) return null;

  const handleTypeChange = (newType: AccountType) => {
    setType(newType);
    const defaultIcons: Record<AccountType, string> = {
      bank: 'account_balance',
      debit: 'credit_card',
      savings: 'savings',
      cash: 'payments',
      credit: 'credit_card',
    };
    setIcon(defaultIcons[newType]);
    if (newType === 'credit' && !accountToEdit && !hasEditedAvailable) {
      setBalanceStr(creditLimitStr || '0.00');
    }
  };

  const config = {
    bank: {
      namePlaceholder: 'Ej. Banco Pichincha, BBVA, Santander...',
      balanceLabel: accountToEdit ? 'Saldo actual ($)' : 'Saldo inicial ($)',
      balanceSub: accountToEdit ? 'Ajusta el saldo real' : 'Monto de apertura',
      showTarget: false,
      showDigits: true,
      digitsLabel: 'Últimos dígitos o N° de cuenta (opcional)',
      digitsPlaceholder: '•••• 4821',
    },
    debit: {
      namePlaceholder: 'Ej. Débito Pichincha, Visa Débito...',
      balanceLabel: accountToEdit ? 'Saldo actual ($)' : 'Saldo inicial ($)',
      balanceSub: accountToEdit ? 'Dinero real disponible' : 'Monto de apertura',
      showTarget: false,
      showDigits: true,
      digitsLabel: 'Últimos 4 dígitos de la tarjeta (opcional)',
      digitsPlaceholder: '•••• 4821',
    },
    savings: {
      namePlaceholder: 'Ej. Fondo de Emergencia, Ahorro Vacaciones...',
      balanceLabel: accountToEdit ? 'Saldo actual ahorrado ($)' : 'Saldo inicial ($)',
      balanceSub: accountToEdit ? 'Monto actual en el fondo' : 'Monto de apertura',
      showTarget: true,
      showDigits: true,
      digitsLabel: 'N° de cuenta o referencia (opcional)',
      digitsPlaceholder: '•••• 9021',
    },
    cash: {
      namePlaceholder: 'Ej. Billetera personal, Efectivo en casa, Caja chica...',
      balanceLabel: accountToEdit ? 'Efectivo actual ($)' : 'Efectivo inicial ($)',
      balanceSub: accountToEdit ? 'Dinero disponible en mano' : 'Monto inicial en efectivo',
      showTarget: false,
      showDigits: false,
      digitsLabel: '',
      digitsPlaceholder: '',
    },
    credit: {
      namePlaceholder: 'Ej. Visa Platinum, Mastercard Black...',
      balanceLabel: 'Cupo disponible actual ($)',
      balanceSub: 'Lo que te sobra para gastar',
      showTarget: false,
      showDigits: true,
      digitsLabel: 'Últimos 4 dígitos de la tarjeta (opcional)',
      digitsPlaceholder: '•••• 1234',
    },
  }[type];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setErrorMessage('Por favor ingresa un nombre para la cuenta');
      return;
    }

    const numericBalance = parseFloat(balanceStr);
    if (isNaN(numericBalance)) {
      setErrorMessage('Ingresa un saldo numérico válido');
      return;
    }

    let creditLimit: number | null = null;
    let billingDay: number | null = null;
    let paymentDueDay: number | null = null;

    if (type === 'credit') {
      const parsedLimit = parseFloat(creditLimitStr);
      if (isNaN(parsedLimit) || parsedLimit <= 0) {
        setErrorMessage('Ingresa un cupo o límite de crédito válido mayor a 0');
        return;
      }
      if (numericBalance < 0) {
        setErrorMessage('El cupo disponible no puede ser negativo');
        return;
      }
      if (numericBalance > parsedLimit) {
        setErrorMessage('El cupo disponible no puede superar el límite de crédito');
        return;
      }
      creditLimit = parsedLimit;

      if (billingDayStr.trim() !== '') {
        const parsedBilling = Number(billingDayStr);
        if (!Number.isInteger(parsedBilling) || parsedBilling < 1 || parsedBilling > 31) {
          setErrorMessage('El día de corte debe estar entre 1 y 31');
          return;
        }
        billingDay = parsedBilling;
      }

      if (paymentDueDayStr.trim() !== '') {
        const parsedDue = Number(paymentDueDayStr);
        if (!Number.isInteger(parsedDue) || parsedDue < 1 || parsedDue > 31) {
          setErrorMessage('El día de pago debe estar entre 1 y 31');
          return;
        }
        paymentDueDay = parsedDue;
      }
    }

    const numericTarget =
      type === 'savings' && targetAmountStr.trim() !== ''
        ? parseFloat(targetAmountStr)
        : null;

    if (numericTarget !== null && (isNaN(numericTarget) || numericTarget < 0)) {
      setErrorMessage('Ingresa una meta de ahorro válida');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    const cleanAccountNumber = type === 'cash' ? null : (accountNumber.trim() || null);

    try {
      if (accountToEdit) {
        const updatePayload: Partial<Account> = {
          name: name.trim(),
          type,
          current_balance: numericBalance,
          account_number_masked: cleanAccountNumber,
          target_amount: numericTarget,
          icon,
        };
        if (type === 'credit') {
          updatePayload.credit_limit = creditLimit;
          updatePayload.billing_day = billingDay;
          updatePayload.payment_due_day = paymentDueDay;
        } else if (accountToEdit.type === 'credit') {
          updatePayload.credit_limit = null;
          updatePayload.billing_day = null;
          updatePayload.payment_due_day = null;
        }

        // Actualizar saldo actual y meta de ahorro en Supabase
        await financeService.updateAccount(accountToEdit.id, updatePayload);
      } else {
        const createPayload: Omit<Account, 'id' | 'user_id' | 'created_at' | 'updated_at'> = {
          name: name.trim(),
          type,
          initial_balance: type === 'credit' && creditLimit !== null ? creditLimit : numericBalance,
          current_balance: numericBalance,
          account_number_masked: cleanAccountNumber,
          target_amount: numericTarget,
          color: null,
          icon,
          is_active: true,
        };
        if (type === 'credit') {
          createPayload.credit_limit = creditLimit;
          createPayload.billing_day = billingDay;
          createPayload.payment_due_day = paymentDueDay;
        }

        // Crear cuenta nueva con saldo inicial y meta
        await financeService.createAccount(createPayload);
      }

      onSuccess();
      onClose();
    } catch (err: unknown) {
      if (err instanceof Error) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Ocurrió un error al guardar la cuenta.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-end bg-black/35 backdrop-blur-sm pointer-events-auto">
      <div className="bg-surface rounded-t-[32px] shadow-2xl border-t border-ink/5 overflow-hidden px-5 pt-3 pb-8 flex flex-col gap-3 max-w-md mx-auto w-full max-h-[92vh] overflow-y-auto">
        {/* Píldora de arrastre */}
        <div className="w-9 h-1 bg-ink/20 rounded-full mx-auto mb-1"></div>

        {/* Encabezado */}
        <div className="flex items-center justify-between border-b border-ink/[0.04] pb-2">
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-surface-muted flex items-center justify-center text-muted hover:bg-ink/10 transition active:scale-95 cursor-pointer"
            type="button"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
          <h2 className="text-[15px] font-semibold text-ink">
            {accountToEdit ? 'Editar cuenta' : 'Nueva cuenta'}
          </h2>
          <div className="w-8"></div>
        </div>

        {errorMessage && (
          <div className="p-2.5 bg-red-50 text-red-600 rounded-xl text-xs text-center">{errorMessage}</div>
        )}

        {/* Formulario */}
        <form onSubmit={handleSubmit} className="space-y-3.5 pt-1 text-xs">
          {/* Nombre de la Cuenta */}
          <div>
            <label className="block text-xs font-medium text-muted mb-1">
              Nombre de la cuenta
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={config.namePlaceholder}
              className="w-full h-11 px-3.5 bg-canvas border border-ink/[0.06] rounded-xl text-sm text-ink focus:outline-none focus:border-ink"
            />
          </div>

          {/* Tipo de Cuenta */}
          <div>
            <label className="block text-xs font-medium text-muted mb-1">
              Tipo de cuenta
            </label>
            <div className="grid grid-cols-5 gap-1 bg-canvas p-1 rounded-2xl border border-ink/[0.05]">
              {(['bank', 'debit', 'credit', 'savings', 'cash'] as AccountType[]).map((t) => {
                const labels: Record<AccountType, string> = {
                  bank: 'Banco',
                  debit: 'Débito',
                  credit: 'Crédito',
                  savings: 'Ahorro',
                  cash: 'Efectivo',
                };
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => handleTypeChange(t)}
                    className={`py-2 px-1 rounded-xl font-medium text-[11px] transition cursor-pointer ${
                      type === t ? 'bg-surface text-ink shadow-sm font-semibold' : 'text-muted'
                    }`}
                  >
                    {labels[t]}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Cupo / Límite de Crédito (Solo para Tarjeta de Crédito) */}
          {type === 'credit' && (
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-medium text-muted">
                  Cupo / límite total ($)
                </label>
              </div>
              <input
                type="number"
                step="0.01"
                required
                value={creditLimitStr}
                onChange={(e) => {
                  const val = e.target.value;
                  setCreditLimitStr(val);
                  if (!accountToEdit && !hasEditedAvailable) {
                    setBalanceStr(val || '0.00');
                  }
                }}
                placeholder="Ej. 2000.00"
                className="w-full h-11 px-3.5 bg-canvas border border-ink/[0.06] rounded-xl text-sm text-ink font-semibold focus:outline-none focus:border-ink tabular-nums"
              />
            </div>
          )}

          {/* Saldo de la Cuenta */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-medium text-muted">
                {config.balanceLabel}
              </label>
            </div>
            <input
              type="number"
              step="0.01"
              required
              value={balanceStr}
              onChange={(e) => {
                setBalanceStr(e.target.value);
                if (type === 'credit') {
                  setHasEditedAvailable(true);
                }
              }}
              placeholder="0.00"
              className="w-full h-11 px-3.5 bg-canvas border border-ink/[0.06] rounded-xl text-sm text-ink font-semibold focus:outline-none focus:border-ink tabular-nums"
            />
          </div>

          {/* Fechas de Corte y Pago (Solo para Tarjeta de Crédito) */}
          {type === 'credit' && (
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-medium text-muted mb-1">
                  Día de corte (1-31)
                </label>
                <input
                  type="number"
                  min={1}
                  max={31}
                  value={billingDayStr}
                  onChange={(e) => setBillingDayStr(e.target.value)}
                  placeholder="Ej. 15"
                  className="w-full h-11 px-3.5 bg-canvas border border-ink/[0.06] rounded-xl text-sm text-ink font-semibold focus:outline-none focus:border-ink tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-muted mb-1">
                  Día de pago (1-31)
                </label>
                <input
                  type="number"
                  min={1}
                  max={31}
                  value={paymentDueDayStr}
                  onChange={(e) => setPaymentDueDayStr(e.target.value)}
                  placeholder="Ej. 5"
                  className="w-full h-11 px-3.5 bg-canvas border border-ink/[0.06] rounded-xl text-sm text-ink font-semibold focus:outline-none focus:border-ink tabular-nums"
                />
              </div>
            </div>
          )}

          {/* Meta de Ahorro Objetivo (Solo para cuentas de Ahorro) */}
          {config.showTarget && (
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-medium text-accent">
                  Meta de ahorro (opcional)
                </label>
              </div>
              <input
                type="number"
                step="0.01"
                value={targetAmountStr}
                onChange={(e) => setTargetAmountStr(e.target.value)}
                placeholder="Ej. 6000.00"
                className="w-full h-11 px-3.5 bg-accent-soft border border-accent/20 rounded-xl text-sm text-accent font-semibold focus:outline-none focus:border-accent tabular-nums"
              />
            </div>
          )}

          {/* Número de Cuenta / Dígitos (Oculto para Efectivo) */}
          {config.showDigits && (
            <div>
              <label className="block text-xs font-medium text-muted mb-1">
                {config.digitsLabel}
              </label>
              <input
                type="text"
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value)}
                placeholder={config.digitsPlaceholder}
                className="w-full h-11 px-3.5 bg-canvas border border-ink/[0.06] rounded-xl text-sm text-ink focus:outline-none focus:border-ink"
              />
            </div>
          )}

          {/* Selector de Icono */}
          <div>
            <label className="block text-xs font-medium text-muted mb-1">
              Icono
            </label>
            <div className="flex gap-2">
              {availableIcons.map((ic) => (
                <button
                  key={ic.name}
                  type="button"
                  onClick={() => setIcon(ic.name)}
                  className={`w-10 h-10 rounded-xl flex items-center justify-center transition border cursor-pointer ${
                    icon === ic.name
                      ? 'bg-ink text-canvas border-ink shadow-sm'
                      : 'bg-canvas text-muted border-ink/5 hover:bg-ink/10'
                  }`}
                  title={ic.label}
                >
                  <span className="material-symbols-outlined text-[20px]">{ic.name}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Botón Guardar */}
          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full h-12 bg-ink text-canvas rounded-2xl font-semibold text-sm hover:bg-ink/90 active:scale-[0.98] transition-all shadow-md shadow-black/5 flex items-center justify-center mt-3 cursor-pointer disabled:opacity-50"
          >
            {isSubmitting ? (
              <span className="inline-block w-4 h-4 border-2 border-canvas/30 border-t-canvas rounded-full animate-spin"></span>
            ) : accountToEdit ? (
              'Guardar cambios'
            ) : (
              'Crear cuenta'
            )}
          </button>
        </form>
      </div>
    </div>
  );
};