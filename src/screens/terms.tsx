import type { Locale } from '@/i18n'
import { LegalPage } from './legal-page'

// Working copy for review before publication. The Ukrainian text is the source.
interface Terms {
  title: string
  version: string
  notice?: string
  sections: [string, string][]
  privacy: string
  contact: string
}

const terms: Record<Locale, Terms> = {
  uk: {
    title: 'Умови користування Rozbirka',
    version: 'Версія від 28 грудня 2026 р.',
    sections: [
      [
        'Призначення сервісу',
        'Ці умови стосуються користування сайтом, застосунками та інтеграціями Rozbirka. Сервіс допомагає вести облік автомобілів, запчастин, складу, клієнтів і замовлень. Якщо ви дієте від імені компанії, переконайтеся, що маєте відповідні повноваження.',
      ],
      [
        'Акаунт і команда',
        'Використовуйте власний акаунт. Зберігайте коди входу в таємниці. Адміністратор розбірки керує правами команди. Якщо ви помітили сторонній доступ, повідомте адміністратора й підтримку Rozbirka.',
      ],
      [
        'Дані та дозволені дії',
        'Додавайте лише ті дані, фото й документи, які ви маєте право використовувати. Перевіряйте точність цін, залишків і контактів клієнтів. Не обходьте обмеження доступу, не намагайтеся отримати чужі дані й не перешкоджайте роботі сервісу.',
      ],
      [
        'ChatGPT та інші інтеграції',
        'Ви вирішуєте, які зовнішні сервіси підключати. Для ChatGPT виберіть розбірку й рівень доступу. Дозвіл на зміни дає змогу виконувати дії в межах вашої ролі, зокрема оновлювати дані одразу для кількох запчастин. Перевіряйте перелік записів і нові значення перед виконанням. Відкликання доступу зупиняє подальші запити через це підключення. Уже виконані зміни залишаються в системі.',
      ],
      [
        'Підписка й оплата',
        'Перед оплатою перевірте тариф, вартість, період і умови продовження підписки. Керуйте підпискою там, де її оформили. Видалення особистого акаунта саме по собі не скасовує підписку компанії або підписку в магазині застосунків.',
      ],
      [
        'Замовлення та відповідальність',
        'Ви відповідаєте за зміст оголошень, узгодження ціни, стан запчастин і виконання домовленостей з покупцями. Якщо під час операції стався збій, перевірте її статус у Rozbirka та підключеному сервісі перед повторною спробою.',
      ],
      [
        'Припинення доступу',
        'Ви можете відключити інтеграції або видалити особистий акаунт у налаштуваннях. Спільні записи розбірки, зокрема історія замовлень, можуть зберігатися після видалення акаунта.',
      ],
      [
        'Зміни умов і підтримка',
        'На цій сторінці ми публікуємо актуальну редакцію умов і дату її оновлення. Щоб дізнатися, як ми обробляємо дані, ознайомтеся з політикою конфіденційності.',
      ],
    ],
    privacy: 'Політика конфіденційності',
    contact: 'З питань користування сервісом пишіть на',
  },
  'en-GB': {
    title: 'Rozbirka terms of service',
    version: 'Version of 28 December 2026',
    notice:
      'This translation is provided for convenience. If it differs from the Ukrainian original, the Ukrainian version applies.',
    sections: [
      [
        'About the service',
        'These terms cover the Rozbirka website, apps and integrations. Rozbirka helps you keep records of vehicles, parts, stock, customers and orders. If you act for a business, make sure you have authority to do so.',
      ],
      [
        'Account and team',
        'Use your own account. Keep sign-in codes private. Your business administrator manages team permissions. If you notice unauthorised access, tell the administrator and Rozbirka support.',
      ],
      [
        'Data and permitted use',
        'Only add data, photos and documents you have the right to use. Check prices, stock levels and customer contact details for accuracy. Do not bypass access controls, try to obtain other people’s data without permission or disrupt the service.',
      ],
      [
        'ChatGPT and other integrations',
        'You choose which external services to connect. For ChatGPT, select a business and an access level. Write access allows actions within your role, including changes to multiple parts at once. Check the affected records and new values before proceeding. Revoking access stops further requests through that connection. Completed changes remain in place.',
      ],
      [
        'Subscriptions and payments',
        'Before paying, check the plan, price, billing period and renewal terms. Manage the subscription where you purchased it. Deleting your personal account does not cancel a business or app store subscription.',
      ],
      [
        'Orders and responsibilities',
        'You are responsible for your listings, agreed prices, the condition of parts and fulfilling your agreements with buyers. If an operation fails, check its status in Rozbirka and the connected service before trying again.',
      ],
      [
        'Ending access',
        'You can disconnect integrations or delete your personal account in settings. Shared business records, including order history, may remain after account deletion.',
      ],
      [
        'Updates and support',
        'We publish the current terms and their revision date on this page. See our privacy policy for details of how we handle data.',
      ],
    ],
    privacy: 'Privacy policy',
    contact: 'For help with the service, email',
  },
  pl: {
    title: 'Warunki korzystania z Rozbirka',
    version: 'Wersja z 28 grudnia 2026 r.',
    notice:
      'To tłumaczenie udostępniamy dla wygody. Jeśli różni się od ukraińskiego oryginału, obowiązuje wersja ukraińska.',
    sections: [
      [
        'Przeznaczenie usługi',
        'Warunki dotyczą strony internetowej, aplikacji i integracji Rozbirka. Serwis pomaga prowadzić ewidencję pojazdów, części, stanów magazynowych, klientów i zamówień. Jeśli działasz w imieniu firmy, upewnij się, że masz do tego upoważnienie.',
      ],
      [
        'Konto i zespół',
        'Korzystaj z własnego konta. Zachowaj kody logowania w tajemnicy. Administrator firmy zarządza uprawnieniami zespołu. Jeśli zauważysz nieuprawniony dostęp, powiadom administratora i zespół wsparcia Rozbirka.',
      ],
      [
        'Dane i dozwolone działania',
        'Dodawaj tylko dane, zdjęcia i dokumenty, z których masz prawo korzystać. Sprawdzaj ceny, stany magazynowe i dane kontaktowe klientów. Nie omijaj zabezpieczeń, nie próbuj uzyskać dostępu do cudzych danych bez upoważnienia i nie zakłócaj działania serwisu.',
      ],
      [
        'ChatGPT i inne integracje',
        'Decydujesz, które usługi zewnętrzne połączyć z kontem. Dla ChatGPT wybierz firmę i poziom dostępu. Prawo do wprowadzania zmian pozwala wykonywać działania w ramach Twojej roli, w tym aktualizować wiele części naraz. Sprawdź listę rekordów i nowe wartości przed wykonaniem operacji. Cofnięcie dostępu blokuje dalsze żądania przez to połączenie. Wprowadzone zmiany pozostają w systemie.',
      ],
      [
        'Subskrypcja i płatności',
        'Przed zapłatą sprawdź plan, cenę, okres rozliczeniowy i zasady odnowienia. Zarządzaj subskrypcją w miejscu zakupu. Usunięcie konta osobistego nie anuluje subskrypcji firmy ani subskrypcji w sklepie z aplikacjami.',
      ],
      [
        'Zamówienia i odpowiedzialność',
        'Odpowiadasz za treść ogłoszeń, uzgodnione ceny, stan części i realizację ustaleń z kupującymi. Jeśli operacja się nie powiedzie, przed ponowną próbą sprawdź jej stan w Rozbirka i połączonej usłudze.',
      ],
      [
        'Zakończenie dostępu',
        'W ustawieniach możesz odłączyć integracje lub usunąć konto osobiste. Wspólne dane firmy, w tym historia zamówień, mogą pozostać po usunięciu konta.',
      ],
      [
        'Zmiany warunków i wsparcie',
        'Na tej stronie publikujemy aktualne warunki i datę ich zmiany. Informacje o przetwarzaniu danych znajdziesz w polityce prywatności.',
      ],
    ],
    privacy: 'Polityka prywatności',
    contact: 'W sprawach dotyczących usługi napisz na adres',
  },
}

export function TermsScreen() {
  return (
    <LegalPage>
      {(language) => {
        const copy = terms[language]
        return (
          <>
            <p className="rz-eyebrow m-0" lang="en">
              Terms of Service
            </p>
            <h1 className="rz-h-page mt-1.5">{copy.title}</h1>
            <p className="text-app-muted mt-1 mb-0">{copy.version}</p>
            {copy.notice && (
              <p className="rz-notice rz-notice--info mt-4 mb-0">
                {copy.notice}
              </p>
            )}
            <div className="prose-content text-(length:--rz-fs-input) text-app-ink mt-6 space-y-8 leading-relaxed">
              {copy.sections.map(([title, text], index) => (
                <section key={title}>
                  <h2 className="rz-h-title mb-3">
                    {index + 1}. {title}
                  </h2>
                  <p>{text}</p>
                </section>
              ))}
              <p>
                {copy.contact}{' '}
                <a
                  className="underline underline-offset-2"
                  href="mailto:support@rozbirka.com"
                >
                  support@rozbirka.com
                </a>
                .
              </p>
              <a
                className="inline-block underline underline-offset-2"
                href="/privacy"
              >
                {copy.privacy}
              </a>
            </div>
          </>
        )
      }}
    </LegalPage>
  )
}
