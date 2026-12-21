import { defineMessageRows } from '@/i18n'

export const consentMessages = defineMessageRows({
  title: [
    'Підключити ChatGPT до Rozbirka?',
    'Connect ChatGPT to Rozbirka?',
    'Połączyć ChatGPT z Rozbirka?',
  ],
  business: ['Бізнес', 'Business', 'Firma'],
  account: ['Ваш акаунт', 'Your account', 'Twoje konto'],
  choose: ['Виберіть бізнес', 'Select a business', 'Wybierz firmę'],
  access: ['Доступ для ChatGPT', 'Access for ChatGPT', 'Dostęp dla ChatGPT'],
  read: ['Лише перегляд', 'Read only', 'Tylko odczyt'],
  readDetails: [
    'ChatGPT зможе читати ваш профіль і доступні вам дані бізнесу, зокрема замовлення, контакти клієнтів і фінанси.',
    'ChatGPT can read your profile and business data you have access to, including orders, customer contact details and financial records.',
    'ChatGPT uzyska odczyt profilu i danych firmy dostępnych dla Ciebie, w tym zamówień, danych kontaktowych klientów i finansów.',
  ],
  write: [
    'Перегляд і зміни',
    'Read and make changes',
    'Odczyt i wprowadzanie zmian',
  ],
  writeDetails: [
    'Додатково ChatGPT зможе змінювати дані. Платежі, видалення та зміни профілю потребують вашого підтвердження в Rozbirka.',
    'ChatGPT can also change data. Payments, deletions and profile changes require your confirmation in Rozbirka.',
    'ChatGPT może też zmieniać dane. Płatności, usuwanie danych i zmiany profilu wymagają potwierdzenia w Rozbirka.',
  ],
  direct: [
    'Зміни без підтверджень',
    'Changes without confirmation',
    'Zmiany bez potwierdzenia',
  ],
  directDetails: [
    'ChatGPT зможе читати дані й одразу виконувати всі доступні йому дії в межах ваших прав. Rozbirka не запитає дозволу навіть для платежів, публікації оголошень чи видалення бізнесу або акаунта.',
    'ChatGPT can read data and immediately perform all actions available to it within your permissions. Rozbirka will not ask again, even for payments, publishing listings or deleting your business or account.',
    'ChatGPT może odczytywać dane i od razu wykonywać wszystkie dostępne działania w ramach Twoich uprawnień. Rozbirka nie poprosi o potwierdzenie nawet przy płatnościach, publikacji ogłoszeń czy usuwaniu firmy lub konta.',
  ],
  offline: [
    'ChatGPT зможе користуватися доступом, навіть коли Rozbirka закрита.',
    'ChatGPT can keep using this access when Rozbirka is closed.',
    'ChatGPT może korzystać z dostępu także po zamknięciu Rozbirka.',
  ],
  manage: [
    'Керувати доступом ChatGPT',
    'Manage ChatGPT access',
    'Zarządzaj dostępem ChatGPT',
  ],
  noBusiness: [
    'Для підключення потрібен активний бізнес. Створіть його або попросіть власника надати вам доступ.',
    'An active business is required. Create one or ask its owner for access.',
    'Wymagana jest aktywna firma. Utwórz ją lub poproś właściciela o dostęp.',
  ],
  invalid: [
    'Запит недійсний або термін його дії минув. Почніть підключення знову в ChatGPT.',
    'The request is invalid or expired. Start a new connection in ChatGPT.',
    'Żądanie jest nieprawidłowe lub wygasło. Rozpocznij łączenie ponownie w ChatGPT.',
  ],
  failed: [
    'Не вдалося завершити підключення. Перевірте доступ у Rozbirka й почніть знову в ChatGPT.',
    'The connection could not be completed. Check your access in Rozbirka and start again in ChatGPT.',
    'Nie udało się zakończyć łączenia. Sprawdź dostęp w Rozbirka i spróbuj ponownie w ChatGPT.',
  ],
  allow: ['Надати доступ', 'Allow access', 'Zezwól na dostęp'],
  deny: ['Відхилити', 'Decline', 'Odrzuć'],
})
