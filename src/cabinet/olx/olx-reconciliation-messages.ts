import { defineMessageRows } from '@/i18n'

export const olxReconciliationMessages = defineMessageRows({
  tab: ['Прив’язування', 'Reconcile adverts', 'Uzgadnianie ogłoszeń'],
  advertsTab: ['Оголошення', 'Adverts', 'Ogłoszenia'],
  advertColumn: ['Оголошення', 'Advert', 'Ogłoszenie'],
  statusColumn: ['Стан на OLX', 'OLX status', 'Stan w OLX'],
  linkColumn: ['Зв’язок з Розбіркою', 'Rozbirka link', 'Powiązanie z Rozbirką'],
  advertsTitle: ['Оголошення на OLX', 'Adverts on OLX', 'Ogłoszenia w OLX'],
  tabs: ['Робота з OLX', 'OLX workspace', 'Obsługa OLX'],
  title: [
    'Прив’язати наявні оголошення OLX',
    'Link existing OLX adverts',
    'Powiąż istniejące ogłoszenia OLX',
  ],
  intro: [
    'Звірте наявні оголошення з каталогом запчастин перед запуском режиму «Усі запчастини». Кожну відповідність обираєте вручну.',
    'Reconcile existing adverts against your parts catalogue before using All parts mode. Choose each match manually.',
    'Uzgodnij istniejące ogłoszenia z katalogiem części przed włączeniem trybu „Wszystkie części”. Każde powiązanie wybierasz ręcznie.',
  ],
  search: [
    'Назва або номер оголошення',
    'Advert title or number',
    'Tytuł lub numer ogłoszenia',
  ],
  all: ['Усі', 'All', 'Wszystkie'],
  unlinked: ['Не прив’язані', 'Unlinked', 'Niepowiązane'],
  linked: ['Прив’язані', 'Linked', 'Powiązane'],
  linkedStatus: ['Прив’язано', 'Linked', 'Powiązano'],
  count: [
    'Завантажено {loaded} · прив’язано {linked}',
    '{loaded} loaded · {linked} linked',
    'Wczytano {loaded} · powiązano {linked}',
  ],
  accountCount: [
    'Переглянуто {reviewed} з {total} · прив’язано {linked}',
    '{reviewed} of {total} reviewed · {linked} linked',
    'Sprawdzono {reviewed} z {total} · powiązano {linked}',
  ],
  accountUnlinked: [
    '{count} без зв’язку',
    '{count} unlinked',
    '{count} bez powiązania',
  ],
  loadMore: ['Завантажити ще', 'Load more', 'Wczytaj więcej'],
  searchScope: [
    'Пошук охоплює завантажені оголошення.',
    'Search covers adverts you have loaded.',
    'Wyszukiwanie obejmuje wczytane ogłoszenia.',
  ],
  noMatches: [
    'Серед завантажених оголошень збігів немає.',
    'No matches among loaded adverts.',
    'Brak wyników wśród wczytanych ogłoszeń.',
  ],
  noMatchesAll: [
    'Збігів не знайдено.',
    'No matches found.',
    'Nie znaleziono wyników.',
  ],
  empty: [
    'На акаунті OLX немає оголошень',
    'This OLX account has no adverts',
    'Konto OLX nie ma ogłoszeń',
  ],
  loadError: [
    'Не вдалося отримати оголошення з OLX',
    'Couldn’t get adverts from OLX',
    'Nie udało się pobrać ogłoszeń z OLX',
  ],
  loadHint: [
    'Повторіть запит, щоб продовжити звірку.',
    'Retry the request to continue reconciliation.',
    'Ponów próbę, aby kontynuować uzgadnianie.',
  ],
  chooseFirst: [
    'Оберіть оголошення зі списку.',
    'Choose an advert from the list.',
    'Wybierz ogłoszenie z listy.',
  ],
  matchingPart: ['Відповідна запчастина', 'Matching part', 'Pasująca część'],
  advert: ['«{title}» · № {id}', '“{title}” · No. {id}', '„{title}” · nr {id}'],
  link: ['Прив’язати', 'Link', 'Powiąż'],
  skip: ['Пропустити оголошення', 'Skip advert', 'Pomiń ogłoszenie'],
  skipHint: [
    'Якщо відповідної запчастини немає, пропустіть оголошення. Воно залишиться без зв’язку.',
    'If there is no matching part, skip the advert. It will stay unlinked.',
    'Jeśli nie ma pasującej części, pomiń ogłoszenie. Pozostanie bez powiązania.',
  ],
  linkTitle: [
    'Прив’язати оголошення?',
    'Link this advert?',
    'Powiązać ogłoszenie?',
  ],
  pair: ['{advert} → {part}', '{advert} → {part}', '{advert} → {part}'],
  linkContent: [
    'Ціна, заголовок, опис і фото синхронізуватимуться з Розбірки.',
    'Price, title, description and photos will sync from Rozbirka.',
    'Cena, tytuł, opis i zdjęcia będą synchronizowane z Rozbirki.',
  ],
  keepContact: [
    'Телефон і місто залишаться такими, як в оголошенні зараз.',
    'The advert keeps its existing phone number and city.',
    'Numer telefonu i miasto pozostaną takie jak w ogłoszeniu.',
  ],
  keepInactive: [
    'Вручну деактивоване оголошення залишиться неактивним.',
    'Manually deactivated adverts stay inactive.',
    'Ogłoszenie wyłączone ręcznie pozostanie nieaktywne.',
  ],
  linkSuccess: [
    'Оголошення прив’язано.',
    'Advert linked.',
    'Powiązano ogłoszenie.',
  ],
  linkError: [
    'Не вдалося прив’язати оголошення. Спробуйте ще раз.',
    'Couldn’t link the advert. Try again.',
    'Nie udało się powiązać ogłoszenia. Spróbuj ponownie.',
  ],
  selectAnother: [
    'Ця запчастина вже має оголошення OLX або публікацію в роботі. Оберіть іншу.',
    'This part already has an OLX advert or a publication in progress. Choose another part.',
    'Ta część ma już ogłoszenie OLX lub trwa jej publikacja. Wybierz inną część.',
  ],
  advertUsed: [
    'Це оголошення вже прив’язане. Оновіть список.',
    'This advert is already linked. Refresh the list.',
    'To ogłoszenie jest już powiązane. Odśwież listę.',
  ],
  viewPartsRequired: [
    'Для прив’язування потрібен доступ до списку запчастин.',
    'Linking requires access to the parts list.',
    'Powiązanie wymaga dostępu do listy części.',
  ],
  writeRequired: [
    'Для прив’язування потрібен дозвіл на публікацію в OLX.',
    'Linking requires OLX publishing access.',
    'Powiązanie wymaga dostępu do publikacji w OLX.',
  ],
  manageRequired: [
    'Завершити звірку може працівник із правом керувати інтеграцією OLX.',
    'Completing reconciliation requires permission to manage the OLX integration.',
    'Zakończenie uzgadniania wymaga uprawnień do zarządzania integracją OLX.',
  ],
  complete: [
    'Завершити звірку',
    'Complete reconciliation',
    'Zakończ uzgadnianie',
  ],
  completeTitle: [
    'Завершити звірку?',
    'Complete reconciliation?',
    'Zakończyć uzgadnianie?',
  ],
  consequence: [
    'Після звірки режим «Усі запчастини» можна буде ввімкнути окремо. Неприв’язані оголошення можуть продублюватися після його ввімкнення.',
    'You can switch on All parts mode separately after reconciliation. Unlinked adverts could be duplicated when that mode is enabled.',
    'Po uzgodnieniu możesz osobno włączyć tryb „Wszystkie części”. Po jego włączeniu niepowiązane ogłoszenia mogą zostać zdublowane.',
  ],
  moreToReview: [
    'У списку є ще сторінки OLX. Переконайтеся, що переглянули потрібні оголошення.',
    'OLX has more pages. Check that you have reviewed the adverts you need.',
    'W OLX są kolejne strony. Sprawdź, czy przejrzano potrzebne ogłoszenia.',
  ],
  completeError: [
    'Не вдалося зберегти завершення звірки. Спробуйте ще раз.',
    'Couldn’t save reconciliation. Try again.',
    'Nie udało się zapisać zakończenia uzgadniania. Spróbuj ponownie.',
  ],
  accountChanged: [
    'Підключення OLX змінилося. Оновіть сторінку й продовжте звірку.',
    'The OLX connection changed. Reload the page to continue reconciliation.',
    'Połączenie z OLX uległo zmianie. Odśwież stronę i kontynuuj uzgadnianie.',
  ],
  completed: [
    'Звірку завершено.',
    'Reconciliation complete.',
    'Uzgadnianie zakończone.',
  ],
})
