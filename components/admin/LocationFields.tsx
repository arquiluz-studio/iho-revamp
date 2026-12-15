'use client'

import { useEffect, useState } from 'react'
import { Controller, useWatch, type Control, type UseFormSetValue } from 'react-hook-form'
import { getLocationCities } from '@/app/admin/actions/location'
import { isCountryCode, officeLabel } from '@/config/countries'
import type { FormValues } from '@/lib/admin/form-schema'
import { AMERICAS_COUNTRIES, countryHasStates, statesOf } from '@/lib/geo/americas'
import { Dropdown } from './Dropdown'
import { FieldShell } from './ui'

const countryOptions = [...AMERICAS_COUNTRIES]
  .sort((a, b) => a.name.es.localeCompare(b.name.es, 'es'))
  .map(country => ({ value: country.code, label: country.name.es }))

export function LocationFields({
  control,
  setValue,
  disabled,
  errors,
  countryCode,
}: {
  control: Control<FormValues>
  setValue: UseFormSetValue<FormValues>
  disabled: boolean
  errors: Record<string, { message?: string } | undefined>
  countryCode: string | null
}) {
  const country = String(useWatch({ control, name: 'location_country_code' }) ?? '')
  const state = String(useWatch({ control, name: 'location_state_code' }) ?? '')
  const city = String(useWatch({ control, name: 'city' }) ?? '')
  const hasStates = countryHasStates(country)
  const waitingForState = hasStates && !state
  const [cities, setCities] = useState<{ value: string; label: string }[]>([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!country || waitingForState) {
      setCities([])
      setLoading(false)
      return
    }
    let cancelled = false
    setLoading(true)
    getLocationCities(country, state).then(rows => {
      if (!cancelled) setCities(rows)
    }).finally(() => {
      if (!cancelled) setLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [country, state, waitingForState])

  const stateOptions = statesOf(country).map(item => ({ value: item.code, label: item.name }))
  const cityOptions =
    waitingForState
      ? city ? [{ value: city, label: city }] : []
      : city && !cities.some(option => option.value === city)
        ? [{ value: city, label: city }, ...cities]
        : cities
  const office = countryCode && isCountryCode(countryCode) ? officeLabel(countryCode, 'es') : null

  return (
    <div className="space-y-4">
      {office && (
        <p className="text-sm text-zinc-800">
          <span className="text-zinc-500">Ejecutado por</span>
          <span className="ml-2 font-medium">{office}</span>
        </p>
      )}
      <div className="grid gap-4 sm:grid-cols-3">
        <FieldShell label={<>País <span className="text-red-600">*</span></>} htmlFor="location_country_code" error={errors.location_country_code?.message}>
          <Controller
            control={control}
            name="location_country_code"
            render={({ field }) => (
              <Dropdown
                id="location_country_code"
                value={String(field.value ?? '')}
                options={countryOptions}
                onChange={value => {
                  field.onChange(value)
                  setValue('location_state_code', '', { shouldDirty: true, shouldValidate: true })
                  setValue('city', '', { shouldDirty: true, shouldValidate: true })
                }}
                disabled={disabled}
              />
            )}
          />
        </FieldShell>
        {hasStates && (
          <FieldShell label="Estado o provincia" htmlFor="location_state_code" error={errors.location_state_code?.message}>
            <Controller
              control={control}
              name="location_state_code"
              render={({ field }) => (
                <Dropdown
                  id="location_state_code"
                  value={String(field.value ?? '')}
                  options={stateOptions}
                  emptyLabel="Ninguno"
                  onChange={value => {
                    field.onChange(value)
                    setValue('city', '', { shouldDirty: true, shouldValidate: true })
                  }}
                  disabled={disabled}
                />
              )}
            />
          </FieldShell>
        )}
        <FieldShell
          label="Ciudad"
          htmlFor="city"
          error={errors.city?.message}
          help={
            waitingForState
              ? 'Elige el estado o la provincia para ver las ciudades.'
              : !loading && country && cityOptions.length === 0
                ? 'Este país no tiene ciudades en la lista.'
                : undefined
          }
        >
          <Controller
            control={control}
            name="city"
            render={({ field }) => (
              <Dropdown
                id="city"
                value={String(field.value ?? '')}
                options={cityOptions}
                emptyLabel="Ninguna"
                onChange={field.onChange}
                disabled={disabled || loading || (waitingForState && !city)}
                placeholder={loading ? 'Cargando…' : 'Selecciona…'}
              />
            )}
          />
        </FieldShell>
      </div>
    </div>
  )
}
