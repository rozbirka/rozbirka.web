import { defineMessages } from '@/i18n'

export const olxImportMessages = defineMessages({
  uk: {
    requestedQuantity: 'Кількість для імпорту',
    itemQuantity: 'Кількість для оголошення № {id}',
    batchQuantityHint: 'Кількість, змінена в окремому рядку, зберігається.',
    retrySelected: 'Повторити вибрані',
    retryTitle: 'Повторити імпорт',
    retryConfirm:
      'Запустити повтор для {count} вибраних оголошень із попередньою кількістю та партією приймання.',
    retryFailed: 'Не вдалося запустити повтор. Спробуйте ще раз.',
    originalJob: 'Початкове завдання',
    retryUnavailable:
      'Виберіть рядки з помилкою або ті, які черга не встигла опрацювати.',
    pickRetryAdvert: 'Вибрати оголошення № {id} для повтору',
    batchAction: 'Імпортувати вибрані',
    batchTitle: 'Масовий імпорт з OLX',
    batchConfirmation:
      'Запустити імпорт для {count} оголошень із вибраною кількістю.',
    batchQuantity: 'Кількість для всіх запчастин',
    batchFailed: 'Не вдалося запустити імпорт. Спробуйте ще раз.',
    batchExceeded: 'Можна імпортувати до {limit} оголошень за раз.',
    batchLimit: 'Виберіть від 1 до 100 оголошень для імпорту.',
    batchInProgress:
      'Для цього акаунта імпорт уже запущено. Перейдіть до черги імпорту.',
    advertsNoun: 'оголошень',
    pickAdvert: 'Вибрати {title}, № {id}',
    unavailableSelection:
      'Імпорт доступний для неприв’язаних оголошень, які активні, очікують оплати або мають обмеження розміщення.',
    queueLink: 'Черга імпорту',
    publicationQueue: 'Публікація',
    importQueue: 'Імпорт',
    queueType: 'Тип завдання OLX',
    emptyJobs: 'Завдань імпорту ще немає',
    jobsFailed: 'Не вдалося завантажити завдання імпорту',
    errors: 'Помилки',
    results: 'Результати імпорту',
    queueSearch: 'Номер оголошення',
    quantityColumn: 'Кількість',
    background:
      'Завдання виконується у фоні. Стан можна оновити на цій сторінці.',
    advertColumn: 'Оголошення OLX',
    partColumn: 'Запчастина',
    queued: 'Поставлено в чергу',
    processing: 'Завантажується',
    imported: 'Імпортовано',
    existingPart: 'Вже на складі',
    failedItem: 'Помилка',
    unprocessed: 'Не опрацьовано',
    rateLimit: 'OLX тимчасово обмежив запити. Спробуйте пізніше.',
    providerUnavailable: 'OLX тимчасово недоступний. Спробуйте пізніше.',
    advertFailed: 'Не вдалося імпортувати оголошення.',
    accessLost: 'Доступ до імпорту втрачено.',
    intakeMissing: 'Партія приймання вже недоступна.',
    stockLimit: 'Вичерпано ліміт складу за вашим тарифом.',
    title: 'Імпорт запчастин з OLX',
    review: 'Імпортувати запчастини з OLX',
    empty: 'У цьому акаунті OLX ще немає оголошень.',
    loadFailed: 'Не вдалося завантажити оголошення.',
    retry: 'Спробувати ще раз',
    linked: 'Прив’язано',
    create: 'Створити картку зі списку OLX',
    pairingHint:
      'Прив’яжіть оголошення до наявної запчастини або створіть картку з оголошення.',
    importToStock: 'Додати на склад',
    back: 'Назад',
    quantity: 'Кількість на складі',
    quantityHint: 'Вкажіть фактичний залишок запчастини.',
    confirmation: 'Картку буде прив’язано до оголошення № {id}.',
    success: 'Запчастину імпортовано й прив’язано до OLX.',
    existing: 'Це оголошення вже прив’язано до запчастини.',
    alreadyUsed: 'Оголошення вже має прив’язку в Розбірці. Оновіть список.',
    openPart: 'Відкрити запчастину',
    failed: 'Не вдалося створити запчастину. Спробуйте ще раз.',
    accountChanged: 'Підключення OLX змінилося. Оновіть сторінку.',
    invalidAdvert: 'З цього оголошення зараз неможливо створити запчастину.',
    differentCurrency:
      'Ціну залишимо порожньою, бо валюта оголошення відрізняється від валюти складу.',
    photoUnavailable: 'Не вдалося завантажити фото з OLX. Спробуйте ще раз.',
    photoLimit:
      'У складській картці можна зберегти до 8 фото. Перевірте фото оголошення.',
  },
  'en-GB': {
    requestedQuantity: 'Import quantity',
    itemQuantity: 'Quantity for advert no. {id}',
    batchQuantityHint: 'Quantities changed in individual rows are kept.',
    retrySelected: 'Retry selected',
    retryTitle: 'Retry import',
    retryConfirm:
      'Retry the {count} selected adverts using their previous quantities and intake batch.',
    retryFailed: 'Could not start the retry. Try again.',
    originalJob: 'Original job',
    retryUnavailable: 'Select failed or unprocessed rows.',
    pickRetryAdvert: 'Select advert no. {id} for retry',
    batchAction: 'Import selected',
    batchTitle: 'Bulk import from OLX',
    batchConfirmation:
      'Start importing {count} adverts using the selected quantities.',
    batchQuantity: 'Quantity for all parts',
    batchFailed: 'Could not start the import. Try again.',
    batchExceeded: 'You can import up to {limit} adverts at a time.',
    batchLimit: 'Select 1 to 100 adverts to import.',
    batchInProgress:
      'An import is already running for this account. Open the import queue.',
    advertsNoun: 'adverts',
    pickAdvert: 'Select {title}, no. {id}',
    unavailableSelection:
      'You can import unlinked adverts that are active, awaiting payment or limited.',
    queueLink: 'Import queue',
    publicationQueue: 'Publishing',
    importQueue: 'Import',
    queueType: 'OLX job type',
    emptyJobs: 'There are no import jobs yet',
    jobsFailed: 'Could not load the import jobs',
    errors: 'Errors',
    results: 'Import results',
    queueSearch: 'Advert number',
    quantityColumn: 'Quantity',
    background:
      'The job runs in the background. You can refresh the status on this page.',
    advertColumn: 'OLX advert',
    partColumn: 'Part',
    queued: 'Queued',
    processing: 'Importing',
    imported: 'Imported',
    existingPart: 'Already in stock',
    failedItem: 'Failed',
    unprocessed: 'Unprocessed',
    rateLimit: 'OLX temporarily limited requests. Try again later.',
    providerUnavailable: 'OLX is temporarily unavailable. Try again later.',
    advertFailed: 'Could not import the advert.',
    accessLost: 'Import access was lost.',
    intakeMissing: 'The intake batch is no longer available.',
    stockLimit: 'Your plan’s stock limit has been reached.',
    title: 'Import parts from OLX',
    review: 'Import parts from OLX',
    empty: 'This OLX account has no adverts yet.',
    loadFailed: 'Could not load the adverts.',
    retry: 'Try again',
    linked: 'Linked',
    create: 'Create a part from the advert',
    pairingHint:
      'Link the advert to an existing part or create a part from it.',
    importToStock: 'Add to inventory',
    back: 'Back',
    quantity: 'Quantity in stock',
    quantityHint: 'Enter the actual quantity in stock.',
    confirmation: 'The part will be linked to advert No. {id}.',
    success: 'The part was imported and linked to OLX.',
    existing: 'This advert is already linked to a part.',
    alreadyUsed:
      'This advert already has a link in Rozbirka. Refresh the list.',
    openPart: 'Open part',
    failed: 'Could not create the part. Try again.',
    accountChanged: 'The OLX connection changed. Refresh the page.',
    invalidAdvert: 'A part cannot currently be created from this advert.',
    differentCurrency:
      'The price will be blank because the advert uses a different currency from inventory.',
    photoUnavailable: 'Could not download an OLX photo. Try again.',
    photoLimit:
      'A stock card can hold up to 8 photos. Check the advert photos.',
  },
  pl: {
    requestedQuantity: 'Ilość do importu',
    itemQuantity: 'Ilość dla ogłoszenia nr {id}',
    batchQuantityHint:
      'Ilości zmienione w poszczególnych wierszach zostaną zachowane.',
    retrySelected: 'Ponów wybrane',
    retryTitle: 'Ponów import',
    retryConfirm:
      'Ponów import {count} wybranych ogłoszeń z poprzednimi ilościami i partią przyjęcia.',
    retryFailed: 'Nie udało się ponowić importu. Spróbuj ponownie.',
    originalJob: 'Pierwotne zadanie',
    retryUnavailable: 'Wybierz wiersze z błędem lub nieprzetworzone.',
    pickRetryAdvert: 'Wybierz ogłoszenie nr {id} do ponowienia',
    batchAction: 'Importuj wybrane',
    batchTitle: 'Import zbiorczy z OLX',
    batchConfirmation:
      'Rozpocznij import {count} ogłoszeń z wybranymi ilościami.',
    batchQuantity: 'Ilość dla wszystkich części',
    batchFailed: 'Nie udało się rozpocząć importu. Spróbuj ponownie.',
    batchExceeded: 'Można importować do {limit} ogłoszeń naraz.',
    batchLimit: 'Wybierz od 1 do 100 ogłoszeń do importu.',
    batchInProgress: 'Import już trwa dla tego konta. Otwórz kolejkę importu.',
    advertsNoun: 'ogłoszeń',
    pickAdvert: 'Wybierz {title}, nr {id}',
    unavailableSelection:
      'Można importować niepowiązane ogłoszenia aktywne, oczekujące na płatność lub objęte limitem.',
    queueLink: 'Kolejka importu',
    publicationQueue: 'Publikacja',
    importQueue: 'Import',
    queueType: 'Typ zadania OLX',
    emptyJobs: 'Nie ma jeszcze zadań importu',
    jobsFailed: 'Nie udało się pobrać zadań importu',
    errors: 'Błędy',
    results: 'Wyniki importu',
    queueSearch: 'Numer ogłoszenia',
    quantityColumn: 'Ilość',
    background:
      'Zadanie działa w tle. Na tej stronie można odświeżyć jego stan.',
    advertColumn: 'Ogłoszenie OLX',
    partColumn: 'Część',
    queued: 'W kolejce',
    processing: 'Importowanie',
    imported: 'Zaimportowano',
    existingPart: 'Już w magazynie',
    failedItem: 'Błąd',
    unprocessed: 'Nie przetworzono',
    rateLimit: 'OLX tymczasowo ograniczył liczbę żądań. Spróbuj później.',
    providerUnavailable: 'OLX jest tymczasowo niedostępny. Spróbuj później.',
    advertFailed: 'Nie udało się zaimportować ogłoszenia.',
    accessLost: 'Utracono dostęp do importu.',
    intakeMissing: 'Partia przyjęcia nie jest już dostępna.',
    stockLimit: 'Osiągnięto limit magazynu w Twoim planie.',
    title: 'Import części z OLX',
    review: 'Importuj części z OLX',
    empty: 'Na tym koncie OLX nie ma jeszcze ogłoszeń.',
    loadFailed: 'Nie udało się wczytać ogłoszeń.',
    retry: 'Spróbuj ponownie',
    linked: 'Powiązane',
    create: 'Utwórz część z ogłoszenia',
    pairingHint:
      'Powiąż ogłoszenie z istniejącą częścią lub utwórz z niego część.',
    importToStock: 'Dodaj do magazynu',
    back: 'Wstecz',
    quantity: 'Ilość w magazynie',
    quantityHint: 'Wpisz faktyczną ilość dostępną w magazynie.',
    confirmation: 'Część zostanie powiązana z ogłoszeniem nr {id}.',
    success: 'Część została zaimportowana i powiązana z OLX.',
    existing: 'To ogłoszenie jest już powiązane z częścią.',
    alreadyUsed: 'To ogłoszenie jest już powiązane w Rozbirce. Odśwież listę.',
    openPart: 'Otwórz część',
    failed: 'Nie udało się utworzyć części. Spróbuj ponownie.',
    accountChanged: 'Połączenie z OLX uległo zmianie. Odśwież stronę.',
    invalidAdvert: 'Obecnie nie można utworzyć części z tego ogłoszenia.',
    differentCurrency:
      'Cena pozostanie pusta, ponieważ ogłoszenie ma inną walutę niż magazyn.',
    photoUnavailable: 'Nie udało się pobrać zdjęcia z OLX. Spróbuj ponownie.',
    photoLimit:
      'Karta magazynowa mieści do 8 zdjęć. Sprawdź zdjęcia ogłoszenia.',
  },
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
