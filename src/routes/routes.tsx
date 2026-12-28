import { Navigate, type RouteObject } from 'react-router'
import type { ComponentType } from 'react'
import App from '@/App'
import { LocaleOverride } from '@/i18n/LocaleProvider'
import { RedirectIfAuth, RequireAuth } from '@/auth/guards'
import { RouteError } from './route-error'
import { RouteLoadingFallback } from './route-loading-fallback'
import type { CabinetModuleScreenProps } from '@/cabinet/ModuleBoundary'
import {
  cabinetModules,
  type CabinetModuleKey,
} from '@/cabinet/module-registry'

const hydrateFallbackElement = <RouteLoadingFallback />

const cabinetModuleRoute = (module: CabinetModuleKey): RouteObject => ({
  path: cabinetModules[module].routeSegment.slice(1),
  hydrateFallbackElement,
  lazy: async () => {
    const { CabinetModuleRoute } = await import('@/cabinet/ModuleBoundary')
    return {
      element: <CabinetModuleRoute module={module} />,
    }
  },
})

const cabinetScreenRoute = (
  module: CabinetModuleKey,
  loadScreen: () => Promise<ComponentType<CabinetModuleScreenProps>>,
  path = cabinetModules[module].routeSegment.slice(1),
): RouteObject => ({
  path,
  hydrateFallbackElement,
  lazy: async () => {
    const [{ ModuleBoundary }, Screen] = await Promise.all([
      import('@/cabinet/ModuleBoundary'),
      loadScreen(),
    ])
    return { element: <ModuleBoundary module={module} screen={Screen} /> }
  },
})

const releasedCabinetRoutes: Partial<Record<CabinetModuleKey, RouteObject>> = {
  dashboard: cabinetScreenRoute('dashboard', async () => {
    const { DashboardScreen } =
      await import('@/cabinet/dashboard/DashboardScreen')
    return DashboardScreen
  }),
  reports: cabinetScreenRoute('reports', async () => {
    const { ReportsScreen } = await import('@/cabinet/reports/ReportsScreen')
    return ReportsScreen
  }),
  team: cabinetScreenRoute('team', async () => {
    const { TeamScreen } = await import('@/cabinet/team/TeamScreen')
    return TeamScreen
  }),
  billing: cabinetScreenRoute('billing', async () => {
    const { SubscriptionScreen } =
      await import('@/cabinet/billing/subscription-screen')
    return SubscriptionScreen
  }),
  plans: cabinetScreenRoute('plans', async () => {
    const { PlansScreen } = await import('@/cabinet/billing/plans-screen')
    return PlansScreen
  }),
  payments: cabinetScreenRoute('payments', async () => {
    const { PaymentsScreen } = await import('@/cabinet/billing/payments-screen')
    return PaymentsScreen
  }),
  profile: cabinetScreenRoute('profile', async () => {
    const { ProfileScreen } = await import('@/cabinet/profile/profile-screen')
    return ProfileScreen
  }),
  cars: cabinetScreenRoute('cars', async () => {
    const { CarsScreen } = await import('@/cabinet/cars/CarsScreen')
    return CarsScreen
  }),
  intakes: cabinetScreenRoute('intakes', async () => {
    const { IntakesScreen } = await import('@/cabinet/intakes/IntakesScreen')
    return IntakesScreen
  }),
  parts: cabinetScreenRoute('parts', async () => {
    const { PartsScreen } = await import('@/cabinet/parts/PartsScreen')
    return PartsScreen
  }),
  warehouses: cabinetScreenRoute('warehouses', async () => {
    const { WarehousesScreen } =
      await import('@/cabinet/warehouses/WarehousesScreen')
    return WarehousesScreen
  }),
  inventory: cabinetScreenRoute('inventory', async () => {
    const { InventoryScreen } =
      await import('@/cabinet/inventory/InventoryScreen')
    return InventoryScreen
  }),
  stickers: {
    path: cabinetModules.stickers.routeSegment.slice(1),
    hydrateFallbackElement,
    lazy: async () => {
      const [{ StickersModuleBoundary }, { StickersScreen }] =
        await Promise.all([
          import('@/cabinet/stickers/StickersModuleBoundary'),
          import('@/cabinet/stickers/StickersScreen'),
        ])
      return { element: <StickersModuleBoundary screen={StickersScreen} /> }
    },
  },
  customers: cabinetScreenRoute('customers', async () => {
    const { CustomersScreen } =
      await import('@/cabinet/customers/CustomersScreen')
    return CustomersScreen
  }),
  orders: cabinetScreenRoute('orders', async () => {
    const { OrdersScreen } = await import('@/cabinet/orders/OrdersScreen')
    return OrdersScreen
  }),
  waybills: cabinetScreenRoute('waybills', async () => {
    const { WaybillsScreen } = await import('@/cabinet/waybills/WaybillsScreen')
    return WaybillsScreen
  }),
  cash: cabinetScreenRoute('cash', async () => {
    const { CashScreen } = await import('@/cabinet/cash/CashScreen')
    return CashScreen
  }),
  olx: cabinetScreenRoute('olx', async () => {
    const { OlxAlphaScreen } = await import('@/cabinet/olx/OlxAlphaScreen')
    return OlxAlphaScreen
  }),
  integrations: cabinetScreenRoute('integrations', async () => {
    const { IntegrationsScreen } =
      await import('@/cabinet/integrations/IntegrationsScreen')
    return IntegrationsScreen
  }),
  business: cabinetScreenRoute('business', async () => {
    const { BusinessSettingsScreen } =
      await import('@/cabinet/business/business-settings-screen')
    return BusinessSettingsScreen
  }),
}

