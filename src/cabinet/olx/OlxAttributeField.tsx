import { useState } from 'react'
import { Check } from 'lucide-react'
import type { OlxAttribute } from '@/api/olx-live'
import {
  Button,
  Field,
  SearchPicker,
  SearchPickerOption,
  SearchPickerOptions,
  SelectPicker,
  TextArea,
  TextInput,
} from '@/components/app'
import { useT } from '@/i18n'
import { olxLiveMessages } from './olx-live-messages'

interface AttributeFieldProps {
  attribute: OlxAttribute
  disabled: boolean
  error?: string | undefined
  onRetryMakes?: (() => void) | undefined
  value: string[]
  onChange: (value: string[]) => void
}

function MultipleAttributePicker({
  attribute,
  disabled,
  error,
  value,
  onChange,
}: AttributeFieldProps) {
  const t = useT(olxLiveMessages)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const term = query.trim().toLocaleLowerCase()
  const options = attribute.values.filter(({ label }) =>
    label.toLocaleLowerCase().includes(term),
  )
  const selectedLabels = attribute.values
    .filter(({ code }) => value.includes(code))
    .map(({ label }) => label)

  return (
    <SearchPicker
      label={attribute.label}
      showLabel
      required={attribute.required}
      disabled={disabled}
      error={error}
      hint={t('multipleHint')}
      placeholder={t('searchAttribute')}
      resultsLabel={attribute.label}
      heading={attribute.label}
      count={options.length}
      headerHidden
      searchable={attribute.values.length > 7}
      triggerLabel={selectedLabels.join(', ') || t('choose')}
      query={query}
      onQueryChange={setQuery}
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen)
        if (!nextOpen) setQuery('')
      }}
      floating
      allowEmptyQuery
    >
      {options.length === 0 ? (
        <p className="rz-caption m-0 p-3" role="status">
          {t('noResults')}
        </p>
      ) : (
        <SearchPickerOptions label={attribute.label} multiple>
          {options.map(({ code, label }) => {
            const selected = value.includes(code)
            return (
              <SearchPickerOption
                key={code}
                label={label}
                selected={selected}
                aside={
                  selected ? (
                    <Check aria-hidden className="text-app-strong size-4" />
                  ) : null
                }
                onSelect={() =>
                  onChange(
                    selected
                      ? value.filter((item) => item !== code)
                      : [...value, code],
                  )
                }
              >
                {label}
              </SearchPickerOption>
            )
          })}
        </SearchPickerOptions>
      )}
    </SearchPicker>
  )
}

export function OlxAttributeField({
  attribute,
  onRetryMakes,
  disabled,
  error,
  value,
  onChange,
}: AttributeFieldProps) {
  const t = useT(olxLiveMessages)
  // OLX accepts an array for car_brand, but the model picker is scoped to one make.
  const multiSelect = attribute.multiple && attribute.code !== 'car_brand'
  if (attribute.values.length > 0 && multiSelect)
    return (
      <MultipleAttributePicker
        attribute={attribute}
        disabled={disabled}
        error={error}
        value={value}
        onChange={onChange}
      />
    )
  if (attribute.values.length > 0)
    return (
      <SelectPicker
        label={attribute.label}
        showLabel
        required={attribute.required}
        disabled={disabled}
        error={error}
        hint={
          onRetryMakes && (
            <>
              {t('compatibilityVehicleError')}{' '}
              <Button type="button" onClick={onRetryMakes}>
                {t('retry')}
              </Button>
            </>
          )
        }
        searchable={attribute.values.length > 7}
        placeholder={t('choose')}
        value={
          attribute.code === 'car_brand' && value.length > 1
            ? ''
            : (value[0] ?? '')
        }
        onValueChange={(code) => onChange(code ? [code] : [])}
        options={[
          ...(attribute.required ? [] : [{ value: '', label: '—' }]),
          ...attribute.values.map(({ code, label }) => ({
            value: code,
            label,
          })),
        ]}
      />
    )
  const partIdentifierCopy =
    !attribute.multiple && attribute.code === 'part_num'
      ? { label: t('stockReference'), hint: t('stockReferenceHint') }
      : !attribute.multiple && attribute.code === 'part_number'
        ? {
            label: t('manufacturerPartNumber'),
            hint: t('manufacturerPartNumberHint'),
          }
        : null
  return (
    <Field
      label={partIdentifierCopy?.label ?? attribute.label}
      required={attribute.required}
      error={error}
      hint={
        partIdentifierCopy?.hint ??
        (attribute.multiple ? t('multipleTextHint') : undefined)
      }
    >
      {attribute.multiple ? (
        <TextArea
          rows={3}
          maxLength={10000}
          value={value.join('\n')}
          onChange={(event) => onChange(event.target.value.split('\n'))}
        />
      ) : (
        <TextInput
          inputMode={attribute.numeric ? 'decimal' : 'text'}
          maxLength={1000}
          value={value[0] ?? ''}
          onChange={(event) =>
            onChange(event.target.value ? [event.target.value] : [])
          }
        />
      )}
    </Field>
  )
}
