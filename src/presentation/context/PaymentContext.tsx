import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { AppState, type AppStateStatus } from 'react-native';

import {
  calculateMonthlySummary,
  filterPayments,
  getCurrentYearMonth,
  getToggledStatus,
  isSameYearMonth,
  shiftYearMonth,
  toIsoDate,
  type IsoDate,
  type MonthlySummary,
  type Payment,
  type PaymentChanges,
  type PaymentInput,
  type PaymentStatusFilter,
  type YearMonth,
} from '../../domain/entities/Payment';
import { PaymentNotFoundError, type IPaymentRepository } from '../../domain/repositories/IPaymentRepository';
import { getErrorMessage } from '../utils/errors';

export type LoadStatus = 'idle' | 'loading' | 'success' | 'error';

export interface PaymentState {
  readonly payments: ReadonlyArray<Payment>;
  readonly loadStatus: LoadStatus;
  readonly loadError: string | null;
  readonly selectedMonth: YearMonth;
  readonly statusFilter: PaymentStatusFilter;
}

export interface PaymentStateContextValue extends PaymentState {
  readonly today: IsoDate;
  readonly visiblePayments: ReadonlyArray<Payment>;
  readonly summary: MonthlySummary;
}

export interface PaymentActionsContextValue {
  readonly reload: () => Promise<void>;
  readonly addPayment: (input: PaymentInput) => Promise<Payment>;
  readonly updatePayment: (id: string, changes: PaymentChanges) => Promise<Payment>;
  readonly deletePayment: (id: string) => Promise<void>;
  readonly deletePayments: (ids: ReadonlyArray<string>) => Promise<void>;
  readonly clearPayments: () => Promise<void>;
  readonly restorePayments: (payments: ReadonlyArray<Payment>) => Promise<ReadonlyArray<Payment>>;
  readonly togglePaymentStatus: (payment: Payment) => Promise<Payment>;
  readonly selectMonth: (month: YearMonth) => void;
  readonly shiftMonth: (delta: number) => void;
  readonly setStatusFilter: (filter: PaymentStatusFilter) => void;
  /** Ay ve filtre seçimini başlangıç durumuna döndürür. */
  readonly resetView: () => void;
}

export interface PaymentProviderProps {
  readonly repository: IPaymentRepository;
  readonly children: ReactNode;
}

type PaymentAction =
  | { readonly type: 'LOAD_REQUESTED' }
  | { readonly type: 'LOAD_SUCCEEDED'; readonly payments: ReadonlyArray<Payment> }
  | { readonly type: 'LOAD_FAILED'; readonly message: string }
  | { readonly type: 'PAYMENTS_SAVED'; readonly payments: ReadonlyArray<Payment> }
  | { readonly type: 'PAYMENTS_REMOVED'; readonly ids: ReadonlyArray<string> }
  | { readonly type: 'PAYMENTS_CLEARED' }
  | { readonly type: 'VIEW_RESET' }
  | { readonly type: 'MONTH_SELECTED'; readonly month: YearMonth }
  | { readonly type: 'MONTH_SHIFTED'; readonly delta: number }
  | { readonly type: 'STATUS_FILTER_CHANGED'; readonly filter: PaymentStatusFilter };

const createInitialState = (): PaymentState => ({
  payments: [],
  loadStatus: 'idle',
  loadError: null,
  selectedMonth: getCurrentYearMonth(),
  statusFilter: 'ALL',
});

function assertNever(value: never): never {
  throw new Error(`Unhandled action: ${JSON.stringify(value)}`);
}

function paymentReducer(state: PaymentState, action: PaymentAction): PaymentState {
  switch (action.type) {
    case 'LOAD_REQUESTED':
      return { ...state, loadStatus: 'loading', loadError: null };
    case 'LOAD_SUCCEEDED':
      return { ...state, payments: action.payments, loadStatus: 'success', loadError: null };
    case 'LOAD_FAILED':
      return { ...state, loadStatus: 'error', loadError: action.message };
    case 'PAYMENTS_SAVED': {
      if (action.payments.length === 0) return state;
      const savedById = new Map(action.payments.map((payment) => [payment.id, payment]));
      const updated = state.payments.map((payment) => savedById.get(payment.id) ?? payment);
      const existingIds = new Set(state.payments.map((payment) => payment.id));
      const added = action.payments.filter((payment) => !existingIds.has(payment.id));
      return { ...state, payments: [...updated, ...added] };
    }
    case 'PAYMENTS_REMOVED': {
      const removed = new Set(action.ids);
      return { ...state, payments: state.payments.filter((payment) => !removed.has(payment.id)) };
    }
    case 'PAYMENTS_CLEARED':
      return { ...state, payments: [] };
    case 'VIEW_RESET':
      return { ...state, selectedMonth: getCurrentYearMonth(), statusFilter: 'ALL' };
    case 'MONTH_SELECTED':
      return isSameYearMonth(state.selectedMonth, action.month)
        ? state
        : { ...state, selectedMonth: action.month };
    case 'MONTH_SHIFTED':
      return action.delta === 0
        ? state
        : { ...state, selectedMonth: shiftYearMonth(state.selectedMonth, action.delta) };
    case 'STATUS_FILTER_CHANGED':
      return state.statusFilter === action.filter ? state : { ...state, statusFilter: action.filter };
    default:
      return assertNever(action);
  }
}

function useToday(): IsoDate {
  const [today, setToday] = useState<IsoDate>(() => toIsoDate(new Date()));

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (status: AppStateStatus) => {
      if (status === 'active') setToday(toIsoDate(new Date()));
    });
    return () => subscription.remove();
  }, []);

  return today;
}

