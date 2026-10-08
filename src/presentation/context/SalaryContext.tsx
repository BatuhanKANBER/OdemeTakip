import React, { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import type { MinorUnits } from '../../domain/entities/Payment';
import type { Salary } from '../../domain/entities/Salary';
import type { ISalaryRepository } from '../../domain/repositories/ISalaryRepository';
import { useIsMountedRef } from '../hooks/useIsMountedRef';
import type { LoadStatus } from './PaymentContext';

export interface SalaryContextValue {
  readonly salary: Salary | null;
  readonly status: LoadStatus;
  readonly saveSalary: (monthlyAmount: MinorUnits) => Promise<Salary>;
  readonly clearSalary: () => Promise<void>;
}

export interface SalaryProviderProps {
  readonly repository: ISalaryRepository;
  readonly children: ReactNode;
}

const SalaryContext = createContext<SalaryContextValue | null>(null);
SalaryContext.displayName = 'SalaryContext';

export function SalaryProvider({ repository, children }: SalaryProviderProps): React.JSX.Element {
  const [salary, setSalary] = useState<Salary | null>(null);
  const [status, setStatus] = useState<LoadStatus>('loading');
  const isMountedRef = useIsMountedRef();

  useEffect(() => {
    repository
      .get()
      .then((stored) => {
        if (!isMountedRef.current) return;
        setSalary(stored);
        setStatus('success');
      })
      .catch(() => {
        if (isMountedRef.current) setStatus('error');
      });
  }, [repository, isMountedRef]);

  const saveSalary = useCallback(
    async (monthlyAmount: MinorUnits): Promise<Salary> => {
      const saved = await repository.save({ monthlyAmount });
      if (isMountedRef.current) {
        setSalary(saved);
        setStatus('success');
      }
      return saved;
    },
    [repository, isMountedRef],
  );

  const clearSalary = useCallback(async (): Promise<void> => {
    await repository.clear();
    if (isMountedRef.current) setSalary(null);
  }, [repository, isMountedRef]);

  const value = useMemo<SalaryContextValue>(
    () => ({ salary, status, saveSalary, clearSalary }),
    [salary, status, saveSalary, clearSalary],
  );

  return <SalaryContext.Provider value={value}>{children}</SalaryContext.Provider>;
}

export function useSalary(): SalaryContextValue {
  const value = useContext(SalaryContext);
  if (value === null) throw new Error('useSalary must be used within a SalaryProvider.');
  return value;
}
