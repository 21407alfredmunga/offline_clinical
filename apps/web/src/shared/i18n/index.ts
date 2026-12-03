import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import en from './en.json'

void i18n.use(initReactI18next).init({
  lng: 'en',
  fallbackLng: 'en',
  resources: { en: { translation: en } },
  returnNull: false,
  interpolation: { escapeValue: false }, // React escapes
})

export default i18n
