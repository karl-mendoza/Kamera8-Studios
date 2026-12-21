import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { I18nProvider } from '@/i18n/I18nProvider'
import { PlacePicker } from '@/components/contact/map/MapControls'
import { PLACES } from '@/components/contact/map/places'

it('offers every map destination and the regional overview in the fullscreen picker', async () => {
  const user = userEvent.setup()
  const onChange = vi.fn()
  render(<PlacePicker places={PLACES} value="calgary" onChange={onChange} />, { wrapper: I18nProvider })
  const picker = screen.getByRole('combobox', { name: 'Places' })
  expect(picker).toHaveValue('calgary')
  expect(within(picker).getAllByRole('option').map((option) => option.textContent))
    .toEqual(['All places', ...PLACES.map(({ name }) => name)])
  await user.selectOptions(picker, 'canmore')
  expect(onChange).toHaveBeenLastCalledWith('canmore')
  await user.selectOptions(picker, 'All places')
  expect(onChange).toHaveBeenLastCalledWith(null)
})
