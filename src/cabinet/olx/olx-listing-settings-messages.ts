import { defineMessageRows } from '@/i18n'

export const olxListingSettingsMessages = defineMessageRows({
  saveAgain: ['Зберегти ще раз', 'Save again', 'Zapisz ponownie'],
  title: ['Налаштування оголошень', 'Listing settings', 'Ustawienia ogłoszeń'],
  setupCityTitle: [
    'Оберіть місто для нових оголошень',
    'Choose a city for new listings',
    'Wybierz miasto dla nowych ogłoszeń',
  ],
  setupCityHint: [
    'Місто й район підставлятимуться в нові оголошення OLX.',
    'New OLX listings will use this city and district.',
    'Nowe ogłoszenia OLX będą używać tego miasta i dzielnicy.',
  ],
  setupLater: ['Налаштувати пізніше', 'Set up later', 'Ustaw później'],
  contacts: [
    'Контакти й місце',
    'Contact and location',
    'Kontakt i lokalizacja',
  ],
  contactsHint: [
    'Контакти й місце застосовуються до нових оголошень. Наявні оголошення зберігають свої контактні дані й місце.',
    'Contact and location settings apply to new listings. Existing listings keep their contact details and location.',
    'Dane kontaktowe i lokalizacja dotyczą nowych ogłoszeń. Istniejące ogłoszenia zachowują dotychczasowe dane.',
  ],
  contactPhone: ['Телефон', 'Phone', 'Telefon'],
  contactName: ['Ім’я контакту', 'Contact name', 'Imię osoby kontaktowej'],
  cityId: ['Місто', 'City', 'Miasto'],
  districtId: ['Район', 'District', 'Dzielnica'],
  districtHint: [
    'Список залежить від міста.',
    'Districts depend on the city.',
    'Lista dzielnic zależy od miasta.',
  ],
  searchCity: [
    'Введіть від двох літер назви міста',
    'Enter at least two letters of the city name',
    'Wpisz co najmniej dwie litery nazwy miasta',
  ],
  cityResults: ['Міста OLX', 'OLX cities', 'Miasta OLX'],
  noCities: ['Міст не знайдено.', 'No cities found.', 'Nie znaleziono miast.'],
  chooseCity: ['Оберіть місто', 'Choose a city', 'Wybierz miasto'],
  chooseDistrict: ['Оберіть район', 'Choose a district', 'Wybierz dzielnicę'],
  clearCity: [
    'Очистити місто й район',
    'Clear city and district',
    'Wyczyść miasto i dzielnicę',
  ],
  restoreLocation: [
    'Повернути збережене місце',
    'Restore saved location',
    'Przywróć zapisaną lokalizację',
  ],
  unavailable: ['Недоступно', 'Unavailable', 'Niedostępne'],
  notSet: ['Не вказано', 'Not set', 'Nie podano'],
  loading: ['Завантаження…', 'Loading…', 'Wczytywanie…'],
  dictionaryError: [
    'Не вдалося отримати міста й райони з OLX. Інші поля можна змінити й зберегти.',
    'Could not load cities and districts from OLX. You can still edit and save the other fields.',
    'Nie udało się pobrać miast i dzielnic z OLX. Możesz edytować i zapisać pozostałe pola.',
  ],
  dictionaryReadError: [
    'Не вдалося отримати міста й райони з OLX.',
    'Could not load cities and districts from OLX.',
    'Nie udało się pobrać miast i dzielnic z OLX.',
  ],
  citiesError: [
    'Не вдалося знайти міста в довіднику OLX.',
    'Could not search the OLX city directory.',
    'Nie udało się wyszukać miast w katalogu OLX.',
  ],
  descriptionSuffix: [
    'Текст наприкінці опису',
    'Text at the end of the description',
    'Tekst na końcu opisu',
  ],
  suffixHint: [
    'Текст додається до описів нових оголошень і пов’язаних оголошень із чинною синхронізацією.',
    'This text is added to descriptions for new listings and linked listings with active synchronisation.',
    'Tekst jest dodawany do opisów nowych ogłoszeń oraz powiązanych ogłoszeń z aktywną synchronizacją.',
  ],
  price: ['Ціна', 'Price', 'Cena'],
  priceSource: ['Джерело', 'Source', 'Źródło'],
  priceValue: [
    'Ціна продажу з картки запчастини',
    'Sale price from the part record',
    'Cena sprzedaży z karty części',
  ],
  priceAdjustments: [
    'Націнка й курс',
    'Markup and exchange rate',
    'Marża i kurs wymiany',
  ],
  priceAdjustmentsValue: [
    'Ціна передається як є.',
    'The price is sent as entered.',
    'Cena jest przesyłana w podanej wysokości.',
  ],
  readError: [
    'Не вдалося завантажити налаштування оголошень',
    'Could not load listing settings',
    'Nie udało się wczytać ustawień ogłoszeń',
  ],
  readOnly: [
    'Змінювати налаштування може працівник із правом керування інтеграцією OLX.',
    'Changing these settings requires permission to manage the OLX integration.',
    'Zmiana tych ustawień wymaga uprawnień do zarządzania integracją z OLX.',
  ],
  cancel: ['Скасувати', 'Cancel', 'Anuluj'],
  retry: ['Спробувати ще раз', 'Try again', 'Spróbuj ponownie'],
  save: ['Зберегти', 'Save', 'Zapisz'],
  saving: ['Збереження…', 'Saving…', 'Zapisywanie…'],
  saved: [
    'Налаштування збережено.',
    'Settings saved.',
    'Ustawienia zostały zapisane.',
  ],
  saveError: [
    'Не вдалося зберегти налаштування. Введений текст не втрачено — спробуйте ще раз.',
    'Could not save settings. Your changes are still here. Try again.',
    'Nie udało się zapisać ustawień. Wprowadzone zmiany są zachowane. Spróbuj ponownie.',
  ],
  saveDenied: [
    'Для збереження потрібне право керування інтеграцією OLX.',
    'Saving requires permission to manage the OLX integration.',
    'Zapis wymaga uprawnień do zarządzania integracją z OLX.',
  ],
  validationError: [
    'Налаштування не збережено. Виправте позначені поля.',
    'Settings could not be saved. Check the highlighted fields.',
    'Nie udało się zapisać ustawień. Popraw zaznaczone pola.',
  ],
  invalidContactPhone: [
    'Перевірте номер телефону. Вкажіть код країни й повний номер.',
    'Check the phone number. Include the country code and full number.',
    'Sprawdź numer telefonu. Podaj kod kraju i pełny numer.',
  ],
  invalidContactName: [
    'Перевірте ім’я контакту.',
    'Check the contact name.',
    'Sprawdź imię osoby kontaktowej.',
  ],
  invalidCityId: [
    'Оберіть місто з довідника OLX.',
    'Choose a city from the OLX directory.',
    'Wybierz miasto z katalogu OLX.',
  ],
  invalidDistrictId: [
    'Оберіть район для вибраного міста.',
    'Choose a district for the selected city.',
    'Wybierz dzielnicę wybranego miasta.',
  ],
  invalidDescriptionSuffix: [
    'Текст має містити щонайбільше 9000 символів.',
    'Enter up to 9,000 characters.',
    'Wpisz maksymalnie 9000 znaków.',
  ],
})