const commerceDetailRoutes: RouteObject[] = [
  ...[
    'warehouses/:warehouseId',
    'warehouses/:warehouseId/unassigned',
    'warehouses/zones/:zoneId',
    'warehouses/sections/:sectionId',
  ].map((path) =>
    cabinetScreenRoute(
      'warehouses',
      async () => {
        const { WarehousesScreen } =
          await import('@/cabinet/warehouses/WarehousesScreen')
        return WarehousesScreen
      },
      path,
    ),
  ),
  ...[
    'inventory/warehouses/:warehouseId',
    'inventory/zones/:zoneId',
    'inventory/sections/:sectionId',
  ].map((path) =>
    cabinetScreenRoute(
      'warehouses',
      async () => {
        const { LegacyWarehouseRedirect } =
          await import('@/cabinet/warehouses/LegacyWarehouseRedirect')
        return LegacyWarehouseRedirect
      },
      path,
    ),
  ),
  ...[
    'inventory/sessions/new',
    'inventory/sessions/:sessionId',
    'inventory/sessions/:sessionId/results',
    'inventory/sessions/:sessionId/audit',
    'inventory/sessions/:sessionId/journal/:zoneId',
  ].map((path) =>
    cabinetScreenRoute(
      'inventory',
      async () => {
        const { InventoryScreen } =
          await import('@/cabinet/inventory/InventoryScreen')
        return InventoryScreen
      },
      path,
    ),
  ),
  ...['cars/new', 'cars/:carId', 'cars/:carId/edit'].map((path) =>
    cabinetScreenRoute(
      'cars',
      async () => {
        const { CarsScreen } = await import('@/cabinet/cars/CarsScreen')
        return CarsScreen
      },
      path,
    ),
  ),
  ...[
    'intakes/new',
    'intakes/:intakeId',
    'intakes/:intakeId/edit',
    'intakes/:intakeId/parts/new',
  ].map((path) =>
    cabinetScreenRoute(
      'intakes',
      async () => {
        const { IntakesScreen } =
          await import('@/cabinet/intakes/IntakesScreen')
        return IntakesScreen
      },
      path,
    ),
  ),
  ...['parts/imports', 'parts/imports/:importId'].map((path) =>
    cabinetScreenRoute(
      'parts',
      async () => {
        const { ImportScreen } = await import('@/cabinet/imports/ImportScreen')
        return ImportScreen
      },
      path,
    ),
  ),
  ...[
    'parts/new',
    'parts/:partId',
    'parts/:partId/edit',
    'parts/:partId/olx',
  ].map((path) =>
    cabinetScreenRoute(
      'parts',
      async () => {
        const { PartsScreen } = await import('@/cabinet/parts/PartsScreen')
        return PartsScreen
      },
      path,
    ),
  ),
  cabinetScreenRoute(
    'warehouses',
    async () => {
      const { WarehousesScreen } =
        await import('@/cabinet/warehouses/WarehousesScreen')
      return WarehousesScreen
    },
    'parts/:partId/inventory',
  ),
  cabinetScreenRoute(
    'parts',
    async () => {
      const { ScannerScreen } = await import('@/cabinet/scanners/ScannerScreen')
      return ScannerScreen
    },
    'scan',
  ),
  cabinetScreenRoute(
    'olx',
    async () => {
      const { OlxAlphaScreen } = await import('@/cabinet/olx/OlxAlphaScreen')
      return OlxAlphaScreen
    },
    'settings/integrations/olx',
  ),
  cabinetScreenRoute(
    'olx',
    async () => {
      const { OlxAlphaScreen } = await import('@/cabinet/olx/OlxAlphaScreen')
      return OlxAlphaScreen
    },
    'settings/integrations/olx/listing',
  ),
  cabinetScreenRoute(
    'olx',
    async () => {
      const { OlxAlphaScreen } = await import('@/cabinet/olx/OlxAlphaScreen')
      return OlxAlphaScreen
    },
    'olx/messages',
  ),
  cabinetScreenRoute(
    'olx',
    async () => {
      const { OlxAlphaScreen } = await import('@/cabinet/olx/OlxAlphaScreen')
      return OlxAlphaScreen
    },
    'olx/reconcile',
  ),
  cabinetScreenRoute(
    'olx',
    async () => {
      const { OlxAlphaScreen } = await import('@/cabinet/olx/OlxAlphaScreen')
      return OlxAlphaScreen
    },
    'olx/queue',
  ),
  cabinetScreenRoute(
    'olx',
    async () => {
      const { OlxLegacyRedirect } = await import('@/cabinet/olx/OlxAlphaScreen')
      return OlxLegacyRedirect
    },
    'olx-alpha',
  ),
  cabinetScreenRoute(
    'integrations',
    async () => {
      const { NovaPoshtaScreen } =
        await import('@/cabinet/integrations/NovaPoshtaScreen')
      return NovaPoshtaScreen
    },
    'settings/integrations/:integrationId',
  ),
  // The connection wizard is a page of its own, outside the carrier's tabs.
  cabinetScreenRoute(
    'integrations',
    async () => {
      const { NovaPoshtaConnectScreen } =
        await import('@/cabinet/integrations/NovaPoshtaConnectScreen')
      return NovaPoshtaConnectScreen
    },
    'settings/integrations/:integrationId/connect',
  ),
  // Every tab of the carrier screen is its own route, so a link into the
  // diagnostics opens the diagnostics rather than the overview.
  ...[
    'settings/integrations/:integrationId/dispatch-points',
    'settings/integrations/:integrationId/webhook',
    'settings/integrations/:integrationId/settings',
  ].map((path) =>
    cabinetScreenRoute(
      'integrations',
      async () => {
        const { NovaPoshtaScreen } =
          await import('@/cabinet/integrations/NovaPoshtaScreen')
        return NovaPoshtaScreen
      },
      path,
    ),
  ),
  ...[
    'customers/new',
    'customers/:customerId',
    'customers/:customerId/edit',
  ].map((path) =>
    cabinetScreenRoute(
      'customers',
      async () => {
        const { CustomersScreen } =
          await import('@/cabinet/customers/CustomersScreen')
        return CustomersScreen
      },
      path,
    ),
  ),
  ...['orders/new', 'orders/:orderId', 'orders/:orderId/items/new'].map(
    (path) =>
      cabinetScreenRoute(
        'orders',
        async () => {
          const { OrdersScreen } = await import('@/cabinet/orders/OrdersScreen')
          return OrdersScreen
        },
        path,
      ),
  ),
  cabinetScreenRoute(
    'waybills',
    async () => {
      const { WaybillsScreen } =
        await import('@/cabinet/waybills/WaybillsScreen')
      return WaybillsScreen
    },
    'sales/waybills/:shipmentId',
  ),
  ...['cash/new', 'cash/:registerId', 'cash/:registerId/edit'].map((path) =>
    cabinetScreenRoute(
      'cash',
      async () => {
        const { CashScreen } = await import('@/cabinet/cash/CashScreen')
        return CashScreen
      },
      path,
    ),
  ),
]

