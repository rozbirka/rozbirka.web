import { defineMessageRows } from '@/i18n'

/**
 * Screens shown instead of a module: no permission, plan or subscription
 * gates, quota, access errors and the cabinet 404.
 */
export const accessMessages = defineMessageRows({
  loadingModule: [
    'Завантажуємо модуль…',
    'Loading module…',
    'Wczytujemy moduł…',
  ],
  checkingAccess: [
    'Перевіряємо доступ…',
    'Checking access…',
    'Sprawdzamy dostęp…',
  ],
  deniedTitle: ['Недостатньо прав', 'Not enough permissions', 'Brak uprawnień'],
  deniedBody: [
    'Доступ до цього розділу відкриває власник розбірки в «Команді».',
    'The business owner grants access to this section in Team.',
    'Dostęp do tej sekcji nadaje właściciel firmy w sekcji „Zespół”.',
  ],
  quotaTitle: ['Ліміт вичерпано', 'Limit reached', 'Limit wyczerpany'],
  quotaBody: [
    'Ліміт тарифу вичерпано: {used} з {max}. Підвищте тариф або звільніть місце.',
    'Your plan limit is used up: {used} of {max}. Upgrade your plan or free up space.',
    'Limit planu wyczerpany: {used} z {max}. Zmień plan na wyższy lub zwolnij miejsce.',
  ],
  accessErrorTitle: [
    'Не вдалося перевірити доступ',
    'Couldn’t check access',
    'Nie udało się sprawdzić dostępu',
  ],
  accessErrorBody: [
    'Не вдалося отримати ваші права для цієї розбірки. Оновіть сторінку та спробуйте ще раз.',
    'Couldn’t get your permissions for this business. Refresh the page and try again.',
    'Nie udało się pobrać Twoich uprawnień dla tej firmy. Odśwież stronę i spróbuj ponownie.',
  ],
  comparePlans: ['Переглянути тариф', 'View plan', 'Zobacz plan'],
  unavailableTitle: [
    'Розділ поки недоступний',
    'Section not available yet',
    'Sekcja jeszcze niedostępna',
  ],
  unavailableBody: [
    '{module} поки недоступний у вашій розбірці. Посилання запрацює, щойно розділ увімкнуть.',
    '{module} isn’t available for your business yet. The link will work as soon as the section is switched on.',
    'Sekcja „{module}” nie jest jeszcze dostępna w Twojej firmie. Link zadziała, gdy tylko sekcja zostanie włączona.',
  ],
  toDashboard: ['До головної', 'Go to home', 'Na stronę główną'],
  notInCurrentPlan: [
    'Недоступно у поточному тарифі',
    'Not available on your current plan',
    'Niedostępne w obecnym planie',
  ],
  notInPlan: [
    'Недоступно у тарифі {plan}',
    'Not available on the {plan} plan',
    'Niedostępne w planie {plan}',
  ],
  notIncludedTitle: [
    'Розділ «{module}» не входить у ваш тариф',
    '{module} isn’t included in your plan',
    'Sekcja „{module}” nie wchodzi w Twój plan',
  ],
  includedInTitle: [
    'Розділ «{module}» входить у тариф {plan}',
    '{module} is included in the {plan} plan',
    'Sekcja „{module}” wchodzi w plan {plan}',
  ],
  planLockedBody: [
    'Розділ вимкнений тарифом — дані розбірки від цього не змінюються й нікуди не зникають. Щойно тариф дозволить, усе буде на місці.',
    'Your plan has this section switched off — your business data isn’t changed or lost. As soon as your plan allows it, everything will be there.',
    'Sekcja jest wyłączona przez plan — dane firmy się nie zmieniają i nigdzie nie znikają. Gdy plan na to pozwoli, wszystko będzie na miejscu.',
  ],
  planWithModule: [
    'Тариф із цим модулем',
    'Plan with this module',
    'Plan z tym modułem',
  ],
  planRequired: ['Потрібен тариф', 'Plan required', 'Wymagany plan'],
  findingPlan: [
    'Дивимось, який тариф відкриває цей розділ…',
    'Finding the plan that opens this section…',
    'Sprawdzamy, który plan otwiera tę sekcję…',
  ],
  noPlanInCatalogue: [
    'Каталог тарифів не називає тарифу з цим модулем — подивіться повний перелік.',
    'The plan catalogue doesn’t list a plan with this module — see the full list.',
    'Katalog planów nie wymienia planu z tym modułem — zobacz pełną listę.',
  ],
  currentPlan: [
    'Зараз у вас «{plan}».',
    'You’re currently on “{plan}”.',
    'Obecnie masz „{plan}”.',
  ],
  noProration: [
    'Скільки доплатити за залишок періоду, кабінет не рахує — сума буде видна в рахунку Mono.',
    'The cabinet doesn’t calculate the top-up for the rest of the period — you’ll see the amount on the Mono invoice.',
    'Panel nie wylicza dopłaty za resztę okresu — kwota będzie widoczna na rachunku Mono.',
  ],
  switchToPlan: ['Перейти на {plan}', 'Switch to {plan}', 'Przejdź na {plan}'],
  noPlanPitch: [
    'Тариф описаний переліком можливостей і лімітів — розгорнутого опису в ньому немає.',
    'A plan is described by its features and limits — there’s no longer description.',
    'Plan jest opisany listą funkcji i limitów — nie ma w nim szerszego opisu.',
  ],
  onlyThisModule: [
    'Потрібен лише цей модуль?',
    'Only need this module?',
    'Potrzebujesz tylko tego modułu?',
  ],
  writeToUs: ['Напишіть нам', 'Write to us', 'Napisz do nas'],
  weWillHelp: [
    '— підберемо варіант.',
    'and we’ll find an option.',
    '— dobierzemy wariant.',
  ],
  'state.pastDue.chip': [
    'Оплата прострочена',
    'Payment overdue',
    'Zaległa płatność',
  ],
  'state.pastDue.title': [
    'Платіж не пройшов',
    'Payment failed',
    'Płatność nie przeszła',
  ],
  'state.pastDue.body': [
    'Списання за підписку не вдалося. Поки платіж не пройде, частина розділів працює лише на перегляд — дані розбірки лишаються на місці.',
    'The subscription charge didn’t go through. Until it does, some sections are view-only — your business data stays where it is.',
    'Nie udało się pobrać opłaty za subskrypcję. Dopóki płatność nie przejdzie, część sekcji działa tylko w trybie podglądu — dane firmy zostają na miejscu.',
  ],
  'state.blocked.chip': [
    'Доступ призупинено',
    'Access suspended',
    'Dostęp wstrzymany',
  ],
  'state.blocked.title': [
    'Поновіть підписку, щоб відновити доступ',
    'Renew your subscription to restore access',
    'Odnów subskrypcję, aby przywrócić dostęp',
  ],
  'state.blocked.body': [
    'Підписка неактивна. Поновіть її, щоб знову відкрити розділи розбірки.',
    'Your subscription is inactive. Renew it to reopen the business sections.',
    'Twoja subskrypcja jest nieaktywna. Odnów ją, aby ponownie otworzyć sekcje firmy.',
  ],
  'state.cancelled.chip': [
    'Підписку скасовано',
    'Subscription cancelled',
    'Subskrypcja anulowana',
  ],
  'state.cancelled.title': [
    'Підписка скасована — доступ діє до кінця періоду',
    'Subscription cancelled — access lasts until the end of the period',
    'Subskrypcja anulowana — dostęp działa do końca okresu',
  ],
  'state.cancelled.body': [
    'Списань більше не буде. Після завершення сплаченого періоду потрібно поновити підписку, щоб продовжити роботу.',
    'There will be no more charges. Once the paid period ends, renew your subscription to continue working.',
    'Nie będzie więcej obciążeń. Po zakończeniu opłaconego okresu odnów subskrypcję, aby kontynuować pracę.',
  ],
  'state.none.chip': [
    'Підписки ще немає',
    'No subscription yet',
    'Brak subskrypcji',
  ],
  'state.none.title': [
    'Щоб відкрити цей розділ, потрібна підписка',
    'You need a subscription to open this section',
    'Aby otworzyć tę sekcję, potrzebna jest subskrypcja',
  ],
  'state.none.body': [
    'Оформіть тариф — усе, що вже є в розбірці, лишиться на місці й стане доступним одразу після оплати.',
    'Choose a plan — everything already in your business stays put and becomes available straight after payment.',
    'Wybierz plan — wszystko, co już jest w firmie, zostanie na miejscu i będzie dostępne od razu po opłaceniu.',
  ],
  'state.other.chip': [
    'Підписка потребує уваги',
    'Subscription needs attention',
    'Subskrypcja wymaga uwagi',
  ],
  'state.other.title': [
    'Розділ доступний лише після оплати',
    'This section is available only after payment',
    'Sekcja dostępna dopiero po opłaceniu',
  ],
  'state.other.body': [
    'Поки підписка неактивна, цей розділ закритий. Історія платежів і тарифи лишаються відкритими.',
    'While the subscription is inactive, this section is closed. Payment history and plans stay open.',
    'Dopóki subskrypcja jest nieaktywna, ta sekcja jest zamknięta. Historia płatności i plany pozostają otwarte.',
  ],
  triedToOpen: [
    'Ви намагалися відкрити «{module}».',
    'You tried to open {module}.',
    'Próbowano otworzyć sekcję „{module}”.',
  ],
  amountDue: ['Сума до сплати', 'Amount due', 'Kwota do zapłaty'],
  planNotSet: ['тариф не вказано', 'plan not set', 'plan nie podany'],
  nextCharge: ['Наступне списання', 'Next charge', 'Następne obciążenie'],
  noRetryDate: [
    'Дати наступної спроби списання кабінет не показує — є лише дата, на яку призначене списання.',
    'The cabinet doesn’t show the next retry date — only the date the charge is scheduled for.',
    'Panel nie pokazuje daty kolejnej próby obciążenia — jest tylko data, na którą obciążenie zaplanowano.',
  ],
  accessUntil: ['Доступ до', 'Access until', 'Dostęp do'],
  noRetention: [
    'До якої дати зберігаються дані після зупинки підписки — питання до підтримки.',
    'Ask support how long data is kept after a subscription stops.',
    'Do kiedy dane są przechowywane po zatrzymaniu subskrypcji — zapytaj wsparcie.',
  ],
  renewalRequiresPermission: [
    'Керування підпискою недоступне для ваших прав. Зверніться до власника розбірки або підтримки.',
    'Your permissions do not allow subscription management. Contact the business owner or support.',
    'Twoje uprawnienia nie pozwalają zarządzać subskrypcją. Skontaktuj się z właścicielem firmy lub pomocą techniczną.',
  ],
  toSubscription: [
    'Перейти до підписки',
    'Go to subscription',
    'Przejdź do subskrypcji',
  ],
  paymentHistory: ['Історія платежів', 'Payment history', 'Historia płatności'],
  availableNow: [
    'Що доступно зараз',
    'What’s available now',
    'Co jest teraz dostępne',
  ],
  moduleOpen: ['доступний', 'available', 'dostępna'],
  moduleClosed: ['закритий', 'closed', 'zamknięta'],
  availableNowNote: [
    'Перелік зібраний з тих самих правил, за якими кабінет пускає в розділ, — це не обіцянка, а те, що застосується прямо зараз.',
    'This list comes from the same rules the cabinet uses to let you into a section — it’s not a promise, it’s what applies right now.',
    'Lista pochodzi z tych samych reguł, według których panel wpuszcza do sekcji — to nie obietnica, tylko to, co obowiązuje teraz.',
  ],
  paymentQuestions: [
    'Питання щодо оплати —',
    'Payment questions:',
    'Pytania o płatności —',
  ],
  notFoundEyebrow: ['Помилка 404', 'Error 404', 'Błąd 404'],
  notFoundTitle: [
    'Сторінку не знайдено',
    'Page not found',
    'Nie znaleziono strony',
  ],
  notFoundBody: [
    'Можливо, запис видалили або посилання неповне. Спробуйте знайти деталь за номером — або поверніться на головну.',
    'The record may have been deleted or the link is incomplete. Try finding a part by its number — or go back to the home page.',
    'Wpis mógł zostać usunięty albo link jest niepełny. Spróbuj znaleźć część po numerze — albo wróć na stronę główną.',
  ],
  searchParts: ['Пошук запчастин', 'Search parts', 'Szukaj części'],
  searchPartsPlaceholder: [
    'Номер деталі, назва, VIN',
    'Part number, name, VIN',
    'Numer części, nazwa, VIN',
  ],
  find: ['Знайти', 'Find', 'Znajdź'],
  toHome: ['На головну', 'Go to home', 'Na stronę główną'],
  frequentSections: ['Часті розділи', 'Frequent sections', 'Częste sekcje'],
})
