import type { SelectOption } from '../../constants/controls'
import { useI18n } from '../../i18n'

interface SelectFieldProps<T extends string | number> {
  id: string
  value: T
  options: readonly SelectOption<T>[]
  onChange: (value: T) => void
  disabled?: boolean
}

/** 選択肢の型 T をそのまま onChange へ渡すセレクト。呼び出し側で型の絞り込みや as が要らない */
export const SelectField = <T extends string | number>({
  id,
  value,
  options,
  onChange,
  disabled,
}: SelectFieldProps<T>) => {
  const { t } = useI18n()

  return (
    <select
      id={id}
      value={String(value)}
      disabled={disabled}
      onChange={(event) => {
        const selected = options.find((option) => String(option.value) === event.target.value)
        if (selected) onChange(selected.value)
      }}
    >
      {options.map((option) => (
        <option key={option.value} value={String(option.value)}>
          {option.labelKey ? t(option.labelKey) : option.label}
        </option>
      ))}
    </select>
  )
}