const cabinetChildren = (): RouteObject[] => [
  { index: true, element: <Navigate to="dashboard" replace /> },
  ...Object.keys(cabinetModules).map((module) => {
    const key = module as CabinetModuleKey
    return releasedCabinetRoutes[key] ?? cabinetModuleRoute(key)
  }),
  ...commerceDetailRoutes,
  {
    path: '*',
    hydrateFallbackElement,
    lazy: async () => {
      const { CabinetNotFoundScreen } =
        await import('@/cabinet/screens/not-found')
      return { element: <CabinetNotFoundScreen /> }
    },
  },
]

const chatGptRoute = (
  path: string,
  load: () => Promise<{ default: ComponentType }>,
): RouteObject => ({
  path,
  hydrateFallbackElement,
  lazy: async () => {
    const { default: Screen } = await load()
    return {
      element: (
        <RequireAuth>
          <Screen />
        </RequireAuth>
      ),
    }
  },
})

export function createAppRoutes(
  includePrototypeRoutes: boolean,
  legalScreens?: { privacy: ComponentType; terms: ComponentType },
): RouteObject[] {
  const routes: RouteObject[] = [
    // Each landing URL has one fixed language (`/` uk, `/en`, `/pl`): pin it
    // so hydration matches the prerendered HTML and <html lang> stays
    // truthful. Legal pages restore the chosen language after hydration.
    {
      path: '/',
      element: (
        <LocaleOverride locale="uk">
          <App />
        </LocaleOverride>
      ),
    },
    {
      path: '/en',
      element: (
        <LocaleOverride locale="en-GB">
          <App />
        </LocaleOverride>
      ),
    },
    {
      path: '/pl',
      element: (
        <LocaleOverride locale="pl">
          <App />
        </LocaleOverride>
      ),
    },
    {
      path: '/privacy',
      ...(legalScreens
        ? { Component: legalScreens.privacy }
        : {
            hydrateFallbackElement,
            lazy: async () => ({
              Component: (await import('@/screens/privacy')).PrivacyScreen,
            }),
          }),
    },
    {
      path: '/terms',
      ...(legalScreens
        ? { Component: legalScreens.terms }
        : {
            hydrateFallbackElement,
            lazy: async () => ({
              Component: (await import('@/screens/terms')).TermsScreen,
            }),
          }),
    },
    {
      path: '/login',
      hydrateFallbackElement,
      lazy: async () => {
        const { LoginScreen } = await import('@/screens/login')
        return {
          element: (
            <RedirectIfAuth>
              <LoginScreen />
            </RedirectIfAuth>
          ),
        }
      },
    },
    chatGptRoute(
      '/connect/chatgpt',
      () => import('@/screens/chatgpt/ChatGptConsent'),
    ),
    chatGptRoute(
      '/connect/chatgpt/access',
      () => import('@/screens/chatgpt/ChatGptAccess'),
    ),
    chatGptRoute(
      '/connect/chatgpt/approval',
      () => import('@/screens/chatgpt/ChatGptApproval'),
    ),
    {
      path: '/account/security',
      hydrateFallbackElement,
      lazy: async () => {
        const { AccountSecurityScreen } =
          await import('@/screens/account-security')
        return {
          element: (
            <RequireAuth>
              <AccountSecurityScreen />
            </RequireAuth>
          ),
        }
      },
    },
    {
      path: '/account',
      hydrateFallbackElement,
      lazy: async () => {
        const { AccountScreen } = await import('@/screens/account')
        return {
          element: (
            <RequireAuth>
              <AccountScreen />
            </RequireAuth>
          ),
        }
      },
    },
    {
      path: '/app/:tenant',
      hydrateFallbackElement,
      children: cabinetChildren(),
      lazy: async () => {
        const [{ CabinetProvider }, { CabinetShell }] = await Promise.all([
          import('@/cabinet/CabinetContext'),
          import('@/cabinet/CabinetShell'),
        ])
        return {
          element: (
            <RequireAuth>
              <CabinetProvider>
                <CabinetShell />
              </CabinetProvider>
            </RequireAuth>
          ),
        }
      },
    },
    {
      path: '/invite/:code',
      hydrateFallbackElement,
      lazy: async () => {
        const { InviteScreen } = await import('@/screens/invite')
        return { element: <InviteScreen /> }
      },
    },
    {
      path: '/scan/:qrCode',
      hydrateFallbackElement,
      lazy: async () => {
        const { ScanResumeScreen } = await import('@/screens/scan-resume')
        return {
          element: (
            <RequireAuth>
              <ScanResumeScreen />
            </RequireAuth>
          ),
        }
      },
    },
  ]

  if (includePrototypeRoutes) {
    routes.push(
      {
        path: '/screens',
        hydrateFallbackElement,
        lazy: async () => {
          const { ScreensIndex } = await import('@/screens')
          return { element: <ScreensIndex /> }
        },
      },
      {
        path: '/screens/header',
        hydrateFallbackElement,
        lazy: async () => {
          const { HeaderScreen } = await import('@/screens/header')
          return { element: <HeaderScreen /> }
        },
      },
    )
  }

  // The boundary must be available even if the route's own import fails.
  return routes.map((route) => ({ ErrorBoundary: RouteError, ...route }))
}
