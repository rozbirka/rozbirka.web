import { defineMessageRows } from '@/i18n'

const olxAdvertStatuses = [
  'new',
  'active',
  'limited',
  'removed_by_user',
  'outdated',
  'unconfirmed',
  'unpaid',
  'moderated',
  'blocked',
  'disabled',
  'removed_by_moderator',
  'deleted',
] as const

export function olxAdvertStatusKey(status: string | null | undefined) {
  return olxAdvertStatuses.find((value) => value === status) ?? 'unknown'
}

export function olxAdvertTone(status: string | null | undefined) {
  if (status === 'active') return 'ok'
  if (status === 'new' || status === 'unconfirmed') return 'info'
  if (status === 'limited' || status === 'unpaid' || status === 'disabled')
    return 'warn'
  if (
    status === 'blocked' ||
    status === 'moderated' ||
    status === 'removed_by_moderator'
  )
    return 'danger'
  return 'neutral'
}

export const olxIssueKeys = [
  'part_unavailable',
  'title_length',
  'price_required',
  'currency_unsupported',
  'photos_required',
  'photos_limit',
  'photo_not_public',
  'description_length',
  'category_required',
  'category_unconfirmed',
  'advertiser_required',
  'contact_required',
  'phone_invalid',
  'city_required',
  'district_required',
  'district_invalid',
  'attribute_required',
  'attribute_invalid',
  'attribute_unknown',
  'compatibility_list_requires_catalog',
] as const

