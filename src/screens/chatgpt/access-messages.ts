import { defineMessages } from '@/i18n'

export const accessMessages = defineMessages({
  uk: {
    access: 'Доступ ChatGPT',
    empty: 'ChatGPT не має доступу до ваших бізнесів.',
    accessError: 'Не вдалося завантажити підключення.',
    permissions: 'Дозволи',
    read: 'Перегляд',
    write: 'Перегляд і зміни',
    direct: 'Зміни без підтверджень',
    expires: 'Діє до',
    revoke: 'Відключити',
    disconnect: 'Відключити ChatGPT?',
    consequence:
      'Це підключення втратить доступ до бізнесу «{name}». Для відновлення потрібно буде знову надати дозвіл.',
    revoked: 'Доступ ChatGPT до бізнесу «{name}» відкликано.',
    review: 'Запит від ChatGPT',
    business: 'Бізнес',
    operation: 'Дія',
    preview: 'Параметри дії',
    records: 'Записів у запиті — {count}',
    previous: 'Назад',
    next: 'Далі',
    verified: 'Я звірив усі записи та параметри зміни.',
    incomplete:
      'Немає повного переліку змін. Відхиліть запит і створіть новий.',
    deleteAccount:
      'ChatGPT назавжди видалить ваш акаунт Rozbirka для всіх бізнесів. Скасувати цю дію неможливо.',
    deleteBusiness:
      'ChatGPT видалить бізнес «{name}». Учасники втратять доступ до нього.',
    instructions:
      'Перевірте бізнес та всі параметри. Дозволяйте дію лише тоді, коли самі її запитували.',
    approve: 'Дозволити один раз',
    deny: 'Відхилити',
    denied: 'Запит відхилено.',
    approved:
      'Дія дозволена. Поверніться в ChatGPT і повторіть той самий запит для виконання.',
    consumed: 'Дозвіл уже використано. Перевірте результат у Rozbirka.',
    expired: 'Час на підтвердження минув. Запросіть нову дію в ChatGPT.',
    unavailable: 'Запит недоступний. Перевірте посилання й акаунт Rozbirka.',
    decisionError:
      'Не вдалося перевірити результат. Оновіть сторінку, щоб перевірити стан запиту.',
  },
  'en-GB': {
    access: 'ChatGPT access',
    empty: 'ChatGPT has no access to your businesses.',
    accessError: 'Could not load connections.',
    permissions: 'Permissions',
    read: 'View',
    write: 'View and edit',
    direct: 'Changes without confirmation',
    expires: 'Expires',
    revoke: 'Disconnect',
    disconnect: 'Disconnect ChatGPT?',
    consequence:
      'This connection will lose access to “{name}”. To reconnect, you’ll need to grant access again.',
    revoked: 'ChatGPT access to “{name}” has been revoked.',
    review: 'Request from ChatGPT',
    business: 'Business',
    operation: 'Action',
    preview: 'Action details',
    records: 'Records in request — {count}',
    previous: 'Previous',
    next: 'Next',
    verified: 'I checked all records and change details.',
    incomplete:
      'The full list of changes is unavailable. Decline this request and start a new one.',
    deleteAccount:
      'ChatGPT will permanently delete your Rozbirka account across all businesses. This cannot be undone.',
    deleteBusiness:
      'ChatGPT will delete “{name}”. Members will lose access to this business.',
    instructions:
      'Check the business and all details. Only allow an action that you requested.',
    approve: 'Allow once',
    deny: 'Decline',
    denied: 'Request declined.',
    approved:
      'Action authorised. Return to ChatGPT and repeat the same request to carry it out.',
    consumed: 'This approval has been used. Check the result in Rozbirka.',
    expired: 'This request has expired. Ask ChatGPT for a new request.',
    unavailable:
      'Request unavailable. Check the link and your Rozbirka account.',
    decisionError:
      'Could not confirm the outcome. Reload the page to check the status.',
  },
  pl: {
    access: 'Dostęp ChatGPT',
    empty: 'ChatGPT nie ma dostępu do Twoich firm.',
    accessError: 'Nie udało się wczytać połączeń.',
    permissions: 'Uprawnienia',
    read: 'Podgląd',
    write: 'Podgląd i zmiany',
    direct: 'Zmiany bez potwierdzenia',
    expires: 'Ważne do',
    revoke: 'Odłącz',
    disconnect: 'Odłączyć ChatGPT?',
    consequence:
      'To połączenie utraci dostęp do firmy „{name}”. Ponowne połączenie będzie wymagało nowej zgody.',
    revoked: 'Cofnięto dostęp ChatGPT do firmy „{name}”.',
    review: 'Prośba z ChatGPT',
    business: 'Firma',
    operation: 'Działanie',
    preview: 'Szczegóły działania',
    records: 'Liczba rekordów — {count}',
    previous: 'Wstecz',
    next: 'Dalej',
    verified:
      'Potwierdzam sprawdzenie wszystkich rekordów i parametrów zmiany.',
    incomplete:
      'Pełna lista zmian jest niedostępna. Odrzuć żądanie i utwórz nowe.',
    deleteAccount:
      'ChatGPT trwale usunie Twoje konto Rozbirka we wszystkich firmach. Tej czynności nie można cofnąć.',
    deleteBusiness:
      'ChatGPT usunie firmę „{name}”. Jej członkowie stracą do niej dostęp.',
    instructions:
      'Sprawdź firmę i wszystkie szczegóły. Zatwierdzaj tylko zlecone przez siebie działania.',
    approve: 'Zezwól raz',
    deny: 'Odrzuć',
    denied: 'Prośba została odrzucona.',
    approved:
      'Udzielono zgody. Wróć do ChatGPT i powtórz tę samą prośbę, aby wykonać działanie.',
    consumed: 'Zgoda została już wykorzystana. Sprawdź wynik w Rozbirka.',
    expired: 'Czas na zatwierdzenie minął. Poproś ChatGPT o nową prośbę.',
    unavailable: 'Prośba niedostępna. Sprawdź link i konto Rozbirka.',
    decisionError:
      'Nie udało się potwierdzić wyniku. Odśwież stronę, aby sprawdzić stan prośby.',
  },
})
