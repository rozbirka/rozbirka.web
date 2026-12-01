import { defineMessageRows } from '@/i18n'

export const olxImportMessages = defineMessageRows({
  completeImport: ['Дозаповнити з OLX', 'Fill from OLX', 'Uzupełnij z OLX'],
  completeConfirmation: [
    'Заповнимо порожні поля у вибраних картках. Внесені дані збережуться.',
    'Fill empty fields in the selected parts. Existing values are kept.',
    'Uzupełnij puste pola w wybranych częściach. Zapisane dane pozostaną.',
  ],
  updated: ['Дозаповнено', 'Updated', 'Uzupełniono'],
  succeeded: ['Успішно', 'Succeeded', 'Zakończono pomyślnie'],
  linkRequired: [
    'Потрібна прив’язана запчастина й доступне оголошення.',
    'A linked part and an available advert are required.',
    'Wymagana jest powiązana część i dostępne ogłoszenie.',
  ],
  requestedQuantity: [
    'Кількість для імпорту',
    'Import quantity',
    'Ilość do importu',
  ],
  itemQuantity: [
    'Кількість для оголошення № {id}',
    'Quantity for advert no. {id}',
    'Ilość dla ogłoszenia nr {id}',
  ],
  batchQuantityHint: [
    'Кількість, змінена в окремому рядку, зберігається.',
    'Quantities changed in individual rows are kept.',
    'Ilości zmienione w poszczególnych wierszach zostaną zachowane.',
  ],
  retrySelected: ['Повторити вибрані', 'Retry selected', 'Ponów wybrane'],
  retryTitle: ['Повторити імпорт', 'Retry import', 'Ponów import'],
  retryConfirm: [
    'Запустити повтор для {count} вибраних оголошень із попередньою кількістю та партією приймання.',
    'Retry the {count} selected adverts using their previous quantities and intake batch.',
    'Ponów import {count} wybranych ogłoszeń z poprzednimi ilościami i partią przyjęcia.',
  ],
  retryFailed: [
    'Не вдалося запустити повтор. Спробуйте ще раз.',
    'Could not start the retry. Try again.',
    'Nie udało się ponowić importu. Spróbuj ponownie.',
  ],
  originalJob: ['Початкове завдання', 'Original job', 'Pierwotne zadanie'],
  retryUnavailable: [
    'Виберіть рядки з помилкою або ті, які черга не встигла опрацювати.',
    'Select failed or unprocessed rows.',
    'Wybierz wiersze z błędem lub nieprzetworzone.',
  ],
  pickRetryAdvert: [
    'Вибрати оголошення № {id} для повтору',
    'Select advert no. {id} for retry',
    'Wybierz ogłoszenie nr {id} do ponowienia',
  ],
  batchAction: ['Імпортувати вибрані', 'Import selected', 'Importuj wybrane'],
  batchTitle: [
    'Масовий імпорт з OLX',
    'Bulk import from OLX',
    'Import zbiorczy z OLX',
  ],
  batchConfirmation: [
    'Запустити імпорт для {count} оголошень із вибраною кількістю.',
    'Start importing {count} adverts using the selected quantities.',
    'Rozpocznij import {count} ogłoszeń z wybranymi ilościami.',
  ],
  batchQuantity: [
    'Кількість для всіх запчастин',
    'Quantity for all parts',
    'Ilość dla wszystkich części',
  ],
  batchFailed: [
    'Не вдалося запустити імпорт. Спробуйте ще раз.',
    'Could not start the import. Try again.',
    'Nie udało się rozpocząć importu. Spróbuj ponownie.',
  ],
  batchExceeded: [
    'Можна імпортувати до {limit} оголошень за раз.',
    'You can import up to {limit} adverts at a time.',
    'Można importować do {limit} ogłoszeń naraz.',
  ],
  batchLimit: [
    'Виберіть від 1 до 100 оголошень для імпорту.',
    'Select 1 to 100 adverts to import.',
    'Wybierz od 1 do 100 ogłoszeń do importu.',
  ],
  batchInProgress: [
    'Для цього акаунта імпорт уже запущено. Перейдіть до черги імпорту.',
    'An import is already running for this account. Open the import queue.',
    'Import już trwa dla tego konta. Otwórz kolejkę importu.',
  ],
  advertsNoun: ['оголошень', 'adverts', 'ogłoszeń'],
  pickAdvert: [
    'Вибрати {title}, № {id}',
    'Select {title}, no. {id}',
    'Wybierz {title}, nr {id}',
  ],
  unavailableSelection: [
    'Імпорт доступний для неприв’язаних оголошень, які активні, очікують оплати або мають обмеження розміщення.',
    'You can import unlinked adverts that are active, awaiting payment or limited.',
    'Można importować niepowiązane ogłoszenia aktywne, oczekujące na płatność lub objęte limitem.',
  ],
  queueLink: ['Черга імпорту', 'Import queue', 'Kolejka importu'],
  publicationQueue: ['Публікація', 'Publishing', 'Publikacja'],
  importQueue: ['Імпорт', 'Import', 'Import'],
  queueType: ['Тип завдання OLX', 'OLX job type', 'Typ zadania OLX'],
  emptyJobs: [
    'Завдань імпорту ще немає',
    'There are no import jobs yet',
    'Nie ma jeszcze zadań importu',
  ],
  jobsFailed: [
    'Не вдалося завантажити завдання імпорту',
    'Could not load the import jobs',
    'Nie udało się pobrać zadań importu',
  ],
  errors: ['Помилки', 'Errors', 'Błędy'],
  results: ['Результати імпорту', 'Import results', 'Wyniki importu'],
  queueSearch: ['Номер оголошення', 'Advert number', 'Numer ogłoszenia'],
  quantityColumn: ['Кількість', 'Quantity', 'Ilość'],
  background: [
    'Завдання виконується у фоні. Стан можна оновити на цій сторінці.',
    'The job runs in the background. You can refresh the status on this page.',
    'Zadanie działa w tle. Na tej stronie można odświeżyć jego stan.',
  ],
  advertColumn: ['Оголошення OLX', 'OLX advert', 'Ogłoszenie OLX'],
  partColumn: ['Запчастина', 'Part', 'Część'],
  queued: ['Поставлено в чергу', 'Queued', 'W kolejce'],
  processing: ['Завантажується', 'Importing', 'Importowanie'],
  imported: ['Імпортовано', 'Imported', 'Zaimportowano'],
  existingPart: ['Вже на складі', 'Already in stock', 'Już w magazynie'],
  failedItem: ['Помилка', 'Failed', 'Błąd'],
  unprocessed: ['Не опрацьовано', 'Unprocessed', 'Nie przetworzono'],
  rateLimit: [
    'OLX тимчасово обмежив запити. Спробуйте пізніше.',
    'OLX temporarily limited requests. Try again later.',
    'OLX tymczasowo ograniczył liczbę żądań. Spróbuj później.',
  ],
  providerUnavailable: [
    'OLX тимчасово недоступний. Спробуйте пізніше.',
    'OLX is temporarily unavailable. Try again later.',
    'OLX jest tymczasowo niedostępny. Spróbuj później.',
  ],
  advertFailed: [
    'Не вдалося імпортувати оголошення.',
    'Could not import the advert.',
    'Nie udało się zaimportować ogłoszenia.',
  ],
  accessLost: [
    'Доступ до імпорту втрачено.',
    'Import access was lost.',
    'Utracono dostęp do importu.',
  ],
  intakeMissing: [
    'Партія приймання вже недоступна.',
    'The intake batch is no longer available.',
    'Partia przyjęcia nie jest już dostępna.',
  ],
  stockLimit: [
    'Вичерпано ліміт складу за вашим тарифом.',
    'Your plan’s stock limit has been reached.',
    'Osiągnięto limit magazynu w Twoim planie.',
  ],
  title: [
    'Імпорт запчастин з OLX',
    'Import parts from OLX',
    'Import części z OLX',
  ],
  review: [
    'Імпортувати запчастини з OLX',
    'Import parts from OLX',
    'Importuj części z OLX',
  ],
  empty: [
    'У цьому акаунті OLX ще немає оголошень.',
    'This OLX account has no adverts yet.',
    'Na tym koncie OLX nie ma jeszcze ogłoszeń.',
  ],
  loadFailed: [
    'Не вдалося завантажити оголошення.',
    'Could not load the adverts.',
    'Nie udało się wczytać ogłoszeń.',
  ],
  retry: ['Спробувати ще раз', 'Try again', 'Spróbuj ponownie'],
  linked: ['Прив’язано', 'Linked', 'Powiązane'],
  create: [
    'Створити картку зі списку OLX',
    'Create a part from the advert',
    'Utwórz część z ogłoszenia',
  ],
  pairingHint: [
    'Прив’яжіть оголошення до наявної запчастини або створіть картку з оголошення.',
    'Link the advert to an existing part or create a part from it.',
    'Powiąż ogłoszenie z istniejącą częścią lub utwórz z niego część.',
  ],
  importToStock: ['Додати на склад', 'Add to inventory', 'Dodaj do magazynu'],
  back: ['Назад', 'Back', 'Wstecz'],
  quantity: ['Кількість на складі', 'Quantity in stock', 'Ilość w magazynie'],
  quantityHint: [
    'Вкажіть фактичний залишок запчастини.',
    'Enter the actual quantity in stock.',
    'Wpisz faktyczną ilość dostępną w magazynie.',
  ],
  confirmation: [
    'Картку буде прив’язано до оголошення № {id}.',
    'The part will be linked to advert No. {id}.',
    'Część zostanie powiązana z ogłoszeniem nr {id}.',
  ],
  success: [
    'Запчастину імпортовано й прив’язано до OLX.',
    'The part was imported and linked to OLX.',
    'Część została zaimportowana i powiązana z OLX.',
  ],
  existing: [
    'Це оголошення вже прив’язано до запчастини.',
    'This advert is already linked to a part.',
    'To ogłoszenie jest już powiązane z częścią.',
  ],
  alreadyUsed: [
    'Оголошення вже має прив’язку в Розбірці. Оновіть список.',
    'This advert already has a link in Rozbirka. Refresh the list.',
    'To ogłoszenie jest już powiązane w Rozbirce. Odśwież listę.',
  ],
  openPart: ['Відкрити запчастину', 'Open part', 'Otwórz część'],
  failed: [
    'Не вдалося створити запчастину. Спробуйте ще раз.',
    'Could not create the part. Try again.',
    'Nie udało się utworzyć części. Spróbuj ponownie.',
  ],
  accountChanged: [
    'Підключення OLX змінилося. Оновіть сторінку.',
    'The OLX connection changed. Refresh the page.',
    'Połączenie z OLX uległo zmianie. Odśwież stronę.',
  ],
  invalidAdvert: [
    'З цього оголошення зараз неможливо створити запчастину.',
    'A part cannot currently be created from this advert.',
    'Obecnie nie można utworzyć części z tego ogłoszenia.',
  ],
  differentCurrency: [
    'Ціну залишимо порожньою, бо валюта оголошення відрізняється від валюти складу.',
    'The price will be blank because the advert uses a different currency from inventory.',
    'Cena pozostanie pusta, ponieważ ogłoszenie ma inną walutę niż magazyn.',
  ],
  photoUnavailable: [
    'Не вдалося завантажити фото з OLX. Спробуйте ще раз.',
    'Could not download an OLX photo. Try again.',
    'Nie udało się pobrać zdjęcia z OLX. Spróbuj ponownie.',
  ],
  photoLimit: [
    'У складській картці можна зберегти до 8 фото. Перевірте фото оголошення.',
    'A stock card can hold up to 8 photos. Check the advert photos.',
    'Karta magazynowa mieści do 8 zdjęć. Sprawdź zdjęcia ogłoszenia.',
  ],
})

