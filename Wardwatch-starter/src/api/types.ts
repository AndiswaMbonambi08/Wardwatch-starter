import type { components } from './schema'

// Short names for the types generated from openapi.json.
type Schemas = components['schemas']

export type FaultType = Schemas['FaultType']
export type Fault = Schemas['Fault']
export type FaultPage = Schemas['FaultPage']
export type FaultStatus = Schemas['FaultStatus']
export type FaultUpdate = Schemas['FaultUpdate']
export type Me = Schemas['Me']
export type Role = Schemas['Role']
export type TokenResponse = Schemas['TokenResponse']