export const olxLiveMessages = defineMessageRows({
  checkedAt: ['Остання перевірка', 'Last checked', 'Ostatnie sprawdzenie'],
  attention: ['Потребує уваги', 'Needs attention', 'Wymaga uwagi'],
  coreDescriptionHint: [
    'Опис береться з картки запчастини.',
    'This description comes from the spare part record.',
    'Opis pochodzi z karty części.',
  ],
  editPartDescription: [
    'Змінити опис у картці',
    'Edit description on the part',
    'Zmień opis w karcie części',
  ],
  listingDefaultsHint: [
    'Поля зі спільних налаштувань застосовуються до нових оголошень.',
    'Shared listing settings supply these fields for new adverts.',
    'Ustawienia ogłoszeń uzupełniają te pola w nowych ogłoszeniach.',
  ],
  listingEditableDefaultsHint: [
    'Підставлені значення можна змінити для цього оголошення.',
    'You can change the suggested values for this advert.',
    'Możesz zmienić podpowiedziane wartości dla tego ogłoszenia.',
  ],
  listingSuffixHint: [
    'Спільний текст із налаштувань додається наприкінці опису.',
    'The shared text from settings is added at the end of the description.',
    'Wspólny tekst z ustawień jest dodawany na końcu opisu.',
  ],
  advertsPagination: ['Сторінки оголошень', 'Advert pages', 'Strony ogłoszeń'],
  classification: [
    'Категорія та характеристики',
    'Category and attributes',
    'Kategoria i parametry',
  ],
  sellerDetails: [
    'Продавець і місцезнаходження',
    'Seller and location',
    'Sprzedawca i lokalizacja',
  ],
  advertContent: ['Дані для публікації', 'Advert content', 'Treść ogłoszenia'],
  adverts: [
    'Оголошення цього акаунта',
    'Adverts in this account',
    'Ogłoszenia tego konta',
  ],
  advertSearch: [
    'Пошук оголошень OLX',
    'Search OLX adverts',
    'Szukaj ogłoszeń OLX',
  ],
  advertSearchPlaceholder: [
    'Назва, OEM або № оголошення',
    'Title, OEM or advert number',
    'Nazwa, OEM lub numer ogłoszenia',
  ],
  advertStock: ['Залишок', 'Stock', 'Stan magazynowy'],
  advertRowActions: [
    'Дії для «{title}»',
    'Actions for “{title}”',
    'Działania dla „{title}”',
  ],
  advertOpenDetails: ['Відкрити деталі', 'Open details', 'Otwórz szczegóły'],
  advertNoRowActions: [
    'Для цього стану дії недоступні.',
    'No actions are available for this status.',
    'Brak działań dla tego stanu.',
  ],
  advertSelect: ['Обрати «{title}»', 'Select “{title}”', 'Wybierz „{title}”'],
  advertsSelectedNoun: ['позицій OLX', 'OLX items', 'pozycji OLX'],
  advertsWaiting: ['Очікують даних', 'Waiting for details', 'Oczekują na dane'],
  advertWaiting: ['Очікує даних', 'Waiting for details', 'Oczekuje na dane'],
  advertsExcluded: ['Виключені', 'Excluded', 'Wykluczone'],
  advertLoadAll: [
    'Завантажити весь список',
    'Load the entire list',
    'Załaduj całą listę',
  ],
  advertLoadingAll: [
    'Завантажуємо оголошення всього акаунта…',
    'Loading adverts for the entire account…',
    'Ładujemy ogłoszenia całego konta…',
  ],
  advertSearchScope: [
    'Пошук і фільтри охоплюють поточну сторінку.',
    'Search and filters cover the current page.',
    'Wyszukiwanie i filtry obejmują bieżącą stronę.',
  ],
  advertFullCount: [
    'Показано {shown} із {total} в акаунті',
    'Showing {shown} of {total} in this account',
    'Wyświetlono {shown} z {total} na koncie',
  ],
  advertIndexError: [
    'Не вдалося завантажити весь список',
    'Couldn’t load the entire list',
    'Nie udało się załadować całej listy',
  ],
  advertPageView: [
    'До перегляду сторінками',
    'Back to page-by-page view',
    'Wróć do widoku stron',
  ],
  draftCheckUnavailable: [
    'Не вдалося перевірити',
    'Check unavailable',
    'Nie udało się sprawdzić',
  ],
  advertLocalError: [
    'Не вдалося завантажити чернетки й виключені запчастини.',
    'Couldn’t load draft and excluded parts.',
    'Nie udało się załadować szkiców i wykluczonych części.',
  ],
  advertNoAccountMatches: [
    'В акаунті збігів немає',
    'No matches in this account',
    'Brak wyników na tym koncie',
  ],
  advertOpenParts: ['Перейти до запчастин', 'Go to parts', 'Przejdź do części'],
  advertDetail: ['Деталь', 'Part', 'Część'],
  advertListing: ['Оголошення OLX', 'OLX advert', 'Ogłoszenie OLX'],
  advertStatus: ['Стан на OLX', 'Status on OLX', 'Status w OLX'],
  advertNumber: ['№ {id}', 'No. {id}', 'Nr {id}'],
  allAdverts: ['Усі', 'All', 'Wszystkie'],
  activeAdverts: ['Активні', 'Active', 'Aktywne'],
  advertsNeedingAttention: [
    'Потребують уваги',
    'Needs attention',
    'Wymagają uwagi',
  ],
  advertPageCount: [
    'На сторінці {loaded}',
    '{loaded} on this page',
    '{loaded} na tej stronie',
  ],
  advertFilteredCount: [
    'Показано {shown} із {loaded} на сторінці',
    'Showing {shown} of {loaded} on this page',
    'Wyświetlono {shown} z {loaded} na tej stronie',
  ],
  advertNoMatches: [
    'На цій сторінці збігів немає',
    'No matches on this page',
    'Brak wyników na tej stronie',
  ],
  openPreparation: [
    'Підготувати публікацію',
    'Prepare a listing',
    'Przygotuj ogłoszenie',
  ],
  lazy: [
    'Статуси читаються при відкритті та кнопкою «Оновити». Фонових перевірок немає.',
    'Statuses are read on opening and with Refresh. There are no background checks.',
    'Statusy odczytujemy po otwarciu i przyciskiem Odśwież. Brak sprawdzania w tle.',
  ],
  refresh: ['Оновити оголошення', 'Refresh adverts', 'Odśwież ogłoszenia'],
  loadError: [
    'Не вдалося завантажити оголошення',
    'Could not load adverts',
    'Nie udało się wczytać ogłoszeń',
  ],
  retry: ['Спробувати ще раз', 'Try again', 'Spróbuj ponownie'],
  readError: [
    'Перевірте підключення OLX та повторіть дію.',
    'Check the OLX connection and try again.',
    'Sprawdź połączenie OLX i spróbuj ponownie.',
  ],
  empty: ['Оголошень поки немає', 'No adverts yet', 'Brak ogłoszeń'],
  emptyHint: [
    'Тут з’являться оголошення підключеного акаунта, зокрема створені вручну.',
    'Adverts in the connected account will appear here, including those created manually.',
    'Tutaj pojawią się ogłoszenia połączonego konta, także dodane ręcznie.',
  ],
  previous: ['Назад', 'Back', 'Wstecz'],
  next: ['Далі', 'Next', 'Dalej'],
  page: ['Сторінка {page}', 'Page {page}', 'Strona {page}'],
  checked: ['Перевірено {date}', 'Checked {date}', 'Sprawdzono {date}'],
  prepare: ['Підготовка запчастини', 'Prepare a part', 'Przygotowanie części'],
  prepareHint: [
    'Оберіть запчастину зі складу, заповніть дані OLX і перевірте їх перед публікацією.',
    'Choose a stock part, complete the OLX details and check them before publishing.',
    'Wybierz część z magazynu, uzupełnij dane OLX i sprawdź je przed publikacją.',
  ],
  ephemeral: [
    'Збережіть чернетку перед виходом. Перевірка не створює оголошення — публікація виконується окремою дією.',
    'Save your draft before leaving. Checking does not create an advert; publication is a separate action.',
    'Zapisz szkic przed wyjściem. Sprawdzenie nie tworzy ogłoszenia; publikacja jest osobną czynnością.',
  ],
  partError: [
    'Не вдалося підготувати запчастину',
    'Could not prepare the part',
    'Nie udało się przygotować części',
  ],
  editorLoadError: [
    'Не вдалося завантажити форму редагування.',
    'Could not load the editing form.',
    'Nie udało się załadować formularza edycji.',
  ],
  remainingFields: [
    'Залишилося заповнити',
    'Still to fill in',
    'Do uzupełnienia',
  ],
  reviewTitle: ['Виправте назву', 'Fix the title', 'Popraw tytuł'],
  missingCategory: [
    'Оберіть категорію',
    'Choose a category',
    'Wybierz kategorię',
  ],
  missingState: ['Оберіть стан', 'Choose the condition', 'Wybierz stan'],
  missingAttribute: [
    'Заповніть «{label}»',
    'Complete “{label}”',
    'Uzupełnij „{label}”',
  ],
  missingAdvertiser: [
    'Оберіть тип продавця',
    'Choose the seller type',
    'Wybierz typ sprzedawcy',
  ],
  missingContact: [
    'Вкажіть контактну особу',
    'Enter a contact name',
    'Podaj osobę kontaktową',
  ],
  missingCity: ['Оберіть місто', 'Choose a city', 'Wybierz miasto'],
  missingDistrict: ['Оберіть район', 'Choose a district', 'Wybierz dzielnicę'],
  missingPrice: ['Додайте ціну', 'Add a price', 'Dodaj cenę'],
  missingDescription: [
    'Заповніть опис',
    'Fill in the description',
    'Uzupełnij opis',
  ],
  reviewDescription: [
    'Виправте довжину опису',
    'Fix the description length',
    'Popraw długość opisu',
  ],
  category: ['Категорія OLX', 'OLX category', 'Kategoria OLX'],
  choose: ['Оберіть зі списку', 'Choose from the list', 'Wybierz z listy'],
  suggestions: [
    'OLX пропонує — перевірте відповідність:',
    'OLX suggestions — check suitability:',
    'Propozycje OLX — sprawdź dopasowanie:',
  ],
  categoryHint: [
    'Вибір категорії підтверджуєте ви. Підказка OLX може бути неточною.',
    'You confirm the category. OLX suggestions may be inaccurate.',
    'To Ty potwierdzasz kategorię. Sugestie OLX mogą być niedokładne.',
  ],
  noCategorySuggestions: [
    'Для цієї назви немає підказок OLX. Скористайтеся пошуком у списку категорій.',
    'OLX has no suggestions for this title. Search the category list to choose one.',
    'OLX nie ma sugestii dla tej nazwy. Wyszukaj kategorię na liście.',
  ],
  categoryError: [
    'Не вдалося завантажити характеристики. Повторіть запит для вибраної категорії.',
    'Could not load attributes. Retry for the selected category.',
    'Nie udało się wczytać cech. Ponów pobieranie dla wybranej kategorii.',
  ],
  categoryCatalogueError: [
    'Не вдалося завантажити каталог категорій OLX.',
    'Could not load the OLX category catalogue.',
    'Nie udało się wczytać katalogu kategorii OLX.',
  ],
  description: ['Публічний опис', 'Public description', 'Opis publiczny'],
  fillDescriptionFromPart: [
    'Заповнити з картки',
    'Fill from part record',
    'Uzupełnij danymi części',
  ],
  fillDescriptionFailed: [
    'Не вдалося прочитати дані запчастини. Спробуйте ще раз або введіть опис вручну.',
    'Could not read the part details. Try again or enter the description manually.',
    'Nie udało się pobrać danych części. Spróbuj ponownie lub wpisz opis ręcznie.',
  ],
  draftDescriptionCondition: [
    'Стан — {label}.',
    'Condition — {label}.',
    'Stan — {label}.',
  ],
  draftDescriptionFitment: [
    'Підтверджена сумісність',
    'Confirmed fitment',
    'Potwierdzona kompatybilność',
  ],
  descriptionHint: [
    '80–9000 символів. Внутрішні нотатки не копіюються.',
    '80–9,000 characters. Internal notes are never copied.',
    '80–9000 znaków. Notatki wewnętrzne nie są kopiowane.',
  ],
  advertiser: ['Тип продавця', 'Seller type', 'Typ sprzedawcy'],
  private: ['Приватна особа', 'Private seller', 'Osoba prywatna'],
  business: ['Бізнес', 'Business', 'Firma'],
  contact: ['Ім’я контактної особи', 'Contact name', 'Osoba kontaktowa'],
  phone: [
    'Телефон (необов’язково)',
    'Phone (optional)',
    'Telefon (opcjonalnie)',
  ],
  city: ['Місто OLX', 'OLX city', 'Miasto OLX'],
  citySearch: [
    'Знайти місто (від 2 символів)',
    'Find a city (at least 2 characters)',
    'Znajdź miasto (co najmniej 2 znaki)',
  ],
  cityResults: [
    'Результати пошуку міст',
    'City search results',
    'Wyniki wyszukiwania miast',
  ],
  loading: ['Завантажуємо…', 'Loading…', 'Wczytywanie…'],
  loadingPreparation: [
    'Завантажуємо форму публікації OLX',
    'Loading the OLX listing form',
    'Wczytywanie formularza ogłoszenia OLX',
  ],
  noResults: [
    'Нічого не знайдено. Уточніть назву.',
    'No matches. Refine the name.',
    'Brak wyników. Doprecyzuj nazwę.',
  ],
  cityError: [
    'Не вдалося прочитати міста. Змініть запит, щоб повторити.',
    'Could not read cities. Change the search to try again.',
    'Nie udało się wczytać miast. Zmień zapytanie, aby ponowić.',
  ],
  district: ['Район міста', 'City district', 'Dzielnica'],
  districtError: [
    'Не вдалося прочитати райони. Оберіть місто ще раз.',
    'Could not read districts. Select the city again.',
    'Nie udało się wczytać dzielnic. Wybierz miasto ponownie.',
  ],
  preview: ['Перевірити дані', 'Check details', 'Sprawdź dane'],
  previewError: [
    'Не вдалося перевірити дані. Введені поля збережені у формі.',
    'Could not check details. Your entries remain in the form.',
    'Nie udało się sprawdzić danych. Wpisy pozostają w formularzu.',
  ],
  issues: ['Потрібно виправити', 'Needs attention', 'Do poprawy'],
  structureOk: [
    'Структурна перевірка пройшла',
    'Structure check passed',
    'Sprawdzenie struktury zakończone',
  ],
  structureHint: [
    'Це локальна перевірка. Доступність фото для OLX, платні ліміти та результат модерації перевіряються під час реальної публікації.',
    'This is a local check. OLX photo access, paid limits and moderation are checked during actual publication.',
    'To sprawdzenie lokalne. Dostęp do zdjęć, płatne limity i moderacja są sprawdzane przy rzeczywistej publikacji.',
  ],
  photos: ['Фото', 'Photos', 'Zdjęcia'],
  priceAndPhotos: ['Ціна та фото', 'Price and photos', 'Cena i zdjęcia'],
  price: ['Ціна', 'Price', 'Cena'],
  priceNotSet: ['Не вказано', 'Not set', 'Nie podano'],
  editPrice: ['Змінити ціну', 'Edit price', 'Zmień cenę'],
  editName: ['Змінити назву', 'Edit title', 'Zmień nazwę'],
  partName: ['Назва запчастини', 'Part name', 'Nazwa części'],
  titleTooShort: [
    'Мінімум 16 символів. Бракує ще {count}.',
    'At least 16 characters are required. Add {count} more.',
    'Wymagane jest co najmniej 16 znaków. Brakuje {count}.',
  ],
  titleTooLong: [
    'Максимум 150 символів. Приберіть зайві символи ({count}).',
    'The maximum is 150 characters. Remove {count}.',
    'Limit to 150 znaków. Usuń nadmiarowe znaki ({count}).',
  ],
  withoutPhotos: [
    'Оголошення можна опублікувати без фото.',
    'You can publish the listing without photos.',
    'Możesz opublikować ogłoszenie bez zdjęć.',
  ],
  missingPhotos: [
    'Деякі фото недоступні. Замініть їх у картці запчастини.',
    'Some photos are unavailable. Replace them in the part record.',
    'Niektóre zdjęcia są niedostępne. Zastąp je w karcie części.',
  ],
  coreHint: [
    'Назва й ціна зберігаються в картці запчастини.',
    'The name and price are saved to the part record.',
    'Nazwa i cena są zapisywane w karcie części.',
  ],
  multipleHint: [
    'Можна вибрати кілька значень.',
    'You can choose more than one value.',
    'Możesz wybrać kilka wartości.',
  ],
  searchAttribute: ['Пошук значення', 'Search values', 'Szukaj wartości'],
  stockReference: [
    'Складський артикул',
    'Stock reference',
    'Indeks magazynowy',
  ],
  stockReferenceHint: [
    'Ваш код для обліку деталі, наприклад RZ-001.',
    'Your inventory code for this part, for example RZ-001.',
    'Twój kod ewidencyjny części, na przykład RZ-001.',
  ],
  manufacturerPartNumber: ['OEM-код', 'OEM code', 'Kod OEM'],
  manufacturerPartNumberHint: [
    'Шукайте на деталі або в каталозі виробника.',
    'Find it on the part or in the manufacturer’s catalogue.',
    'Znajdziesz go na części lub w katalogu producenta.',
  ],
  multipleTextHint: [
    'Кожне значення з нового рядка.',
    'Enter each value on a new line.',
    'Każda wartość w nowym wierszu.',
  ],
  unknown: ['Невідомий статус', 'Unknown status', 'Nieznany status'],
  new: ['На модерації', 'Awaiting moderation', 'Oczekuje na moderację'],
  active: ['Активне', 'Active', 'Aktywne'],
  limited: ['Обмежене', 'Limited', 'Ograniczone'],
  removed_by_user: [
    'Зняте користувачем',
    'Removed by seller',
    'Zdjęte przez sprzedawcę',
  ],
  outdated: ['Термін закінчився', 'Expired', 'Wygasłe'],
  unconfirmed: [
    'Потребує підтвердження',
    'Needs confirmation',
    'Wymaga potwierdzenia',
  ],
  unpaid: ['Потрібна оплата', 'Payment required', 'Wymaga płatności'],
  moderated: [
    'Відхилено модерацією',
    'Rejected by moderation',
    'Odrzucone przez moderację',
  ],
  blocked: ['Заблоковане', 'Blocked', 'Zablokowane'],
  disabled: ['Вимкнене', 'Disabled', 'Wyłączone'],
  removed_by_moderator: [
    'Зняте модератором',
    'Removed by moderator',
    'Zdjęte przez moderatora',
  ],
  deleted: ['Видалене', 'Deleted', 'Usunięte'],
  part_unavailable: [
    'Запчастина вже недоступна для публікації.',
    'The part is no longer available for publication.',
    'Część nie jest już dostępna do publikacji.',
  ],
  title_length: [
    'Назва має містити 16–150 символів.',
    'The title must contain 16–150 characters.',
    'Nazwa musi mieć 16–150 znaków.',
  ],
  price_required: [
    'Вкажіть ціну більше нуля.',
    'Set a price greater than zero.',
    'Ustaw cenę większą od zera.',
  ],
  currency_unsupported: [
    'Валюта ціни не підтримується OLX. Автоматичного перерахунку немає.',
    'OLX does not support this currency. There is no automatic conversion.',
    'OLX nie obsługuje tej waluty. Brak automatycznego przeliczania.',
  ],
  photos_required: [
    'Додайте фото в картці запчастини.',
    'Add photos to the part record.',
    'Dodaj zdjęcia w karcie części.',
  ],
  photos_limit: [
    'Фото більше, ніж дозволяє вибрана категорія OLX.',
    'There are more photos than this OLX category permits.',
    'Zdjęć jest więcej, niż pozwala kategoria OLX.',
  ],
  photo_not_public: [
    'Фото мають бути доступні за публічними HTTPS-адресами. Локальні адреси OLX не прочитає.',
    'Photos need public HTTPS URLs. OLX cannot read local addresses.',
    'Zdjęcia wymagają publicznych adresów HTTPS. OLX nie odczyta lokalnych adresów.',
  ],
  description_length: [
    'Опис має містити 80–9000 символів.',
    'The description must contain 80–9,000 characters.',
    'Opis musi mieć 80–9000 znaków.',
  ],
  category_required: [
    'Оберіть категорію OLX.',
    'Choose an OLX category.',
    'Wybierz kategorię OLX.',
  ],
  category_unconfirmed: [
    'Підтвердьте вибір категорії.',
    'Confirm the category.',
    'Potwierdź kategorię.',
  ],
  advertiser_required: [
    'Оберіть тип продавця.',
    'Choose a seller type.',
    'Wybierz typ sprzedawcy.',
  ],
  contact_required: [
    'Вкажіть ім’я контактної особи (до 100 символів).',
    'Enter a contact name (up to 100 characters).',
    'Podaj osobę kontaktową (do 100 znaków).',
  ],
  phone_invalid: [
    'Перевірте телефон (до 30 символів).',
    'Check the phone (up to 30 characters).',
    'Sprawdź telefon (do 30 znaków).',
  ],
  city_required: [
    'Оберіть місто з довідника OLX.',
    'Choose a city from the OLX catalogue.',
    'Wybierz miasto z katalogu OLX.',
  ],
  district_required: [
    'Оберіть район міста.',
    'Choose a district.',
    'Wybierz dzielnicę.',
  ],
  district_invalid: [
    'Це місто не має такого району.',
    'This city does not have that district.',
    'Miasto nie ma takiej dzielnicy.',
  ],
  attribute_required: [
    'Заповніть обов’язкову характеристику.',
    'Complete the required attribute.',
    'Uzupełnij wymaganą cechę.',
  ],
  attribute_invalid: [
    'Перевірте значення характеристики.',
    'Check the attribute value.',
    'Sprawdź wartość cechy.',
  ],
  attribute_unknown: [
    'Характеристика не належить вибраній категорії.',
    'The attribute does not belong to this category.',
    'Cecha nie należy do wybranej kategorii.',
  ],
  compatibility_list_requires_catalog: [
    'Оберіть модель або покоління з каталогу OLX.',
    'Choose a model or generation from the OLX catalogue.',
    'Wybierz model lub generację z katalogu OLX.',
  ],
  clearCompatibilityList: [
    'Очистити список',
    'Clear the list',
    'Wyczyść listę',
  ],
  selectedVehicles: [
    'Вибрано авто · {count}',
    'Vehicles selected · {count}',
    'Wybrane pojazdy · {count}',
  ],
  removeVehicle: ['Видалити {name}', 'Remove {name}', 'Usuń {name}'],
  compatibilityVehicle: [
    'Модель та покоління',
    'Model and generation',
    'Model i generacja',
  ],
  searchBrandModel: [
    'Модель та покоління {make}',
    '{make} model and generation',
    'Model i generacja {make}',
  ],
  compatibilityVehicleSearch: [
    'Введіть марку, модель або покоління',
    'Enter a make, model or generation',
    'Wpisz markę, model lub generację',
  ],
  compatibilityVehicleUnknown: [
    'Назва моделі недоступна',
    'Model name unavailable',
    'Nazwa modelu niedostępna',
  ],
  compatibilityVehicleError: [
    'Не вдалося завантажити каталог авто.',
    'Could not load the vehicle catalogue.',
    'Nie udało się wczytać katalogu pojazdów.',
  ],
  checkIssue: [
    'Перевірте дані оголошення.',
    'Check the advert details.',
    'Sprawdź dane ogłoszenia.',
  ],
})