export type ImportMessage = keyof typeof olxImportMessages.uk

export function olxImportFailure(
  code: string | null | undefined,
  fallback: ImportMessage = 'failed',
): ImportMessage {
  switch (code) {
    case 'OLX_CONNECTION_CHANGED':
    case 'OLX_NOT_CONNECTED':
    case 'OLX_RECONNECT_REQUIRED':
      return 'accountChanged'
    case 'OLX_INVALID_ADVERT':
    case 'OLX_INVALID_IMPORT_ADVERT':
      return 'invalidAdvert'
    case 'OLX_IMPORT_LINK_REQUIRED':
      return 'linkRequired'
    case 'OLX_ADVERT_ALREADY_LINKED':
      return 'alreadyUsed'
    case 'OLX_IMPORT_PHOTO_UNAVAILABLE':
      return 'photoUnavailable'
    case 'OLX_IMPORT_PHOTO_LIMIT':
      return 'photoLimit'
    case 'OLX_IMPORT_IN_PROGRESS':
      return 'batchInProgress'
    case 'OLX_IMPORT_RETRY_INVALID':
      return 'retryUnavailable'
    case 'OLX_IMPORT_BATCH_INVALID':
      return 'batchLimit'
    case 'OLX_RATE_LIMITED':
    case 'OLX_RATE_LIMIT':
      return 'rateLimit'
    case 'OLX_UNAVAILABLE':
      return 'providerUnavailable'
    case 'OLX_IMPORT_INTAKE_MISSING':
      return 'intakeMissing'
    case 'quota_exceeded':
    case 'QUOTA_EXCEEDED':
      return 'stockLimit'
    case 'FORBIDDEN':
    case 'OLX_DISABLED':
      return 'accessLost'
    default:
      return fallback
  }
}
