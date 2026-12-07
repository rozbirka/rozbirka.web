import { defineMessageRows } from '@/i18n'

export const olxImportMessages = defineMessageRows({
  importTab: ['Імпорт з OLX', 'Import from OLX', 'Import z OLX'],
  importableAdverts: ['Для імпорту', 'Ready to import', 'Do importu'],
  linkedAdverts: ['Прив’язані', 'Linked', 'Powiązane'],
  noImportableAdverts: [
    'Немає оголошень для імпорту',
    'No adverts to import',
    'Brak ogłoszeń do importu',
  ],
  noLinkedAdverts: [
    'Немає прив’язаних оголошень',
    'No linked adverts',
    'Brak powiązanych ogłoszeń',
  ],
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
    'Кількість · {title}',
    'Quantity · {title}',
    'Ilość · {title}',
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
  selectedParts: ['Вибрані запчастини', 'Selected parts', 'Wybrane części'],
  priceSkipped: [
    'Ціну не перенесемо',
    'Price not carried over',
    'Cena nie zostanie przeniesiona',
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
  advertsCount: [
    {
      one: '{count} оголошення',
      few: '{count} оголошення',
      many: '{count} оголошень',
      other: '{count} оголошення',
    },
    { one: '{count} advert', other: '{count} adverts' },
    {
      one: '{count} ogłoszenie',
      few: '{count} ogłoszenia',
      many: '{count} ogłoszeń',
      other: '{count} ogłoszenia',
    },
  ],
  pickAdvert: [
    'Вибрати {title}, № {id}',
    'Select {title}, no. {id}',
    'Wybierz {title}, nr {id}',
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
  importToStock: ['Додати на склад', 'Add to inventory', 'Dodaj do magazynu'],
  back: ['Назад', 'Back', 'Wstecz'],
  quantity: ['Кількість на складі', 'Quantity in stock', 'Ilość w magazynie'],
  quantityHint: [
    'Вкажіть фактичний залишок запчастини.',
    'Enter the actual quantity in stock.',
    'Wpisz faktyczną ilość dostępną w magazynie.',
  ],
  stock: ['Склад', 'Inventory', 'Magazyn'],
  destination: [
    'Склад призначення',
    'Destination warehouse',
    'Magazyn docelowy',
  ],
  automaticWarehouse: [
    'Визначиться автоматично',
    'Assigned automatically',
    'Przypisany automatycznie',
  ],
  placement: ['Розміщення', 'Placement', 'Lokalizacja'],
  unassigned: ['Без зони', 'Unassigned', 'Bez strefy'],
  partDetails: ['Дані запчастини', 'Part details', 'Dane części'],
  partPhotos: ['Фото запчастини', 'Part photos', 'Zdjęcia części'],
  partCategory: ['Категорія', 'Category', 'Kategoria'],
  categoryUnavailable: [
    'Назва категорії недоступна',
    'Category name unavailable',
    'Nazwa kategorii jest niedostępna',
  ],
  condition: ['Стан деталі', 'Part condition', 'Stan części'],
  partType: ['Тип запчастини', 'Part type', 'Typ części'],
  oem: ['OEM-код', 'OEM code', 'Kod OEM'],
  notSpecified: [
    'Не вказано в OLX',
    'Not specified on OLX',
    'Brak danych w OLX',
  ],
  success: [
    'Запчастину імпортовано з OLX і додано на склад.',
    'The part was imported from OLX and added to inventory.',
    'Część została zaimportowana z OLX i dodana do magazynu.',
  ],
  existing: [
    'Цю запчастину вже імпортовано з OLX.',
    'This part has already been imported from OLX.',
    'Ta część została już zaimportowana z OLX.',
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
