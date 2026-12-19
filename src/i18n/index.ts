import AsyncStorage from "@react-native-async-storage/async-storage";
import i18n from "i18next";
import { initReactI18next } from "react-i18next";

import am from "./locales/am/translation.json";
import en from "./locales/en/translation.json";
import or from "./locales/or/translation.json";

export const LANGUAGE_STORAGE_KEY = "app_language";

if (!i18n.isInitialized) {
  void i18n.use(initReactI18next).init({
    compatibilityJSON: "v4",
    resources: {
      en: { translation: en },
      am: { translation: am },
      or: { translation: or },
    },
    lng: "en",
    fallbackLng: "en",
    interpolation: {
      escapeValue: false,
    },
  });

  // Restore saved language from AsyncStorage
  AsyncStorage.getItem(LANGUAGE_STORAGE_KEY)
    .then((saved) => {
      if (saved && ["en", "am", "or"].includes(saved) && saved !== i18n.language) {
        return i18n.changeLanguage(saved);
      }
      return undefined;
    })
    .catch(() => {});

  // Persist every subsequent language change
  i18n.on("languageChanged", (lng) => {
    if (["en", "am", "or"].includes(lng)) {
      AsyncStorage.setItem(LANGUAGE_STORAGE_KEY, lng).catch(() => {});
    }
  });
}

export default i18n;
