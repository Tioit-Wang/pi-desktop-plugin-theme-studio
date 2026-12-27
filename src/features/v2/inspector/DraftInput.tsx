import { useEffect, useState } from "react";

import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export type DraftInputProps = {
  value: string;
  onCommit: (next: string) => void;
  ariaLabel: string;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  listId?: string;
  selectOnFocus?: boolean;
  mono?: boolean;
  title?: string;
};

/** 本地草稿输入框：失焦 / Enter 提交，Esc 还原；避免每次键入都写入撤销栈。 */
export function DraftInput({
  value,
  onCommit,
  ariaLabel,
  placeholder,
  disabled,
  className,
  listId,
  selectOnFocus,
  mono = true,
  title,
}: DraftInputProps) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  const commit = () => {
    const next = draft.trim();
    if (next !== value) onCommit(next);
    else setDraft(value);
  };
  return (
    <Input
      value={draft}
      spellCheck={false}
      aria-label={ariaLabel}
      placeholder={placeholder}
      disabled={disabled}
      list={listId}
      title={title}
      onFocus={(event) => {
        if (selectOnFocus) event.currentTarget.select();
      }}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === "Enter") {
          event.preventDefault();
          commit();
          event.currentTarget.blur();
        } else if (event.key === "Escape") {
          setDraft(value);
          event.currentTarget.blur();
        }
      }}
      className={cn(mono && "font-mono", className)}
    />
  );
}
