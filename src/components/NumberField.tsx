import React, { useRef } from 'react';

interface NumberFieldProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type' | 'inputMode' | 'value' | 'onChange' | 'onFocus' | 'onBlur'> {
  value: string;
  onValueChange: (value: string) => void;
  decimal?: boolean;
}

export function NumberField({ value, onValueChange, decimal = false, ...inputProps }: NumberFieldProps) {
  const previous = useRef('');
  return (
    <input
      {...inputProps}
      type="text"
      inputMode={decimal ? 'decimal' : 'numeric'}
      autoComplete="off"
      value={value}
      onFocus={() => {
        previous.current = value;
        onValueChange('');
      }}
      onChange={event => onValueChange(event.target.value)}
      onBlur={event => {
        if (!event.target.value.trim()) onValueChange(previous.current);
      }}
    />
  );
}

export function readWholeNumber(value: string, min = 0, max = Number.MAX_SAFE_INTEGER): number | null {
  const text = value.trim();
  if (!/^\d+$/.test(text)) return null;
  const number = Number(text);
  return Number.isSafeInteger(number) && number >= min && number <= max ? number : null;
}

export function readMoney(value: string): number | null {
  const text = value.trim();
  if (!/^(?:\d+(?:[.,]\d{1,2})?|[.,]\d{1,2})$/.test(text)) return null;
  const amount = Number(text.replace(',', '.'));
  return Number.isFinite(amount) ? amount : null;
}
