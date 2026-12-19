import type { InventoryZoneQuery, SectionListOptions } from './inventory'
import type { RequestOptions } from './contracts'
import type { UpdateBusinessRequest } from './business'
import type { CustomerInput } from './customers'
import type { AddIntakePartRequest } from './intakes'
import type { UpdateOnboardingRequest } from './onboarding'
import type { ConfirmPayment } from './orders'
import type { ImportMapping, ImportRule } from './part-imports'
import type { CreatePartRequest } from './parts'
import type { UpdateLanguageRequest } from './types'
import type { LateCarrierPayment } from './delivery'
import type { NovaPoshtaSetupConfiguration } from './nova-poshta-setup'
import type { ShipmentDraft } from './shipping'

/**
 * The adapters deliberately send a subset of Core's fields. An extra property
 * is easy to overlook when a DTO is forwarded as a variable. Check its keys
 * here and verify the actual request in the corresponding adapter test.
 * Review these lists against the controller DTO when the API changes.
 */
type Check<Allowed, Sent extends Allowed> = Sent
type QueryFields<T> = Exclude<keyof T, keyof RequestOptions>

export type ContractAlignment = [
  Check<
    'activeOnly' | 'archivedOnly' | 'warehouseId',
    QueryFields<InventoryZoneQuery>
  >,
  Check<
    'activeOnly' | 'archivedOnly' | 'includePartCounts' | 'zoneId',
    QueryFields<SectionListOptions>
  >,
  Check<
    | 'categoryId'
    | 'condition'
    | 'inventoryZoneIds'
    | 'name'
    | 'notes'
    | 'oemCode'
    | 'partType'
    | 'photoKeys'
    | 'publicDescription'
    | 'quantity'
    | 'unit',
    keyof AddIntakePartRequest
  >,
  Check<
    | 'rules'
    | 'schemaVersion'
    | 'skippedFields'
    | 'source'
    | 'transformVersion'
    | 'version',
    keyof ImportMapping
  >,
  Check<
    | 'acceptNumericText'
    | 'constant'
    | 'separator'
    | 'sources'
    | 'target'
    | 'transforms'
    | 'useDisplay',
    keyof ImportRule
  >,
  Check<
    | 'carBrand'
    | 'carId'
    | 'carModel'
    | 'carYear'
    | 'categoryId'
    | 'compatibilities'
    | 'condition'
    | 'desiredSalePrice'
    | 'externalCode'
    | 'intakeId'
    | 'inventoryZoneIds'
    | 'name'
    | 'notes'
    | 'oemCode'
    | 'partType'
    | 'photoKeys'
    | 'publicDescription'
    | 'quantity'
    | 'sourceType'
    | 'unit',
    keyof CreatePartRequest
  >,
  Check<'accountId' | 'amount' | 'currency', keyof ConfirmPayment>,
  Check<
    | 'accountingCurrency'
    | 'city'
    | 'countryCode'
    | 'documentLanguage'
    | 'logoUrl'
    | 'name'
    | 'requireDeliveryDeposit'
    | 'timeZoneId',
    keyof UpdateBusinessRequest
  >,
  Check<
    | 'building'
    | 'city'
    | 'countryCode'
    | 'name'
    | 'notes'
    | 'phone'
    | 'postcode'
    | 'street',
    keyof CustomerInput
  >,
  Check<'codCashRegisterId' | 'sender', keyof NovaPoshtaSetupConfiguration>,
  Check<
    | 'declaredValueUah'
    | 'description'
    | 'dispatchPointId'
    | 'parcels'
    | 'payerType'
    | 'recipient',
    keyof ShipmentDraft
  >,
  Check<
    | 'accountId'
    | 'amountUah'
    | 'existingCashTransactionId'
    | 'feeUah'
    | 'shipmentId'
    | 'verificationNote',
    keyof LateCarrierPayment
  >,
  Check<'deferred' | 'dismissed', keyof UpdateOnboardingRequest>,
  Check<'language', keyof UpdateLanguageRequest>,
  Check<
    { deferred?: boolean | null; dismissed?: boolean | null },
    UpdateOnboardingRequest
  >,
  Check<{ language?: string | null }, UpdateLanguageRequest>,
]
