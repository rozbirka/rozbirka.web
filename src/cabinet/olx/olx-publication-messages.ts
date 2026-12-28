import { defineMessageRows } from '@/i18n'

const providerReasons = [
  'invalid',
  'required',
  'capital_letters',
  'contact_links',
  'phone_numbers',
  'punctuation',
  'location_mismatch',
  'image_unavailable',
  'free_limit',
  'payment_required',
  'duplicate',
  'list_required',
  'uuid_required',
  'number_required',
  'string_required',
] as const

export function readOlxProviderIssue(issue: string) {
  const [field = '', code] = issue.split(':', 2)
  if (field === 'attributes.compatibility_list' && code === 'list_required')
    return { field, reason: 'provider_compatibility_list' as const }
  const reason = providerReasons.find((item) => item === code)
  return { field, reason: reason ? (`provider_${reason}` as const) : undefined }
}

const validationFields: Record<string, keyof typeof olxPublicationMessages.uk> =
  {
    title: 'fieldTitle',
    description: 'fieldDescription',
    category_id: 'fieldCategory',
    advertiser_type: 'fieldAdvertiser',
    attributes: 'fieldAttributes',
    external_id: 'fieldExternalId',
    'attributes.compatibility_list': 'fieldCompatibility',
    'attributes.part_num': 'fieldStockCode',
    'attributes.part_number': 'fieldOem',
    'attributes.car_brand': 'fieldCarBrand',
    'attributes.parts_type': 'fieldPartType',
    'attributes.state': 'fieldPartState',
    contact: 'fieldContact',
    'contact.name': 'fieldContactName',
    'contact.phone': 'fieldPhone',
    location: 'fieldLocation',
    'location.city_id': 'fieldCity',
    'location.district_id': 'fieldDistrict',
    images: 'fieldPhotos',
    price: 'fieldPrice',
  }

export function olxProviderFieldLabel(field: string) {
  if (Object.hasOwn(validationFields, field)) return validationFields[field]
  return field.startsWith('attributes.') ? 'fieldAttributes' : undefined
}

