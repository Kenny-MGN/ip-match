/*
 * Small cross-browser localization helper.
 * Firefox exposes browser.i18n; Chromium exposes chrome.i18n.
 * The message catalog itself is the standard WebExtensions _locales format.
 */
(() => {
  const i18nApi = globalThis.browser?.i18n ?? globalThis.chrome?.i18n;

  globalThis.i18nMessage = (key, substitutions) => {
    const message = i18nApi?.getMessage(key, substitutions);
    return message || key;
  };

  globalThis.localizeDocument = () => {
    document.querySelectorAll("[data-i18n]").forEach(element => {
      element.textContent = globalThis.i18nMessage(element.dataset.i18n);
    });

    document.querySelectorAll("[data-i18n-title]").forEach(element => {
      element.title = globalThis.i18nMessage(element.dataset.i18nTitle);
    });

    document.querySelectorAll("[data-i18n-aria-label]").forEach(element => {
      element.setAttribute(
        "aria-label",
        globalThis.i18nMessage(element.dataset.i18nAriaLabel)
      );
    });

    document.querySelectorAll("[data-i18n-placeholder]").forEach(element => {
      element.placeholder = globalThis.i18nMessage(element.dataset.i18nPlaceholder);
    });

    const titleKey = document.documentElement.dataset.titleKey;
    if (titleKey) document.title = globalThis.i18nMessage(titleKey);
  };

  globalThis.localizeDocument();
})();
