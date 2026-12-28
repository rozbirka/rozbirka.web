import { defineMessageRows } from '@/i18n'

export const accessMessages = defineMessageRows({
  access: ['Доступ ChatGPT', 'ChatGPT access', 'Dostęp ChatGPT'],
  empty: [
    'ChatGPT не має доступу до ваших бізнесів.',
    'ChatGPT has no access to your businesses.',
    'ChatGPT nie ma dostępu do Twoich firm.',
  ],
  accessError: [
    'Не вдалося завантажити підключення.',
    'Could not load connections.',
    'Nie udało się wczytać połączeń.',
  ],
  permissions: ['Дозволи', 'Permissions', 'Uprawnienia'],
  read: ['Перегляд', 'View', 'Podgląd'],
  write: ['Перегляд і зміни', 'View and edit', 'Podgląd i zmiany'],
  direct: [
    'Зміни без підтверджень',
    'Changes without confirmation',
    'Zmiany bez potwierdzenia',
  ],
  expires: ['Діє до', 'Expires', 'Ważne do'],
  revoke: ['Відключити', 'Disconnect', 'Odłącz'],
  disconnect: [
    'Відключити ChatGPT?',
    'Disconnect ChatGPT?',
    'Odłączyć ChatGPT?',
  ],
  consequence: [
    'Це підключення втратить доступ до бізнесу «{name}». Для відновлення потрібно буде знову надати дозвіл.',
    'This connection will lose access to “{name}”. To reconnect, you’ll need to grant access again.',
    'To połączenie utraci dostęp do firmy „{name}”. Ponowne połączenie będzie wymagało nowej zgody.',
  ],
  revoked: [
    'Доступ ChatGPT до бізнесу «{name}» відкликано.',
    'ChatGPT access to “{name}” has been revoked.',
    'Cofnięto dostęp ChatGPT do firmy „{name}”.',
  ],
  review: ['Запит від ChatGPT', 'Request from ChatGPT', 'Prośba z ChatGPT'],
  business: ['Бізнес', 'Business', 'Firma'],
  operation: ['Дія', 'Action', 'Działanie'],
  preview: ['Параметри дії', 'Action details', 'Szczegóły działania'],
  records: [
    'Записів у запиті — {count}',
    'Records in request — {count}',
    'Liczba rekordów — {count}',
  ],
  previous: ['Назад', 'Previous', 'Wstecz'],
  next: ['Далі', 'Next', 'Dalej'],
  verified: [
    'Я звірив усі записи та параметри зміни.',
    'I checked all records and change details.',
    'Potwierdzam sprawdzenie wszystkich rekordów i parametrów zmiany.',
  ],
  incomplete: [
    'Немає повного переліку змін. Відхиліть запит і створіть новий.',
    'The full list of changes is unavailable. Decline this request and start a new one.',
    'Pełna lista zmian jest niedostępna. Odrzuć żądanie i utwórz nowe.',
  ],
  deleteAccount: [
    'ChatGPT назавжди видалить ваш акаунт Rozbirka для всіх бізнесів. Скасувати цю дію неможливо.',
    'ChatGPT will permanently delete your Rozbirka account across all businesses. This cannot be undone.',
    'ChatGPT trwale usunie Twoje konto Rozbirka we wszystkich firmach. Tej czynności nie można cofnąć.',
  ],
  deleteBusiness: [
    'ChatGPT видалить бізнес «{name}». Учасники втратять доступ до нього.',
    'ChatGPT will delete “{name}”. Members will lose access to this business.',
    'ChatGPT usunie firmę „{name}”. Jej członkowie stracą do niej dostęp.',
  ],
  instructions: [
    'Перевірте бізнес та всі параметри. Дозволяйте дію лише тоді, коли самі її запитували.',
    'Check the business and all details. Only allow an action that you requested.',
    'Sprawdź firmę i wszystkie szczegóły. Zatwierdzaj tylko zlecone przez siebie działania.',
  ],
  approve: ['Дозволити один раз', 'Allow once', 'Zezwól raz'],
  deny: ['Відхилити', 'Decline', 'Odrzuć'],
  denied: [
    'Запит відхилено.',
    'Request declined.',
    'Prośba została odrzucona.',
  ],
  approved: [
    'Дія дозволена. Поверніться в ChatGPT і повторіть той самий запит для виконання.',
    'Action authorised. Return to ChatGPT and repeat the same request to carry it out.',
    'Udzielono zgody. Wróć do ChatGPT i powtórz tę samą prośbę, aby wykonać działanie.',
  ],
  consumed: [
    'Дозвіл уже використано. Перевірте результат у Rozbirka.',
    'This approval has been used. Check the result in Rozbirka.',
    'Zgoda została już wykorzystana. Sprawdź wynik w Rozbirka.',
  ],
  expired: [
    'Час на підтвердження минув. Запросіть нову дію в ChatGPT.',
    'This request has expired. Ask ChatGPT for a new request.',
    'Czas na zatwierdzenie minął. Poproś ChatGPT o nową prośbę.',
  ],
  unavailable: [
    'Запит недоступний. Перевірте посилання й акаунт Rozbirka.',
    'Request unavailable. Check the link and your Rozbirka account.',
    'Prośba niedostępna. Sprawdź link i konto Rozbirka.',
  ],
  decisionError: [
    'Не вдалося перевірити результат. Оновіть сторінку, щоб перевірити стан запиту.',
    'Could not confirm the outcome. Reload the page to check the status.',
    'Nie udało się potwierdzić wyniku. Odśwież stronę, aby sprawdzić stan prośby.',
  ],
})
