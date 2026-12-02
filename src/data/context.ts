import { createContext, useContext } from 'react'
import type { CrmData } from './types'

export type Mutation = () => PromiseLike<{ error: { message: string } | null }>
export const CrmContext = createContext<(CrmData & { refresh: () => Promise<void>; mutate: (operation: Mutation) => Promise<void> }) | null>(null)
export function useCrm() {
  const context = useContext(CrmContext)
  if (!context) throw new Error('CRM data is not available')
  return context
}
