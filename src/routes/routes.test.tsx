import { render } from '@testing-library/react'
import { isValidElement, type ReactElement, type ReactNode } from 'react'
import { describe, expect, it } from 'vitest'
import { matchRoutes } from 'react-router'
import { createAppRoutes } from './routes'

const cabinetRoute = () =>
  createAppRoutes(false).find((route) => route.path === '/app/:tenant')!

const loadRoute = async (route: NonNullable<ReturnType<typeof cabinetRoute>>) =>
  (route.lazy as () => Promise<{ element: ReactNode }>)()

const elementTypeNames = (node: ReactNode): string[] => {
  if (!isValidElement(node)) return []
  const type = node.type
  const name =
    typeof type === 'function'
      ? type.name
      : typeof type === 'string'
        ? type
        : ''
  const children = (node.props as { children?: ReactNode }).children
  return [name, ...elementTypeNames(children)]
}

describe('production route boundary', () => {
  it('opens the cabinet not-found screen for the removed batch-entry URL in both environments', async () => {
    for (const includePrototypeRoutes of [false, true]) {
      const matches = matchRoutes(
        createAppRoutes(includePrototypeRoutes),
        '/app/demo/intakes/intake-1/parts/batch',
      )
      const route = matches?.at(-1)?.route
      expect(route?.path).toBe('*')
      const loaded = await loadRoute(route!)
      expect(elementTypeNames(loaded.element)).toEqual([
        'CabinetNotFoundScreen',
      ])
    }
  })
  it('omits prototype routes in production', () => {
    const paths = createAppRoutes(false).map((route) => route.path)
    expect(paths).not.toContain('/screens')
    expect(paths).not.toContain('/screens/header')
  })

  it('keeps prototype routes in development', () => {
    const paths = createAppRoutes(true).map((route) => route.path)
    expect(paths).toContain('/screens')
    expect(paths).toContain('/screens/header')
  })

  it('omits retired ROZ-13 product routes in production and development', () => {
    for (const includePrototypeRoutes of [false, true]) {
      const paths = createAppRoutes(includePrototypeRoutes).map(
        (route) => route.path,
      )
      expect(paths).not.toContain('/oblik-avtozapchastyn')
      expect(paths).not.toContain('/oblik-prodazhiv-avtozapchastyn')
    }
  })

  it('omits retired marketplace routes in production and development', () => {
    for (const includePrototypeRoutes of [false, true]) {
      const paths = createAppRoutes(includePrototypeRoutes).map(
        (route) => route.path,
      )
      expect(paths).not.toContain('/marketplace')
      expect(paths).not.toContain('/marketplace/listings/:slugOrId')
      expect(paths).not.toContain('/marketplace/shops/:slug')
    }
  })

  it('keeps resumable invitation and scan deep links in production', () => {
    const paths = createAppRoutes(false).map((route) => route.path)
    expect(paths).toContain('/invite/:code')
    expect(paths).toContain('/scan/:qrCode')
  })

  it.each([
    ['/connect/chatgpt', 'ChatGptConsent'],
    ['/connect/chatgpt/access', 'ChatGptAccess'],
    ['/connect/chatgpt/approval', 'ChatGptApproval'],
  ])('requires login for %s', async (path, screen) => {
    const route = createAppRoutes(false).find((route) => route.path === path)
    const { element } = await loadRoute(route!)
    expect(elementTypeNames(element)).toEqual(['RequireAuth', screen])
  })

  it('registers the cabinet parent and lazy children', () => {
    const app = cabinetRoute()
    const childPaths = app?.children?.map((route) => route.path)

    expect(app?.lazy).toEqual(expect.any(Function))
    expect(childPaths).toContain('dashboard')
    expect(childPaths).toContain('inventory/zones/:zoneId')
    expect(childPaths).toContain('inventory/sections/:sectionId')
    expect(childPaths).toContain('settings/billing/plans')
    expect(childPaths).toContain('settings/billing/payments')
    expect(app?.children?.at(-1)?.path).toBe('*')
    expect(
      app?.children
        ?.filter((route) => route.path !== undefined)
        .every((route) => route.lazy !== undefined),
    ).toBe(true)
  })

  it('mounts the responsive cabinet shell inside the tenant provider', async () => {
    const loaded = await loadRoute(cabinetRoute())

    expect(elementTypeNames(loaded.element)).toEqual([
      'RequireAuth',
      'CabinetProvider',
      'CabinetShell',
    ])
  })

  it.each([
    ['dashboard', 'DashboardScreen'],
    ['inventory', 'InventoryScreen'],
    ['inventory/sessions/new', 'InventoryScreen'],
    ['inventory/sessions/:sessionId', 'InventoryScreen'],
    ['inventory/warehouses/:warehouseId', 'LegacyWarehouseRedirect'],
    ['inventory/zones/:zoneId', 'LegacyWarehouseRedirect'],
    ['inventory/sections/:sectionId', 'LegacyWarehouseRedirect'],
    ['parts/:partId/inventory', 'WarehousesScreen'],
    ['warehouses', 'WarehousesScreen'],
    ['warehouses/:warehouseId', 'WarehousesScreen'],
    ['warehouses/:warehouseId/unassigned', 'WarehousesScreen'],
    ['warehouses/zones/:zoneId', 'WarehousesScreen'],
    ['warehouses/sections/:sectionId', 'WarehousesScreen'],
    ['cars', 'CarsScreen'],
    ['cars/new', 'CarsScreen'],
    ['cars/:carId', 'CarsScreen'],
    ['cars/:carId/edit', 'CarsScreen'],
    ['intakes', 'IntakesScreen'],
    ['intakes/new', 'IntakesScreen'],
    ['intakes/:intakeId', 'IntakesScreen'],
    ['intakes/:intakeId/edit', 'IntakesScreen'],
    ['intakes/:intakeId/parts/new', 'IntakesScreen'],
    ['parts', 'PartsScreen'],
    ['parts/new', 'PartsScreen'],
    ['parts/:partId', 'PartsScreen'],
    ['parts/:partId/edit', 'PartsScreen'],
    ['parts/:partId/olx', 'PartsScreen'],
    ['olx', 'OlxAlphaScreen'],
    ['olx/messages', 'OlxAlphaScreen'],
    ['olx/reconcile', 'OlxAlphaScreen'],
    ['olx/queue', 'OlxAlphaScreen'],
    ['settings/integrations/olx', 'OlxAlphaScreen'],
    ['settings/integrations/olx/listing', 'OlxAlphaScreen'],
    ['scan', 'ScannerScreen'],
    ['stickers', 'StickersScreen'],
    ['customers', 'CustomersScreen'],
    ['customers/new', 'CustomersScreen'],
    ['customers/:customerId', 'CustomersScreen'],
    ['customers/:customerId/edit', 'CustomersScreen'],
    ['orders', 'OrdersScreen'],
    ['orders/new', 'OrdersScreen'],
    ['orders/:orderId', 'OrdersScreen'],
    ['orders/:orderId/items/new', 'OrdersScreen'],
    ['sales/waybills', 'WaybillsScreen'],
    ['sales/waybills/:shipmentId', 'WaybillsScreen'],
    ['cash', 'CashScreen'],
    ['cash/new', 'CashScreen'],
    ['cash/:registerId', 'CashScreen'],
    ['cash/:registerId/edit', 'CashScreen'],
    ['settings/billing/overview', 'SubscriptionScreen'],
    ['settings/billing/plans', 'PlansScreen'],
    ['settings/billing/payments', 'PaymentsScreen'],
    ['settings/profile', 'ProfileScreen'],
    ['settings/business', 'BusinessSettingsScreen'],
    ['settings/integrations/:integrationId', 'NovaPoshtaScreen'],
    ['settings/integrations/:integrationId/connect', 'NovaPoshtaConnectScreen'],
    ['reports', 'ReportsScreen'],
    ['team', 'TeamScreen'],
  ])(
    'loads %s through its distinct released screen',
    async (path, screenName) => {
      const route = cabinetRoute().children?.find(
        (child) => child.path === path,
      )
      const loaded = await loadRoute(route!)
      const element = loaded.element as ReactElement<{
        screen?: { displayName?: string; name?: string }
      }>

      expect(
        element.props.screen?.displayName ?? element.props.screen?.name,
      ).toBe(screenName)
    },
  )
})

it('keeps personal account controls outside tenant and entitlement providers', async () => {
  const route = createAppRoutes(false).find(
    (item) => item.path === '/account/security',
  )!
  const loaded = await loadRoute(route)
  expect(elementTypeNames(loaded.element)).toEqual([
    'RequireAuth',
    'AccountSecurityScreen',
  ])
})

it('selects the sticker mode before enforcing module access', async () => {
  const route = cabinetRoute().children!.find(
    (child) => child.path === 'stickers',
  )!
  const loaded = await loadRoute(route)
  expect(elementTypeNames(loaded.element)).toEqual(['StickersModuleBoundary'])
})

it.each(['light', 'dark'])(
  'uses the saved %s theme while a route module loads',
  (theme) => {
    localStorage.setItem('rozbirka.theme', theme)
    try {
      const { container } = render(<>{cabinetRoute().hydrateFallbackElement}</>)
      expect(document.body).toHaveAttribute('data-theme', theme)
      expect(container.querySelector('[aria-busy="true"]')).toHaveClass(
        'bg-app-canvas',
      )
    } finally {
      localStorage.removeItem('rozbirka.theme')
    }
  },
)
