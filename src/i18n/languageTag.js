/** The BCP 47 tag of a site language, for <html lang> and Intl. */
export const languageTag = (language) => (language === 'zh' ? 'zh-Hans' : language)

/** The way a site language is read, for <html dir>. */
export const languageDirection = (language) => (language === 'ar' ? 'rtl' : 'ltr')
