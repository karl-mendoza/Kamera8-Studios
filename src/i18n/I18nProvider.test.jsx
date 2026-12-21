import { beforeEach, describe, expect, it } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { LanguageSwitcher } from '@/components/navigation/LanguageSwitcher'
import { I18nProvider } from './I18nProvider'
import { useI18n } from './useI18n'
import { LANGUAGES, LANGUAGE_STORAGE_KEY, resources } from './locales'

function LanguageProbe() {
  const { language, t } = useI18n()
  return <p data-testid="language-probe" data-language={language}>{t('nav.home')}</p>
}

function renderSwitcher() {
  return render(
    <I18nProvider>
      <LanguageProbe />
      <LanguageSwitcher />
    </I18nProvider>,
  )
}

const trigger = () => {
  const language = screen.queryByTestId('language-probe')?.getAttribute('data-language') ?? 'en'
  return screen.getByRole('button', { name: resources[language]['language.select'] })
}

beforeEach(() => {
  localStorage.clear()
  document.documentElement.lang = 'en'
})

describe('language switcher', () => {
  it('starts in English and offers every supported language', async () => {
    const user = userEvent.setup()
    renderSwitcher()

    expect(screen.getByTestId('language-probe')).toHaveTextContent(resources.en['nav.home'])
    expect(trigger()).toHaveTextContent('EN')

    await user.click(trigger())
    expect(screen.getAllByRole('radio')).toHaveLength(LANGUAGES.length)
    for (const { short } of LANGUAGES) {
      expect(screen.getByRole('radio', { name: new RegExp(`^${short}`) })).toBeInTheDocument()
    }
  })

  it('updates all supported languages immediately and saves each choice', async () => {
    const user = userEvent.setup()
    renderSwitcher()

    for (const { code, short } of LANGUAGES) {
      await user.click(trigger())
      await user.click(screen.getByRole('radio', { name: new RegExp(`^${short}`) }))
      expect(screen.getByTestId('language-probe')).toHaveTextContent(resources[code]['nav.home'])
      expect(screen.getByTestId('language-probe')).toHaveAttribute('data-language', code)
      expect(localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe(code)
      await waitFor(() => expect(document.documentElement.lang).toBe(code === 'zh' ? 'zh-Hans' : code))
      expect(screen.queryByRole('radiogroup')).not.toBeInTheDocument()
    }
  })

  it('restores the saved language after remounting', async () => {
    const user = userEvent.setup()
    const view = renderSwitcher()
    await user.click(trigger())
    await user.click(screen.getByRole('radio', { name: /^JA/ }))
    view.unmount()

    renderSwitcher()
    expect(screen.getByTestId('language-probe')).toHaveTextContent(resources.ja['nav.home'])
    expect(screen.getByTestId('language-probe')).toHaveAttribute('data-language', 'ja')
    await waitFor(() => expect(document.documentElement.lang).toBe('ja'))
  })

  it('supports arrow-key selection and closes on an outside click', async () => {
    const user = userEvent.setup()
    renderSwitcher()

    await user.click(trigger())
    await user.keyboard('{ArrowDown}{Enter}')
    expect(screen.getByTestId('language-probe')).toHaveAttribute('data-language', 'fr')
    expect(screen.queryByRole('radiogroup')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: resources.fr['language.select'] }))
    expect(screen.getByRole('radiogroup')).toBeInTheDocument()
    await user.click(document.body)
    expect(screen.queryByRole('radiogroup')).not.toBeInTheDocument()
  })

  it('keeps locale resources aligned with English keys', () => {
    const keys = Object.keys(resources.en).sort()
    for (const [code, translations] of Object.entries(resources)) {
      expect(Object.keys(translations).sort(), `${code} locale keys`).toEqual(keys)
    }
  })
})