const PaymentStateContext = createContext<PaymentStateContextValue | null>(null);
const PaymentActionsContext = createContext<PaymentActionsContextValue | null>(null);

PaymentStateContext.displayName = 'PaymentStateContext';
PaymentActionsContext.displayName = 'PaymentActionsContext';

export function PaymentProvider({ repository, children }: PaymentProviderProps): React.JSX.Element {
  const [state, dispatch] = useReducer(paymentReducer, undefined, createInitialState);
  const today = useToday();
  const isMountedRef = useRef(false);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const safeDispatch = useCallback((action: PaymentAction) => {
    if (isMountedRef.current) dispatch(action);
  }, []);

  const reload = useCallback(async (): Promise<void> => {
    safeDispatch({ type: 'LOAD_REQUESTED' });
    try {
      const payments = await repository.getAll();
      safeDispatch({ type: 'LOAD_SUCCEEDED', payments });
    } catch (error) {
      safeDispatch({ type: 'LOAD_FAILED', message: getErrorMessage(error) });
    }
  }, [repository, safeDispatch]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const addPayment = useCallback(
    async (input: PaymentInput): Promise<Payment> => {
      const payment = await repository.create(input);
      safeDispatch({ type: 'PAYMENTS_SAVED', payments: [payment] });
      return payment;
    },
    [repository, safeDispatch],
  );

  const updatePayment = useCallback(
    async (id: string, changes: PaymentChanges): Promise<Payment> => {
      try {
        const payment = await repository.update(id, changes);
        safeDispatch({ type: 'PAYMENTS_SAVED', payments: [payment] });
        return payment;
      } catch (error) {
        if (error instanceof PaymentNotFoundError) safeDispatch({ type: 'PAYMENTS_REMOVED', ids: [id] });
        throw error;
      }
    },
    [repository, safeDispatch],
  );

  const deletePayment = useCallback(
    async (id: string): Promise<void> => {
      await repository.delete(id);
      safeDispatch({ type: 'PAYMENTS_REMOVED', ids: [id] });
    },
    [repository, safeDispatch],
  );

  const deletePayments = useCallback(
    async (ids: ReadonlyArray<string>): Promise<void> => {
      await repository.deleteMany(ids);
      safeDispatch({ type: 'PAYMENTS_REMOVED', ids });
    },
    [repository, safeDispatch],
  );

  const clearPayments = useCallback(async (): Promise<void> => {
    await repository.clear();
    safeDispatch({ type: 'PAYMENTS_CLEARED' });
  }, [repository, safeDispatch]);

  const restorePayments = useCallback(
    async (payments: ReadonlyArray<Payment>): Promise<ReadonlyArray<Payment>> => {
      const restored = await repository.restore(payments);
      safeDispatch({ type: 'PAYMENTS_SAVED', payments: restored });
      return restored;
    },
    [repository, safeDispatch],
  );

  const togglePaymentStatus = useCallback(
    (payment: Payment): Promise<Payment> =>
      updatePayment(payment.id, { status: getToggledStatus(payment.status) }),
    [updatePayment],
  );

  const selectMonth = useCallback((month: YearMonth) => {
    dispatch({ type: 'MONTH_SELECTED', month });
  }, []);

  const shiftMonth = useCallback((delta: number) => {
    dispatch({ type: 'MONTH_SHIFTED', delta });
  }, []);

  const setStatusFilter = useCallback((filter: PaymentStatusFilter) => {
    dispatch({ type: 'STATUS_FILTER_CHANGED', filter });
  }, []);

  const resetView = useCallback(() => {
    dispatch({ type: 'VIEW_RESET' });
  }, []);

  const visiblePayments = useMemo(
    () => filterPayments(state.payments, { month: state.selectedMonth, status: state.statusFilter }),
    [state.payments, state.selectedMonth, state.statusFilter],
  );

  const summary = useMemo(
    () => calculateMonthlySummary(state.payments, state.selectedMonth, today),
    [state.payments, state.selectedMonth, today],
  );

  const stateValue = useMemo<PaymentStateContextValue>(
    () => ({ ...state, today, visiblePayments, summary }),
    [state, today, visiblePayments, summary],
  );

  const actionsValue = useMemo<PaymentActionsContextValue>(
    () => ({
      reload,
      addPayment,
      updatePayment,
      deletePayment,
      deletePayments,
      clearPayments,
      restorePayments,
      togglePaymentStatus,
      selectMonth,
      shiftMonth,
      setStatusFilter,
      resetView,
    }),
    [
      reload,
      addPayment,
      updatePayment,
      deletePayment,
      deletePayments,
      clearPayments,
      restorePayments,
      togglePaymentStatus,
      selectMonth,
      shiftMonth,
      setStatusFilter,
      resetView,
    ],
  );

  return (
    <PaymentActionsContext.Provider value={actionsValue}>
      <PaymentStateContext.Provider value={stateValue}>{children}</PaymentStateContext.Provider>
    </PaymentActionsContext.Provider>
  );
}

export function usePaymentState(): PaymentStateContextValue {
  const value = useContext(PaymentStateContext);
  if (value === null) throw new Error('usePaymentState must be used within a PaymentProvider.');
  return value;
}

export function usePaymentActions(): PaymentActionsContextValue {
  const value = useContext(PaymentActionsContext);
  if (value === null) throw new Error('usePaymentActions must be used within a PaymentProvider.');
  return value;
}
