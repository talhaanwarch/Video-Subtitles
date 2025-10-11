import { useEffect } from 'react';

/**
 * Custom hook to dynamically render email addresses to prevent scraping
 * @param selector - CSS selector for the element to update (default: '[data-email-display]')
 * @param email - The email address to display (default: 'support@autovidify.com')
 * @param isMailtoLink - If true, sets both href and textContent for mailto links
 */
export const useDynamicEmail = (
  selector: string = '[data-email-display]',
  email: string = 'support@autovidify.com',
  isMailtoLink: boolean = false
) => {
  useEffect(() => {
    const element = document.querySelector(selector) as HTMLElement;
    if (element) {
      if (isMailtoLink && element.tagName === 'A') {
        const anchorElement = element as HTMLAnchorElement;
        anchorElement.href = `mailto:${email}`;
        anchorElement.textContent = email;
      } else {
        element.textContent = email;
      }
    }
  }, [selector, email, isMailtoLink]);
};
