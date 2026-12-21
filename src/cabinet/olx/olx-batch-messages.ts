import type { ApiProblem } from '@/api/contracts'
import { defineMessageRows } from '@/i18n'

export const olxBatchMessages = defineMessageRows({
  batchWaiting: [
    'Коротка пауза між запитами. Продовжимо автоматично протягом хвилини.',
    'Pausing between requests. We’ll resume automatically within a minute.',
    'Krótka przerwa między żądaniami. Wznowimy automatycznie w ciągu minuty.',
  ],
  coreLimit: [
    'Забагато запитів. Зачекайте хвилину й повторіть перевірку.',
    'Too many requests. Wait a minute and check again.',
    'Zbyt wiele żądań. Poczekaj minutę i sprawdź ponownie.',
  ],
  withdrawBatch: ['Зняти з OLX', 'Withdraw from OLX', 'Wycofaj z OLX'],
  withdrawBatchHint: [
    'Знімемо прив’язані оголошення.',
    'Withdraw the linked adverts.',
    'Wycofamy powiązane ogłoszenia.',
  ],
  excludeBatch: [
    'Виключити з публікації',
    'Exclude from publication',
    'Wyklucz z publikacji',
  ],
  excludeBatchHint: [
    'Діє для майбутніх публікацій і відновлень.',
    'Skip these parts when publishing or restoring.',
    'Pomiń przy publikacji i wznawianiu.',
  ],
  includeBatch: [
    'Повернути до публікації',
    'Include in publication',
    'Przywróć do publikacji',
  ],
  includeBatchHint: [
    'Скасуємо виключення. Публікація й відновлення окремо.',
    'Clear the exclusion. Publish or reactivate separately.',
    'Usuń wykluczenie. Opublikuj lub wznów osobno.',
  ],
  withdrawnGroup: ['Знято з OLX', 'Withdrawn from OLX', 'Wycofano z OLX'],
  excludedGroup: [
    'Виключено з публікації',
    'Excluded from publication',
    'Wykluczono z publikacji',
  ],
  includedGroup: [
    'Повернено до публікації',
    'Included in publication',
    'Przywrócono do publikacji',
  ],
  withdrawNoAdvert: [
    'Немає прив’язаного оголошення.',
    'No linked advert.',
    'Brak powiązanego ogłoszenia.',
  ],
  withdrawPending: [
    'Очікуємо підтвердження зняття. Перевірте статус у картці.',
    'Withdrawal pending. Check the part’s OLX status.',
    'Wycofanie w toku. Sprawdź status części.',
  ],
  partBusy: [
    'Цю запчастину вже опрацьовують. Спробуйте пізніше.',
    'Part in use. Try again later.',
    'Część jest w trakcie zmian. Spróbuj później.',
  ],
  retryAction: ['Повторити вибране', 'Retry selected', 'Ponów wybrane'],
  retryJob: ['Повтор', 'Retry', 'Ponowienie'],
  retrySelectPart: [
    'Вибрати для повтору · {name}',
    'Select for retry · {name}',
    'Wybierz do ponowienia · {name}',
  ],
  retryVerifyPart: [
    'Вибрати для звірки · {name}',
    'Select for verification · {name}',
    'Wybierz do sprawdzenia · {name}',
  ],
  retryTitle: [
    'Опрацювати вибрані позиції ще раз?',
    'Process the selected parts again?',
    'Przetworzyć wybrane części ponownie?',
  ],
  retryConsequence: [
    'Повторимо {count} позицій. Готові опублікуємо, невідомі результати звіримо з OLX.',
    'Retry {count} parts. Publish ready drafts and check unknown outcomes with OLX.',
    'Ponowimy {count} pozycji. Opublikujemy gotowe szkice, a niepewne wyniki sprawdzimy w OLX.',
  ],
  retryUnavailable: [
    'Виберіть доступні позиції із завершеного або зупиненого завдання.',
    'Select eligible parts from a completed or stopped job.',
    'Wybierz dostępne części z ukończonego lub zatrzymanego zadania.',
  ],
  retryMultipleMatches: [
    'Кілька збігів. Перевірте оголошення в OLX.',
    'Multiple matches. Check the adverts in OLX.',
    'Kilka wyników. Sprawdź ogłoszenia w OLX.',
  ],
  queueTab: ['Черга', 'Queue', 'Kolejka'],
  queueHistory: ['Попередні завдання', 'Previous jobs', 'Poprzednie zadania'],
  queueJobDate: ['Завдання від', 'Job from', 'Zadanie z'],
  queueChecked: ['Стан перевірено', 'Status checked', 'Sprawdzono stan'],
  queueProcessed: ['Опрацьовано', 'Processed', 'Przetworzono'],
  queueOfTotal: ['з {total}', 'of {total}', 'z {total}'],
  queueAll: ['Усі', 'All', 'Wszystkie'],
  queueAccepted: ['Прийнято', 'Accepted', 'Przyjęte'],
  queueRejected: ['Відхилено', 'Rejected', 'Odrzucone'],
  queueReconcile: [
    'Потрібна звірка',
    'Needs reconciliation',
    'Wymaga uzgodnienia',
  ],
  queueSearch: ['Назва або OEM', 'Name or OEM', 'Nazwa lub OEM'],
  queueStartedBy: [
    'Запустив {name}',
    'Started by {name}',
    'Uruchomił(a) {name}',
  ],
  queueAuthor: ['Запустив', 'Started by', 'Uruchomił(a)'],
  queueSending: ['Надсилається', 'Submitting', 'Wysyłanie'],
  queueProviderStatus: [
    'Статус OLX {status}',
    'OLX status {status}',
    'Status OLX {status}',
  ],
  queueRepair: ['Виправити й повторити', 'Fix and retry', 'Popraw i ponów'],
  queueRepairTitle: ['Виправити для OLX', 'Fix for OLX', 'Popraw dla OLX'],
  queueRepairSubmit: [
    'Зберегти й повторити',
    'Save and retry',
    'Zapisz i ponów',
  ],
  queueRepairFromPart: [
    'З картки запчастини',
    'From the part record',
    'Z karty części',
  ],
  queueRepairAdvert: ['Оголошення OLX', 'OLX advert', 'Ogłoszenie OLX'],
  queueRepairOpenPart: [
    'Відкрити картку',
    'Open part record',
    'Otwórz kartę części',
  ],
  queueRepairOpenSettings: [
    'Відкрити налаштування оголошень',
    'Open listing settings',
    'Otwórz ustawienia ogłoszeń',
  ],
  queueRepairHint: [
    'Виправте позначені поля й перевірте дані.',
    'Fix the marked fields and check the details.',
    'Popraw oznaczone pola i sprawdź dane.',
  ],
  queueRepairRejected: [
    'OLX відхилив оголошення',
    'OLX rejected the advert',
    'OLX odrzucił ogłoszenie',
  ],
  queueRepairQueued: [
    'Позицію додано до черги повторно.',
    'The part was added to the queue again.',
    'Część ponownie dodano do kolejki.',
  ],
  queueRepairUnavailable: [
    'Запчастина або її оголошення змінилися. Перевірте стан у картці.',
    'The part or advert changed. Check its status in the part record.',
    'Część lub ogłoszenie się zmieniły. Sprawdź stan w karcie części.',
  ],
  queueRepairChanged: [
    'Чернетка змінилася. Відкрийте шторку ще раз.',
    'The draft changed. Open the panel again.',
    'Szkic się zmienił. Otwórz panel ponownie.',
  ],
  queueStatus: ['Стан', 'Status', 'Stan'],
  queuePart: ['Деталь', 'Part', 'Część'],
  queueResult: ['Результат', 'Result', 'Wynik'],
  queueNoMatches: [
    'За цими умовами позицій немає.',
    'No matching parts.',
    'Brak pasujących części.',
  ],
  queueDate: ['Дата', 'Date', 'Data'],
  queuePositions: ['Позицій', 'Parts', 'Pozycje'],
  jobQueued: ['У черзі', 'Queued', 'W kolejce'],
  jobStopped: ['Зупинено', 'Stopped', 'Zatrzymano'],
  jobCompleted: [
    'Опрацювання завершено',
    'Processing complete',
    'Przetwarzanie zakończone',
  ],
  jobCompletedWithIssues: [
    'Завершено · потрібна увага',
    'Complete · needs attention',
    'Zakończono · wymaga uwagi',
  ],
  jobRefresh: [
    'Оновити стан завдання',
    'Refresh job status',
    'Odśwież status zadania',
  ],
  jobLoadFailed: [
    'Не вдалося завантажити завдання OLX',
    'Could not load OLX publication jobs',
    'Nie udało się wczytać zadań OLX',
  ],
  jobEmpty: [
    'Завдань з публікації ще немає.',
    'There are no publication jobs yet.',
    'Brak zadań publikacji.',
  ],
  jobEmptyHint: [
    'Тут з’являться стан і результати публікацій, які ви запустите з Розбірки.',
    'The status and results of publications started from Rozbirka will appear here.',
    'Tutaj pojawią się status i wyniki publikacji uruchomionych z Rozbirki.',
  ],
  jobContinues: [
    'Публікація триває у фоні. Щоб перечитати стан, натисніть «Оновити стан завдання».',
    'Publication runs in the background. Select Refresh job status to check its progress.',
    'Publikacja działa w tle. Wybierz Odśwież status zadania, aby sprawdzić postęp.',
  ],
  jobStarting: [
    'Зберігаємо завдання публікації…',
    'Saving the publication job…',
    'Zapisywanie zadania publikacji…',
  ],
  jobAlreadyRunning: [
    'Акаунт уже має активне завдання. Відкрийте вкладку «Черга» в розділі OLX.',
    'A job is running. Open the Queue tab in OLX.',
    'Zadanie już trwa. Otwórz kartę Kolejka w sekcji OLX.',
  ],
  jobLimit: [
    'За один запуск можна опублікувати до 100 підготовлених запчастин.',
    'You can submit up to 100 prepared parts in one job.',
    'W jednym zadaniu możesz wysłać do 100 przygotowanych części.',
  ],
  jobLimitExceeded: [
    'До публікації готово {ready}. Ліміт на завдання — {limit}. Зменште вибір і перевірте його ще раз.',
    '{ready} parts are ready. The job limit is {limit}. Narrow your selection and check again.',
    'Gotowe części: {ready}. Limit zadania to {limit}. Zmniejsz wybór i sprawdź ponownie.',
  ],
  jobStartFailed: [
    'Не вдалося підтвердити запуск. Повторіть дію або відкрийте вкладку «Черга» в розділі OLX.',
    'Could not confirm the launch. Try again or open the Queue tab in OLX.',
    'Nie udało się potwierdzić uruchomienia. Ponów próbę lub otwórz kartę Kolejka w sekcji OLX.',
  ],
  marketplaces: ['Майданчики', 'Marketplaces', 'Platformy sprzedaży'],
  assign: ['Призначити категорію…', 'Assign category…', 'Przypisz kategorię…'],
  publish: [
    'Опублікувати на майданчику…',
    'Publish on a marketplace…',
    'Opublikuj na platformie…',
  ],
  assignTitle: [
    'Категорія на майданчику',
    'Marketplace category',
    'Kategoria na platformie',
  ],
  publishTitle: [
    'Опублікувати на майданчику',
    'Publish on a marketplace',
    'Opublikuj na platformie',
  ],
  publishAction: ['Опублікувати', 'Publish', 'Opublikuj'],
  result: [
    'Результат публікації на OLX',
    'OLX publication result',
    'Wynik publikacji w OLX',
  ],
  categoryResult: [
    'Результат призначення категорії',
    'Category assignment result',
    'Wynik przypisania kategorii',
  ],
  marketplace: ['Майданчик', 'Marketplace', 'Platforma sprzedaży'],
  readiness: [
    'Готові {ready} · Очікують даних {blocked}',
    'Ready {ready} · Needs data {blocked}',
    'Gotowe {ready} · Wymagają danych {blocked}',
  ],
  reviewLoading: [
    'Перевіряємо запчастини…',
    'Checking parts…',
    'Sprawdzamy części…',
  ],
  categoryHint: [
    'Категорія OLX обирається окремо від типу деталі.',
    'The OLX category is separate from the part type.',
    'Kategorię OLX wybiera się niezależnie od typu części.',
  ],
  count: [
    'Вибрано запчастин · {count}',
    'Parts selected · {count}',
    'Wybrane części · {count}',
  ],
  assignHint: [
    'Зміна категорії скине характеристики попередньої категорії.',
    'Changing category clears the previous category attributes.',
    'Zmiana kategorii usuwa parametry poprzedniej kategorii.',
  ],
  assignAttributes: [
    'Спільні характеристики',
    'Shared attributes',
    'Wspólne parametry',
  ],
  assignAttributesHint: [
    'Заповнимо порожні поля у вибраних чернетках. Значення в тій самій категорії збережуться.',
    'We’ll fill empty fields in the selected drafts and keep existing values in the same category.',
    'Uzupełnimy puste pola w wybranych szkicach. Zachowamy wartości w tej samej kategorii.',
  ],
  assignAttributesError: [
    'Не вдалося завантажити характеристики. Категорію можна призначити окремо.',
    'Could not load attributes. You can still assign the category.',
    'Nie udało się wczytać parametrów. Nadal możesz przypisać kategorię.',
  ],
  publishHint: [
    'Готові запчастини підуть в обробку після підтвердження. Решта чекатимуть, поки ви заповните дані.',
    'Ready parts are sent for processing after confirmation. Other parts wait for the missing data.',
    'Gotowe części trafią do przetwarzania po potwierdzeniu. Pozostałe poczekają na uzupełnienie danych.',
  ],
  sellerHint: [
    'Цей тип застосовується лише до чернеток, у яких тип продавця ще не вказано.',
    'This applies to drafts with no seller type.',
    'Dotyczy szkiców bez wybranego typu sprzedawcy.',
  ],
  assignAction: ['Призначити', 'Assign', 'Przypisz'],
  recheck: ['Перевірити ще раз', 'Check again', 'Sprawdź ponownie'],
  confirmTitle: [
    'Опублікувати готові запчастини на OLX?',
    'Publish the ready parts on OLX?',
    'Opublikować gotowe części w OLX?',
  ],
  confirmText: [
    'Відправимо оголошень · {count}. OLX окремо підтвердить статус кожного.',
    'Adverts to submit · {count}. OLX will confirm each status separately.',
    'Ogłoszenia do wysłania · {count}. OLX potwierdzi każdy status osobno.',
  ],
  pending: ['Потрібно перевірити статус', 'Check status', 'Sprawdź status'],
  paymentGroup: [
    'Ліміт або оплата OLX',
    'OLX limit or payment',
    'Limit lub płatność OLX',
  ],
  submittedGroup: [
    'Прийнято в обробку',
    'Accepted for processing',
    'Przyjęte do przetwarzania',
  ],
  submittedHint: [
    'Оголошення стануть активними після підтвердження OLX.',
    'Adverts become active after OLX confirms them.',
    'Ogłoszenia staną się aktywne po potwierdzeniu przez OLX.',
  ],
  blockedGroup: ['Очікують даних', 'Needs data', 'Wymagają danych'],
  readyGroup: [
    'Готові до публікації',
    'Ready to publish',
    'Gotowe do publikacji',
  ],
  repairChecking: [
    'Перевіряємо виправлену запчастину…',
    'Checking the updated part…',
    'Sprawdzamy poprawioną część…',
  ],
  repairUnavailable: [
    'Запчастина або її оголошення змінилися. Оновіть перевірку.',
    'The part or its listing has changed. Check the data again.',
    'Część lub jej ogłoszenie uległy zmianie. Sprawdź dane ponownie.',
  ],
  repairSaveFailed: [
    'Не вдалося зберегти опис. Спробуйте ще раз.',
    'Could not save the description. Try again.',
    'Nie udało się zapisać opisu. Spróbuj ponownie.',
  ],
  repairCheckFailed: [
    'Зміни збережено. Повторіть перевірку даних.',
    'Changes were saved. Check the data again.',
    'Zmiany zapisano. Sprawdź dane ponownie.',
  ],
  linkedGroup: ['Уже пов’язані', 'Already linked', 'Już powiązane'],
  failedGroup: ['Помилки', 'Errors', 'Błędy'],
  processing: ['Обробляється', 'Processing', 'Przetwarzanie'],
  unchanged: ['Без змін', 'Unchanged', 'Bez zmian'],
  fix: ['Виправити', 'Fix', 'Popraw'],
  details: ['Деталі', 'Details', 'Szczegóły'],
  done: ['Готово', 'Done', 'Gotowe'],
  assigned: [
    'Категорію призначено',
    'Category assigned',
    'Przypisano kategorię',
  ],
  skipped: ['Не опрацьовано', 'Unprocessed', 'Nie przetworzono'],
  advert: ['Оголошення № {id}', 'Advert no. {id}', 'Ogłoszenie nr {id}'],
  invalidOlxResponse: [
    'OLX повернув некоректну відповідь. Не вдалося перевірити підключення.',
    'OLX returned an invalid response. Could not verify the connection.',
    'OLX zwrócił nieprawidłową odpowiedź. Nie udało się zweryfikować połączenia.',
  ],
  catalogUnavailable: [
    'Довідник OLX тимчасово недоступний.',
    'The OLX catalogue is temporarily unavailable.',
    'Katalog OLX jest tymczasowo niedostępny.',
  ],
  olxUnavailable: [
    'Сервіс OLX тимчасово недоступний.',
    'OLX is temporarily unavailable.',
    'Serwis OLX jest tymczasowo niedostępny.',
  ],
  readTimeout: [
    'Час очікування відповіді вичерпано.',
    'The request timed out.',
    'Upłynął czas oczekiwania na odpowiedź.',
  ],
  readNetwork: [
    'Немає зв’язку із сервером. Перевірте інтернет-з’єднання.',
    'Cannot reach the server. Check your internet connection.',
    'Brak połączenia z serwerem. Sprawdź połączenie z internetem.',
  ],
  serviceUnavailable: [
    'Сервер Розбірки тимчасово недоступний.',
    'The Rozbirka server is temporarily unavailable.',
    'Serwer Rozbirka jest tymczasowo niedostępny.',
  ],
  retryReadHint: [
    'Зачекайте трохи й натисніть «Перевірити ще раз» угорі.',
    'Wait a moment and select “Check again” above.',
    'Poczekaj chwilę i wybierz „Sprawdź ponownie” u góry.',
  ],
  failedRead: [
    'Не вдалося завантажити дані для OLX.',
    'Could not load the OLX data.',
    'Nie udało się wczytać danych OLX.',
  ],
  failedAction: [
    'Не вдалося виконати дію для цієї запчастини.',
    'Could not complete the action for this part.',
    'Nie udało się wykonać operacji dla tej części.',
  ],
  connectionRequired: [
    'Підключіть акаунт OLX у налаштуваннях інтеграції.',
    'Connect an OLX account in integration settings.',
    'Połącz konto OLX w ustawieniach integracji.',
  ],
  connectionChanged: [
    'Підключення OLX або стан звірки змінилися. Оновіть сторінку.',
    'The OLX connection or reconciliation changed. Reload the page.',
    'Połączenie OLX lub stan uzgadniania uległy zmianie. Odśwież stronę.',
  ],
  permissionChanged: [
    'Доступ до публікації змінився. Перевірте права та підключення OLX.',
    'Publishing access changed. Check the OLX connection and your permissions.',
    'Zmienił się dostęp do publikacji. Sprawdź połączenie i uprawnienia OLX.',
  ],
  rateLimit: [
    'OLX обмежив кількість запитів. Решту позицій можна опрацювати пізніше.',
    'OLX limited requests. You can process the remaining parts later.',
    'OLX ograniczył liczbę żądań. Pozostałe części możesz przetworzyć później.',
  ],
  progress: [
    'Опрацьовано {done} з {total}',
    'Processed {done} of {total}',
    'Przetworzono {done} z {total}',
  ],
  partsList: ['Запчастини', 'Parts', 'Części'],
  advertPreview: [
    'Як виглядатиме на OLX',
    'How it will look on OLX',
    'Jak będzie wyglądać w OLX',
  ],
  readyPill: ['Готова', 'Ready', 'Gotowa'],
  cover: ['Обкладинка', 'Cover', 'Okładka'],
  advertDescription: ['Опис', 'Description', 'Opis'],
  compatibility: [
    'Сумісність з авто',
    'Vehicle compatibility',
    'Zgodność z pojazdami',
  ],
  partNumber: ['Номер запчастини', 'Part number', 'Numer części'],
  advertFoot: [
    'Так оголошення побачать на OLX.',
    'This is how buyers see the advert on OLX.',
    'Tak kupujący zobaczą ogłoszenie w OLX.',
  ],
  descriptionCount: [
    '80–9000 символів. · {count} / 9000',
    '80–9,000 characters. · {count} / 9,000',
    '80–9000 znaków. · {count} / 9000',
  ],
  titleOnOlx: [
    'На OLX: {title} · {count} / 150',
    'On OLX: {title} · {count} / 150',
    'W OLX: {title} · {count} / 150',
  ],
  fixWithEdit: [
    'Тут немає окремого поля для цього. Натисніть «Редагувати» або змініть тип продавця вгорі.',
    'There is no single field for this. Choose «Edit» or change the seller type above.',
    'Nie ma na to osobnego pola. Wybierz «Edytuj» lub zmień typ sprzedawcy powyżej.',
  ],
  saveAndCheck: ['Зберегти й перевірити', 'Save and check', 'Zapisz i sprawdź'],
  priceRequired: [
    'Вкажіть ціну більше нуля.',
    'Enter a price above zero.',
    'Podaj cenę większą od zera.',
  ],
  waitingGroup: ['Ще перевіряємо', 'Still checking', 'Jeszcze sprawdzamy'],
  detailLoading: [
    'Картка з’явиться, щойно перевіримо першу запчастину.',
    'The card appears as soon as the first part is checked.',
    'Karta pojawi się, gdy sprawdzimy pierwszą część.',
  ],
  fixAfterCheck: [
    'Заповнити дані можна буде, щойно перевіримо всі запчастини.',
    'You can fill in the data once all parts are checked.',
    'Dane uzupełnisz, gdy sprawdzimy wszystkie części.',
  ],
  issuesTitle: ['Що потрібно для OLX', 'Needed for OLX', 'Wymagane przez OLX'],
  issuesCount: [
    'Потрібно виправити: {count}',
    'To fix: {count}',
    'Do poprawy: {count}',
  ],
  readyDetail: [
    'Дані заповнено. Запчастину опублікуємо разом з іншими готовими після підтвердження.',
    'All data is filled in. The part is published with the other ready parts after confirmation.',
    'Dane są uzupełnione. Część opublikujemy razem z innymi gotowymi po potwierdzeniu.',
  ],
  fixInPart: [
    'Ці дані заповнюються в картці запчастини на вкладці OLX. Після змін натисніть «Перевірити ще раз».',
    'Fill in this data on the part’s OLX tab, then select Check again.',
    'Uzupełnij te dane na karcie OLX części, a potem wybierz Sprawdź ponownie.',
  ],
  checkInPart: [
    'Перевірте стан у картці запчастини на вкладці OLX.',
    'Check the status on the part’s OLX tab.',
    'Sprawdź stan na karcie OLX części.',
  ],
  linkedDetail: [
    'Запчастина вже має оголошення на OLX, тож цей запуск її не змінить.',
    'The part already has an OLX advert, so this run leaves it unchanged.',
    'Część ma już ogłoszenie w OLX, więc to uruchomienie jej nie zmieni.',
  ],
  reviewNext: [
    'Перейти до публікації',
    'Continue to publication',
    'Przejdź do publikacji',
  ],
})

export function olxBatchStopMessage(
  problem: Pick<ApiProblem, 'code'> & Partial<Pick<ApiProblem, 'kind'>>,
): keyof typeof olxBatchMessages.uk | undefined {
  switch (problem.code) {
    case 'OLX_CONNECTION_CHANGED':
    case 'OLX_NOT_CONNECTED':
    case 'OLX_RECONNECT_REQUIRED':
      return 'connectionChanged'
    case 'RATE_LIMIT_EXCEEDED':
      return 'coreLimit'
    case 'OLX_RATE_LIMITED':
      return 'rateLimit'
    case 'OLX_DISABLED':
    case 'OLX_WRITE_DISABLED':
    case 'OLX_WRITE_SCOPE_REQUIRED':
      return 'permissionChanged'
    default:
      return problem.kind === 'forbidden' || problem.kind === 'session-expired'
        ? 'permissionChanged'
        : undefined
  }
}