export const olxPublicationMessages = defineMessageRows({
  replacementDraft: [
    'Створити нову чернетку',
    'Create new draft',
    'Utwórz nowy szkic',
  ],
  replacementTitle: [
    'Створити чернетку замість оголошення № {id}?',
    'Create a draft to replace advert #{id}?',
    'Utworzyć szkic zamiast ogłoszenia nr {id}?',
  ],
  replacementConsequence: [
    'Скопіюємо збережені дані. Перевірте їх і підтвердьте публікацію окремо. Попередній номер залишиться в історії.',
    'We’ll copy the saved details. Review them and confirm publication separately. The previous number stays in the history.',
    'Skopiujemy zapisane dane. Sprawdź je i osobno potwierdź publikację. Poprzedni numer pozostanie w historii.',
  ],
  replacementModeration: [
    'Модератор OLX видалив оголошення. Перевірте причину в кабінеті OLX і виправте порушення. Публікуйте повторно лише якщо це дозволяють правила OLX.',
    'An OLX moderator removed this advert. Check the reason on OLX and correct any issues. Republish only if allowed by OLX rules.',
    'Moderator OLX usunął ogłoszenie. Sprawdź powód na OLX i popraw błędy. Opublikuj ponownie tylko wtedy, gdy pozwala na to regulamin OLX.',
  ],
  replacementChanged: [
    'Статус оголошення на OLX змінився. Оновіть статус перед повторною публікацією.',
    'The advert changed on OLX. Refresh its status before republishing.',
    'Status ogłoszenia na OLX się zmienił. Odśwież go przed ponowną publikacją.',
  ],
  replacementFailed: [
    'Не вдалося створити чернетку. Оновіть картку й перевірте доступ до OLX.',
    'Could not create the draft. Refresh the part and check OLX access.',
    'Nie udało się utworzyć szkicu. Odśwież kartę i sprawdź dostęp do OLX.',
  ],
  previousAdverts: [
    'Попередні оголошення',
    'Previous adverts',
    'Poprzednie ogłoszenia',
  ],
  diagnosticsRestricted: [
    'Оголошення потребує уваги. Причину бачить працівник із правом керування інтеграцією OLX.',
    'The advert needs attention. Anyone with permission to manage the OLX integration can see the reason.',
    'Ogłoszenie wymaga uwagi. Przyczynę widzi osoba z uprawnieniem do zarządzania integracją OLX.',
  ],
  partExcluded: [
    'Запчастину виключено з публікації OLX. Поверніть її через меню «Майданчики» у списку деталей.',
    'This part is excluded from OLX publication. Include it from the Marketplaces menu in the parts list.',
    'Część jest wykluczona z publikacji w OLX. Przywróć ją w menu platform na liście części.',
  ],
  invalidContent: [
    'Виправте дані запчастини або публічний опис і повторіть оновлення.',
    'Correct the part details or public description and retry the update.',
    'Popraw dane części lub opis publiczny i ponów aktualizację.',
  ],
  updateRejectedActive: [
    'Оголошення активне, але OLX відхилив останні зміни.',
    'The advert is active, but OLX rejected the latest changes.',
    'Ogłoszenie jest aktywne, ale OLX odrzucił ostatnie zmiany.',
  ],
  updateRejected: [
    'OLX відхилив оновлення оголошення.',
    'OLX rejected the advert update.',
    'OLX odrzucił aktualizację ogłoszenia.',
  ],
  rejectionUnknown: [
    'Причину не вдалося визначити. Перевірте повідомлення в кабінеті OLX.',
    'The reason is unknown. Check the messages in your OLX account.',
    'Nie udało się ustalić przyczyny. Sprawdź wiadomości na koncie OLX.',
  ],
  checkPartPhotos: [
    'У картці запчастини не завантажилися деякі фото. Перевірте їх перед повторним оновленням.',
    'Some photos in the part record did not load. Check them before updating again.',
    'Nie udało się wczytać części zdjęć na karcie części. Sprawdź je przed ponowną aktualizacją.',
  ],
  providerRejected: [
    'OLX відхилив запит. Перевірте дані оголошення або повідомлення в кабінеті OLX.',
    'OLX rejected the request. Check the advert details or the message in your OLX account.',
    'OLX odrzucił żądanie. Sprawdź dane ogłoszenia lub wiadomość na koncie OLX.',
  ],
  providerRejectedWithFields: [
    'OLX відхилив дані оголошення. Перевірте зазначені поля.',
    'OLX rejected the advert details. Check the indicated fields.',
    'OLX odrzucił dane ogłoszenia. Sprawdź wskazane pola.',
  ],
  provider_invalid: [
    'OLX не прийняв це значення. Перевірте його й спробуйте ще раз.',
    'OLX rejected this value. Check it and try again.',
    'OLX odrzucił tę wartość. Sprawdź ją i spróbuj ponownie.',
  ],
  provider_required: [
    'OLX вимагає заповнити це поле.',
    'OLX requires this field.',
    'OLX wymaga uzupełnienia tego pola.',
  ],
  provider_capital_letters: [
    'OLX виявив забагато великих літер. Змініть регістр тексту.',
    'OLX found too many capital letters. Change the letter case.',
    'OLX wykrył za dużo wielkich liter. Zmień wielkość liter.',
  ],
  provider_contact_links: [
    'Приберіть посилання й адреси електронної пошти. OLX їх тут не приймає.',
    'Remove links and email addresses. OLX does not allow them here.',
    'Usuń linki i adresy e-mail. OLX ich tutaj nie akceptuje.',
  ],
  provider_phone_numbers: [
    'Приберіть номери телефонів. OLX їх тут не приймає.',
    'Remove phone numbers. OLX does not allow them here.',
    'Usuń numery telefonów. OLX ich tutaj nie akceptuje.',
  ],
  provider_punctuation: [
    'Скоротіть повтори розділових знаків, наприклад «!!!» або «???».',
    'Reduce repeated punctuation such as “!!!” or “???”.',
    'Ogranicz powtarzające się znaki interpunkcyjne, np. „!!!” lub „???”.',
  ],
  provider_location_mismatch: [
    'Координати не відповідають вибраному місту або району OLX.',
    'The coordinates do not match the selected OLX city or district.',
    'Współrzędne nie pasują do wybranego miasta lub dzielnicy OLX.',
  ],
  provider_compatibility_list: [
    'OLX вимагає передавати сумісні авто списком, навіть якщо вибрано одне авто.',
    'OLX requires a list of compatible vehicles, even when only one is selected.',
    'OLX wymaga listy kompatybilnych pojazdów, nawet gdy wybrano tylko jeden.',
  ],
  provider_list_required: [
    'OLX очікує список значень.',
    'OLX expects a list of values.',
    'OLX wymaga listy wartości.',
  ],
  provider_uuid_required: [
    'OLX очікує ідентифікатор у форматі UUID.',
    'OLX expects a UUID.',
    'OLX wymaga identyfikatora UUID.',
  ],
  provider_number_required: [
    'OLX очікує число.',
    'OLX expects a number.',
    'OLX wymaga liczby.',
  ],
  provider_string_required: [
    'OLX очікує текстове значення.',
    'OLX expects text.',
    'OLX wymaga tekstu.',
  ],
  fieldExternalId: [
    'Зовнішній ідентифікатор',
    'External ID',
    'Identyfikator zewnętrzny',
  ],
  fieldCompatibility: [
    'Сумісність з авто',
    'Vehicle compatibility',
    'Kompatybilność z pojazdami',
  ],
  fieldStockCode: ['Код запчастини', 'Part code', 'Kod części'],
  fieldOem: ['OEM-код', 'OEM code', 'Kod OEM'],
  fieldCarBrand: ['Марка авто', 'Car make', 'Marka pojazdu'],
  fieldPartType: ['Тип запчастини', 'Part type', 'Typ części'],
  fieldPartState: ['Стан запчастини', 'Part condition', 'Stan części'],
  provider_free_limit: [
    'Вичерпано ліміт безкоштовних оголошень OLX.',
    'The free OLX advert limit has been reached.',
    'Wyczerpano limit bezpłatnych ogłoszeń OLX.',
  ],
  provider_payment_required: [
    'OLX вимагає оплату за розміщення оголошення.',
    'OLX requires payment to post this advert.',
    'OLX wymaga opłaty za publikację ogłoszenia.',
  ],
  provider_duplicate: [
    'За даними OLX, таке оголошення вже існує.',
    'OLX reports that this advert already exists.',
    'Według OLX takie ogłoszenie już istnieje.',
  ],
  provider_image_unavailable: [
    'OLX не зміг завантажити фото. Перевірте або замініть фото в картці запчастини.',
    'OLX could not load a photo. Check or replace the photos in the part record.',
    'OLX nie mógł wczytać zdjęcia. Sprawdź lub wymień zdjęcia w karcie części.',
  ],
  reconnectRequired: [
    'Потрібно перепідключити акаунт. Відкрийте налаштування OLX.',
    'Reconnect the account in OLX settings.',
    'Połącz ponownie konto w ustawieniach OLX.',
  ],
  rateLimited: [
    'Досягнуто ліміт запитів OLX. Повторіть перевірку пізніше.',
    'The OLX request limit was reached. Check again later.',
    'Osiągnięto limit zapytań OLX. Sprawdź ponownie później.',
  ],
  temporaryFailure: [
    'OLX тимчасово недоступний. Повторіть перевірку пізніше.',
    'OLX is temporarily unavailable. Check again later.',
    'OLX jest tymczasowo niedostępny. Sprawdź ponownie później.',
  ],
  advertMismatch: [
    'Дані оголошення на OLX змінилися. Перевірте прив’язку.',
    'The advert details changed on OLX. Check the linked advert.',
    'Dane ogłoszenia zmieniły się w OLX. Sprawdź powiązanie.',
  ],
  paymentHint: [
    'Потрібна оплата на OLX. Оплатити можна в кабінеті OLX.',
    'Payment is required. Complete it in your OLX account.',
    'Wymagana jest płatność. Opłać ogłoszenie na koncie OLX.',
  ],
  moderationHeading: [
    'Причина модерації OLX',
    'OLX moderation reason',
    'Powód moderacji OLX',
  ],
  moderationUnavailable: [
    'Причина поки недоступна. Перевірте оголошення в кабінеті OLX.',
    'The reason is unavailable. Check the advert in your OLX account.',
    'Powód jest niedostępny. Sprawdź ogłoszenie na koncie OLX.',
  ],
  fieldTitle: ['Заголовок', 'Title', 'Tytuł'],
  fieldDescription: ['Опис', 'Description', 'Opis'],
  fieldCategory: ['Категорія', 'Category', 'Kategoria'],
  fieldAdvertiser: ['Тип продавця', 'Seller type', 'Typ sprzedawcy'],
  fieldAttributes: ['Характеристики', 'Attributes', 'Parametry'],
  fieldContact: ['Контактні дані', 'Contact details', 'Dane kontaktowe'],
  fieldContactName: [
    'Ім’я контактної особи',
    'Contact name',
    'Osoba kontaktowa',
  ],
  fieldPhone: ['Телефон', 'Phone', 'Telefon'],
  fieldLocation: [
    'Місто або район',
    'City or district',
    'Miasto lub dzielnica',
  ],
  fieldCity: ['Місто', 'City', 'Miasto'],
  fieldDistrict: ['Район', 'District', 'Dzielnica'],
  fieldPhotos: ['Фото', 'Photos', 'Zdjęcia'],
  fieldPrice: ['Ціна або валюта', 'Price or currency', 'Cena lub waluta'],
  restore: ['Відновити на OLX', 'Reactivate on OLX', 'Wznów w OLX'],
  confirmRestore: [
    'Відновити оголошення OLX',
    'Reactivate this OLX advert',
    'Wznów ogłoszenie OLX',
  ],
  restoreConsequence: [
    'Розбірка перевірить наявність запчастини й надішле запит на відновлення цього оголошення.',
    'Rozbirka will check the part is in stock and ask OLX to reactivate this advert.',
    'Rozbirka sprawdzi dostępność części i poprosi OLX o wznowienie tego ogłoszenia.',
  ],
  restore_pending: [
    'Очікує підтвердження відновлення OLX',
    'Reactivation awaiting OLX confirmation',
    'Oczekiwanie na potwierdzenie wznowienia w OLX',
  ],
  restoreChanged: [
    'Оновіть статус OLX перед відновленням.',
    'Refresh the OLX status before reactivating.',
    'Odśwież status w OLX przed wznowieniem.',
  ],
  manualRestoreHint: [
    'Потрібне ручне відновлення оголошення.',
    'This advert requires manual reactivation.',
    'Ogłoszenie wymaga ręcznego wznowienia.',
  ],
  linkExisting: [
    'Прив’язати оголошення OLX',
    'Link an OLX advert',
    'Powiąż ogłoszenie OLX',
  ],
  linkAdvert: ['Оголошення OLX', 'OLX advert', 'Ogłoszenie OLX'],
  linkConfirm: [
    'Підтвердити прив’язування',
    'Confirm link',
    'Potwierdź powiązanie',
  ],
  linkConsequence: [
    'Назву, ціну й фото оновимо з картки запчастини. Для опису використаємо текст із чернетки Розбірки, якщо він є. Телефон і місто залишаться з OLX.',
    'The title, price and photos will come from the part. The description will come from the Rozbirka draft if present. The phone number and city will be kept from OLX.',
    'Tytuł, cena i zdjęcia zostaną pobrane z karty części. Opis będzie pochodzić ze szkicu Rozbirka, jeśli istnieje. Telefon i miasto pozostaną z OLX.',
  ],
  linkUnavailable: [
    'Якщо запчастина недоступна, активне оголошення буде знято.',
    'If the part is unavailable, an active advert will be withdrawn.',
    'Jeśli część jest niedostępna, aktywne ogłoszenie zostanie zdjęte.',
  ],
  linkAlreadyUsed: [
    'Це оголошення вже прив’язане або ним керує Розбірка. Виберіть інше.',
    'This advert is already linked or managed by Rozbirka. Select another advert.',
    'To ogłoszenie jest już powiązane lub zarządza nim Rozbirka. Wybierz inne.',
  ],
  linkPartChanged: [
    'Дані OLX цієї запчастини змінилися. Оновіть картку.',
    'The OLX details for this part changed. Reload the part.',
    'Dane OLX tej części uległy zmianie. Odśwież kartę części.',
  ],
  linkAdvertUnavailable: [
    'Оголошення недоступне в підключеному акаунті OLX.',
    'This advert is unavailable in the connected OLX account.',
    'Ogłoszenie jest niedostępne na połączonym koncie OLX.',
  ],
  linkPermission: [
    'Для прив’язування потрібні права керування оголошеннями OLX і доступ до запчастини.',
    'Linking requires permission to manage OLX adverts and access to the part.',
    'Powiązanie wymaga uprawnień do zarządzania ogłoszeniami OLX i dostępu do części.',
  ],
  linkSyncUnavailable: [
    'Прив’язування зараз недоступне. Перевірте налаштування синхронізації OLX.',
    'Linking is unavailable. Check the OLX synchronisation settings.',
    'Powiązanie jest niedostępne. Sprawdź ustawienia synchronizacji OLX.',
  ],
  linkProviderResponse: [
    'OLX повернув неповні дані оголошення. Перевірте його в OLX і спробуйте ще раз.',
    'OLX returned incomplete advert data. Check the advert in OLX and try again.',
    'OLX zwrócił niepełne dane ogłoszenia. Sprawdź je w OLX i spróbuj ponownie.',
  ],
  linkError: [
    'Не вдалося прив’язати оголошення. Перевірте підключення OLX і повторіть дію.',
    'Could not link the advert. Check the OLX connection and try again.',
    'Nie udało się powiązać ogłoszenia. Sprawdź połączenie z OLX i spróbuj ponownie.',
  ],
  channels: ['Майданчики', 'Marketplaces', 'Platformy'],
  openDetails: [
    'Відкрити деталі OLX',
    'Open OLX details',
    'Otwórz szczegóły OLX',
  ],
  advert: ['Оголошення', 'Advert', 'Ogłoszenie'],
  providerState: ['Стан на OLX', 'Status on OLX', 'Status w OLX'],
  statusSection: [
    'Статус оголошення OLX',
    'OLX advert status',
    'Status ogłoszenia OLX',
  ],
  statusNotChecked: [
    'Ще не перевірено',
    'Not checked yet',
    'Jeszcze nie sprawdzono',
  ],
  statusRefreshError: [
    'Не вдалося оновити статус. Показуємо останній відомий стан.',
    'Could not refresh the status. Showing the last known status.',
    'Nie udało się odświeżyć statusu. Wyświetlamy ostatni znany status.',
  ],
  providerStatusPending: [
    'OLX присвоїв номер оголошення. Статус ще не надійшов.',
    'OLX assigned an advert number. The status is still pending.',
    'OLX nadał ogłoszeniu numer. Status nie jest jeszcze dostępny.',
  ],
  linkedHint: [
    'Ціна, наявність, назва й фото оновлюються з картки запчастини.',
    'The part record supplies the price, availability, title and photos.',
    'Cena, dostępność, tytuł i zdjęcia są aktualizowane z karty części.',
  ],
  accessLost: [
    'Доступ до акаунта OLX втрачено. Оголошення не оновлюються.',
    'Access to the OLX account was lost. Advert updates are paused.',
    'Utracono dostęp do konta OLX. Aktualizacje ogłoszeń są wstrzymane.',
  ],
  advertAlreadyLinked: ['Прив’язано', 'Linked', 'Powiązano'],
  backToDetails: [
    'Назад до деталей OLX',
    'Back to OLX details',
    'Wróć do szczegółów OLX',
  ],
  statusUnavailable: [
    'Статус недоступний',
    'Status unavailable',
    'Status niedostępny',
  ],
  loadingPublication: [
    'Завантажуємо стан OLX…',
    'Loading OLX status…',
    'Wczytywanie statusu OLX…',
  ],
  preparePublication: [
    'Підготувати публікацію',
    'Prepare advert',
    'Przygotuj ogłoszenie',
  ],
  editAdvert: ['Редагувати оголошення', 'Edit advert', 'Edytuj ogłoszenie'],
  refreshStatus: ['Оновити статус', 'Refresh status', 'Odśwież status'],
  openPublish: ['Опублікувати', 'Publish', 'Opublikuj'],
  listingTitle: ['Оголошення OLX', 'OLX advert', 'Ogłoszenie OLX'],
  openPart: ['Відкрити запчастину', 'Open part', 'Otwórz część'],
  listingNoPartAccess: [
    'Для керування цим оголошенням потрібен доступ до прив’язаної запчастини.',
    'You need access to the linked part to manage this advert.',
    'Aby zarządzać tym ogłoszeniem, potrzebujesz dostępu do powiązanej części.',
  ],
  listingLinkFirst: [
    'Прив’яжіть оголошення до запчастини, щоб керувати ним у Розбірці.',
    'Link this advert to a part to manage it in Rozbirka.',
    'Powiąż ogłoszenie z częścią, aby zarządzać nim w Rozbirce.',
  ],
  listingLinkPart: [
    'Перейти до прив’язування',
    'Go to linking',
    'Przejdź do powiązań',
  ],
  listingActions: [
    'Інші дії з оголошенням OLX',
    'More actions for the OLX advert',
    'Więcej działań dla ogłoszenia OLX',
  ],
  backToStatus: ['До статусу OLX', 'Back to OLX status', 'Wróć do statusu OLX'],
  moderationPending: [
    'OLX прийняв оголошення. Воно очікує модерації.',
    'OLX accepted the advert. It is awaiting moderation.',
    'OLX przyjął ogłoszenie. Oczekuje ono na moderację.',
  ],
  providerDisabled: [
    'Оголошенню присвоєно номер, але зараз OLX показує його як вимкнене.',
    'The advert has an ID and is currently marked disabled by OLX.',
    'Ogłoszenie ma numer, a OLX wyświetla je obecnie jako wyłączone.',
  ],
  checkingPublication: [
    'Перевіряємо дані…',
    'Checking details…',
    'Sprawdzamy dane…',
  ],
  sendingPublication: [
    'Надсилаємо оголошення в OLX…',
    'Sending the advert to OLX…',
    'Wysyłanie ogłoszenia do OLX…',
  ],
  listingStartHint: [
    'Створіть оголошення з цієї запчастини або прив’яжіть те, що вже є у вашому акаунті.',
    'Create an advert from this part or link one already in your OLX account.',
    'Utwórz ogłoszenie na podstawie tej części lub powiąż istniejące z konta OLX.',
  ],
  notPublished: ['Не опубліковано', 'Not published', 'Nie opublikowano'],
  connectHint: [
    'Підключіть акаунт OLX у налаштуваннях інтеграції.',
    'Connect your OLX account in integration settings.',
    'Połącz konto OLX w ustawieniach integracji.',
  ],
  askAdmin: [
    'Попросіть адміністратора бізнесу перевірити підключення OLX.',
    'Ask a business admin to check the OLX connection.',
    'Poproś administratora firmy o sprawdzenie połączenia OLX.',
  ],
  settings: ['Налаштування OLX', 'OLX settings', 'Ustawienia OLX'],
  loadPublicationError: [
    'Не вдалося завантажити стан публікації OLX.',
    'Could not load the OLX publication status.',
    'Nie udało się wczytać statusu ogłoszenia OLX.',
  ],
  partUnavailable: [
    'Запчастина недоступна для публікації.',
    'This part is unavailable for publication.',
    'Tej części nie można opublikować.',
  ],
  partOutOfStock: [
    'Доступний залишок — 0. Чернетку можна підготувати зараз.',
    'There is no available stock. You can prepare the draft now.',
    'Brak dostępnych sztuk. Możesz teraz przygotować wersję roboczą.',
  ],
  title: ['Публікація OLX', 'OLX publication', 'Publikacja OLX'],
  partTabDraft: ['Чернетка оголошення', 'Advert draft', 'Szkic ogłoszenia'],
  partTabRejected: ['Відхилено', 'Rejected', 'Odrzucono'],
  partTabReady: [
    'Готова до публікації',
    'Ready to publish',
    'Gotowy do publikacji',
  ],
  partTabDraftHint: [
    'Назва, ціна й фото беруться з картки запчастини.',
    'The part record supplies the title, price and photos.',
    'Nazwa, cena i zdjęcia pochodzą z karty części.',
  ],
  partTabSource: [
    'З картки запчастини',
    'From the part record',
    'Z karty części',
  ],
  partTabIssues: ['Поля з помилками', 'Fields with errors', 'Pola z błędami'],
  partTabAvailable: ['Доступно', 'Available', 'Dostępne'],
  partTabReconcile: [
    'Потрібна звірка',
    'Needs reconciliation',
    'Wymaga uzgodnienia',
  ],
  partTabReconcileNow: ['Звірити зараз', 'Reconcile now', 'Uzgodnij teraz'],
  partTabPayment: [
    'Потрібна оплата на OLX',
    'Payment required on OLX',
    'Wymagana płatność w OLX',
  ],
  partTabPay: ['Оплатити на OLX', 'Pay on OLX', 'Zapłać w OLX'],
  partTabNoStock: [
    'Немає вільного залишку',
    'No free stock',
    'Brak dostępnego zapasu',
  ],
  partTabStockRestore: [
    'Коли з’явиться вільний залишок, Розбірка перевірить можливість відновлення.',
    'When stock is available, Rozbirka will check whether reactivation is possible.',
    'Gdy pojawi się zapas, Rozbirka sprawdzi możliwość wznowienia.',
  ],
  partTabDescriptionLength: [
    '{count} симв.',
    '{count} chars',
    '{count} znaków',
  ],
  partTabExcluded: ['Виключено', 'Excluded', 'Wykluczono'],
  partTabExclude: [
    'Виключити з публікації',
    'Exclude from publication',
    'Wyklucz z publikacji',
  ],
  partTabInclude: [
    'Повернути до публікації',
    'Include in publication',
    'Przywróć do publikacji',
  ],
  partTabConfirmExclude: [
    'Виключити запчастину з OLX?',
    'Exclude this part from OLX?',
    'Wykluczyć tę część z OLX?',
  ],
  partTabExcludeConsequence: [
    'Розбірка припинить публікацію й автоматичне відновлення запчастини. Активне оголошення можна зняти окремо.',
    'Rozbirka will stop publishing and automatically reactivating this part. You can withdraw an active advert separately.',
    'Rozbirka wstrzyma publikację i automatyczne wznawianie tej części. Aktywne ogłoszenie możesz wycofać osobno.',
  ],
  partTabExcludedHint: [
    'Ця запчастина виключена з публікації та автоматичного відновлення.',
    'This part is excluded from publication and automatic reactivation.',
    'Część jest wykluczona z publikacji i automatycznego wznawiania.',
  ],
  partTabRepublish: [
    'Опублікувати повторно',
    'Publish again',
    'Opublikuj ponownie',
  ],
  partTabSaveUpdate: [
    'Зберегти й оновити на OLX',
    'Save and update on OLX',
    'Zapisz i zaktualizuj w OLX',
  ],
  partTabDisconnected: [
    'OLX не підключено',
    'OLX is disconnected',
    'OLX nie jest podłączony',
  ],
  partTabIntegrations: [
    'Перейти до інтеграцій',
    'Go to integrations',
    'Przejdź do integracji',
  ],
  partTabDraftLocked: [
    'Редагування буде доступне після звірки з OLX.',
    'Editing becomes available after reconciling with OLX.',
    'Edycja będzie dostępna po uzgodnieniu z OLX.',
  ],
  save: ['Зберегти чернетку', 'Save draft', 'Zapisz szkic'],
  saved: ['Чернетку збережено', 'Draft saved', 'Szkic zapisany'],
  saveUpdate: ['Зберегти зміни', 'Save changes', 'Zapisz zmiany'],
  updateQueued: [
    'Зміни збережено й передано на оновлення OLX.',
    'Changes saved and queued for OLX update.',
    'Zmiany zapisano i przekazano do aktualizacji OLX.',
  ],
  update_pending: [
    'Очікує оновлення OLX',
    'OLX update pending',
    'Aktualizacja OLX oczekuje',
  ],
  updating: [
    'Оновлюємо оголошення',
    'Updating advert',
    'Aktualizowanie ogłoszenia',
  ],
  syncError: [
    'Остання операція не завершена. Перевірте підключення й дані та оновіть публікацію. Нове оголошення не створюємо.',
    'The last operation was not completed. Check the connection and details, then refresh the publication. No new advert is created.',
    'Ostatnia operacja nie została zakończona. Sprawdź połączenie i dane, a następnie odśwież publikację. Nie tworzymy nowego ogłoszenia.',
  ],
  publish: ['Опублікувати на OLX', 'Publish on OLX', 'Opublikuj w OLX'],
  remove: ['Зняти з публікації', 'Withdraw advert', 'Zdejmij ogłoszenie'],
  confirmPublish: [
    'Створити оголошення в OLX',
    'Create an OLX advert',
    'Utwórz ogłoszenie w OLX',
  ],
  publishConsequence: [
    'Надішлемо оголошення в підключений акаунт і покажемо номер та статус, які поверне OLX. Автоматичну оплату та продовження вимкнено.',
    'We’ll send the advert to the connected account and show the ID and status returned by OLX. Automatic payment and renewal are disabled.',
    'Wyślemy ogłoszenie na połączone konto i pokażemy numer oraz status zwrócone przez OLX. Automatyczne płatności i przedłużanie są wyłączone.',
  ],
  confirmRemove: [
    'Зняти оголошення з OLX',
    'Withdraw the OLX advert',
    'Zdejmij ogłoszenie z OLX',
  ],
  removeConsequence: [
    'Оголошення перестане бути доступним покупцям після підтвердження OLX. Якщо воно ще на модерації, зняття залишиться в очікуванні до наступної перевірки.',
    'The advert will become unavailable to buyers after OLX confirms withdrawal. If moderation is pending, withdrawal remains pending until the next check.',
    'Ogłoszenie przestanie być dostępne po potwierdzeniu OLX. Podczas moderacji zdjęcie pozostanie w oczekiwaniu do następnego sprawdzenia.',
  ],
  draft: ['Чернетка', 'Draft', 'Szkic'],
  creating: [
    'Створення ще не підтверджене',
    'Creation not yet confirmed',
    'Utworzenie niepotwierdzone',
  ],
  unknown: [
    'Результат створення невідомий',
    'Creation outcome unknown',
    'Nieznany wynik utworzenia',
  ],
  linked: ['Оголошення прив’язано', 'Advert linked', 'Ogłoszenie powiązane'],
  remove_pending: [
    'Зняття очікує підтвердження OLX',
    'Withdrawal awaiting OLX confirmation',
    'Zdjęcie oczekuje na potwierdzenie OLX',
  ],
  removing: [
    'Знімаємо оголошення',
    'Withdrawing advert',
    'Zdejmowanie ogłoszenia',
  ],
  removed: ['Знято з публікації', 'Advert withdrawn', 'Ogłoszenie zdjęte'],
  deleted: ['Оголошення видалено', 'Advert deleted', 'Ogłoszenie usunięte'],
  delete_unknown: [
    'Видалення ще не підтверджене',
    'Deletion not yet confirmed',
    'Usunięcie niepotwierdzone',
  ],
  rejected: [
    'OLX відхилив запит',
    'OLX rejected the request',
    'OLX odrzucił żądanie',
  ],
  unknownHint: [
    'Оголошення могло бути створене. Оновіть публікацію: ми перевіримо результат за нашим ідентифікатором. Повторне створення заблоковане.',
    'The advert may already exist. Refresh to look up our external identifier. Creating another advert is blocked.',
    'Ogłoszenie może już istnieć. Odśwież, aby wyszukać nasz identyfikator. Ponowne utworzenie jest zablokowane.',
  ],
  limitedHint: [
    'Ліміт OLX вичерпано або потрібна оплата. Автоматичної оплати немає.',
    'OLX limit reached or payment required. No automatic charges.',
    'Limit OLX osiągnięty lub wymagana płatność. Bez automatycznej opłaty.',
  ],
  noWrite: [
    'Потрібно дозволити публікацію в OLX.',
    'OLX publication access is required.',
    'Wymagany dostęp do publikacji w OLX.',
  ],
  grant: [
    'Дозволити публікацію в OLX',
    'Allow OLX publication',
    'Zezwól na publikację w OLX',
  ],
  grantHint: [
    'OLX підключено для читання. Підтвердьте доступ, щоб створювати, редагувати й знімати оголошення. Якщо почали редагувати чернетку, збережіть її перед переходом.',
    'OLX is connected for reading. Grant access to create, edit and withdraw adverts. If you started editing a draft, save it before leaving.',
    'OLX jest połączony w trybie odczytu. Zezwól na tworzenie, edycję i zdejmowanie ogłoszeń. Jeśli edytujesz szkic, zapisz go przed przejściem.',
  ],
  grantByManager: [
    'OLX підключено для читання. Попросіть працівника з правом керування OLX дозволити публікацію.',
    'OLX is connected for reading. Ask someone with OLX integration management permission to enable publication.',
    'OLX jest połączony w trybie odczytu. Poproś osobę z uprawnieniem do zarządzania integracją OLX o włączenie publikacji.',
  ],
  publicationUnavailable: [
    'Публікація через Розбірку зараз недоступна.',
    'Publication through Rozbirka is currently unavailable.',
    'Publikacja przez Rozbirkę jest obecnie niedostępna.',
  ],
  importAvailablePublicationUnavailable: [
    'Імпорт на склад доступний. Публікація через Розбірку зараз недоступна.',
    'You can import parts into inventory. Publication through Rozbirka is currently unavailable.',
    'Możesz importować części do magazynu. Publikacja przez Rozbirkę jest obecnie niedostępna.',
  ],
  linkedPublicationUnavailable: [
    'Оголошення прив’язано до запчастини. Зміни в OLX через Розбірку зараз недоступні.',
    'The advert is linked to this part. Changes on OLX through Rozbirka are currently unavailable.',
    'Ogłoszenie jest powiązane z tą częścią. Wprowadzanie zmian w OLX przez Rozbirkę jest obecnie niedostępne.',
  ],
  publicationReady: [
    'Доступ до публікації надано.',
    'Publication access has been granted.',
    'Przyznano dostęp do publikacji.',
  ],
  returnCancelled: [
    'Підтвердження доступу скасовано.',
    'The access confirmation was cancelled.',
    'Anulowano potwierdzenie dostępu.',
  ],
  returnStorageError: [
    'Не вдалося підготувати повернення до форми. Спробуйте ще раз.',
    'Could not prepare to return to the form. Try again.',
    'Nie udało się przygotować powrotu do formularza. Spróbuj ponownie.',
  ],
  returnFinishPartEdit: [
    'Завершіть редагування назви або ціни перед переходом в OLX.',
    'Finish editing the title or price before going to OLX.',
    'Zakończ edycję tytułu lub ceny przed przejściem do OLX.',
  ],
  returnDraftChanged: [
    'Збережена чернетка змінилася під час підтвердження доступу. Показуємо її актуальну версію.',
    'The saved draft changed during authorisation. Showing its current version.',
    'Zapisany szkic zmienił się podczas autoryzacji. Wyświetlamy jego aktualną wersję.',
  ],
  noEdit: [
    'Для редагування чернетки потрібне право керування запчастинами.',
    'Editing a draft requires part management permission.',
    'Edycja szkicu wymaga uprawnienia zarządzania częściami.',
  ],
  error: [
    'Операцію не завершено. Дані форми залишилися на екрані; оновіть публікацію перед повтором.',
    'The operation was not completed. Your entries remain on screen; refresh the publication before retrying.',
    'Operacja nie została zakończona. Dane pozostają na ekranie; odśwież publikację przed ponowieniem.',
  ],
  changed: [
    'Чернетку змінили в іншій вкладці. Відкрийте її заново перед збереженням.',
    'Another tab changed this draft. Reopen it before saving.',
    'Inna karta zmieniła szkic. Otwórz go ponownie przed zapisem.',
  ],
  invalid: [
    'Запчастина або дані змінилися. Повторіть перевірку перед публікацією.',
    'The part or its details changed. Check again before publishing.',
    'Część lub dane zmieniły się. Sprawdź ponownie przed publikacją.',
  ],
  reconnect: [
    'Перевірте підключення та права OLX.',
    'Check the OLX connection and permissions.',
    'Sprawdź połączenie i uprawnienia OLX.',
  ],
  pending: ['Виконуємо…', 'Working…', 'Przetwarzanie…'],
  open: ['Відкрити на OLX', 'Open on OLX', 'Otwórz w OLX'],
})

export const olxPublicationFailures: Record<
  string,
  keyof typeof olxPublicationMessages.uk
> = {
  OLX_CONTENT_INVALID: 'invalidContent',
  OLX_WRITE_REJECTED: 'providerRejected',
  OLX_ADVERT_UNAVAILABLE: 'linkAdvertUnavailable',
  OLX_REQUEST_REJECTED: 'providerRejected',
  OLX_RECONNECT_REQUIRED: 'reconnectRequired',
  OLX_CONNECTION_CHANGED: 'reconnectRequired',
  OLX_NOT_CONNECTED: 'reconnectRequired',
  OLX_WRITE_SCOPE_REQUIRED: 'noWrite',
  OLX_PAYMENT_REQUIRED: 'paymentHint',
  OLX_RATE_LIMITED: 'rateLimited',
  OLX_UNAVAILABLE: 'temporaryFailure',
  OLX_ADVERT_MISMATCH: 'advertMismatch',
  OLX_PART_EXCLUDED: 'partExcluded',
}
