import { useEffect, useRef, useState } from 'react';

interface Props {
  value: string | number;
  onCommit: (v: string) => void;
  type?: 'text' | 'number';
  min?: number;
  invalid?: boolean;
  ariaLabel?: string;
  /** Ô nhiều dòng (chương trình PLC): Enter xuống dòng, Ctrl+Enter hoặc rời ô để ghi. */
  multiline?: boolean;
}

/** Ô nhập chỉ ghi vào dữ liệu khi nhấn Enter hoặc rời ô, để mỗi lần chỉnh chỉ là một bước hoàn tác. */
export function CommitInput({ value, onCommit, type = 'text', min, invalid, ariaLabel, multiline }: Props) {
  const [v, setV] = useState(String(value));
  const cancelled = useRef(false);
  useEffect(() => setV(String(value)), [value]);

  if (multiline) {
    return (
      <textarea
        className={`field prog${invalid ? ' invalid' : ''}`}
        rows={7}
        spellCheck={false}
        value={v}
        aria-label={ariaLabel}
        onChange={(e) => setV(e.target.value)}
        onBlur={() => {
          if (cancelled.current) {
            cancelled.current = false;
            setV(String(value));
            return;
          }
          if (v !== String(value)) onCommit(v);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) e.currentTarget.blur();
          if (e.key === 'Escape') {
            cancelled.current = true;
            e.currentTarget.blur();
          }
        }}
      />
    );
  }
  return (
    <input
      className={`field${invalid ? ' invalid' : ''}`}
      type={type}
      min={min}
      step={type === 'number' ? 'any' : undefined}
      value={v}
      aria-label={ariaLabel}
      onChange={(e) => setV(e.target.value)}
      onBlur={() => {
        if (cancelled.current) {
          cancelled.current = false;
          setV(String(value));
          return;
        }
        onCommit(v);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur();
        if (e.key === 'Escape') {
          cancelled.current = true;
          e.currentTarget.blur();
        }
      }}
    />
  );
}
