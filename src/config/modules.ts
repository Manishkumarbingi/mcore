import type { ComponentType } from 'react'
import {
  BillAlertsIcon,
  ExpensesIcon,
  IpoCheckIcon,
  IpoTrackerIcon,
  PlannerIcon,
  RecipeBookIcon,
  type IconProps,
} from '../assets/icons'

export type ModuleId =
  | 'gmp-tracker'
  | 'bills'
  | 'expenses'
  | 'recipes'
  | 'ipo-check'
  | 'planner'
export type ModuleLayoutMode = 'in-app-webview' | 'native'

export interface HomeAppModule {
  id: ModuleId
  title: string
  categoryLabel: string
  description: string
  keywords: readonly string[]
  mode: ModuleLayoutMode
  url?: string
  Icon: ComponentType<IconProps>
}

export const MAX_PINNED_HOME_SLOTS = 5
export const TOTAL_CORE_DESK_SLOTS = 6 // 5 customizable feature slots + 1 permanent "More" slot

export const HOME_MODULES: readonly HomeAppModule[] = [
  {
    id: 'gmp-tracker',
    title: 'IPO Tracker',
    categoryLabel: 'Markets',
    description: 'Live Mainboard & SME IPO dashboard, subscription status, and GMP trends.',
    keywords: ['ipo', 'gmp', 'market', 'stocks', 'allotment', 'subscription', 'pulse'],
    mode: 'in-app-webview',
    url: import.meta.env.DEV
      ? '/manish-ipo-pulse/'
      : 'https://manishkumarbingi.github.io/manish-ipo-pulse/',
    Icon: IpoTrackerIcon,
  },
  {
    id: 'bills',
    title: 'Bill Alerts',
    categoryLabel: 'Reminders',
    description: 'Offline 11:00 AM reminders for monthly, yearly, recharge & one-time bills.',
    keywords: ['bills', 'due', 'reminder', 'alerts', 'credit card', 'electricity', 'recharge'],
    mode: 'native',
    Icon: BillAlertsIcon,
  },
  {
    id: 'expenses',
    title: 'Expenses',
    categoryLabel: 'Finance Notes',
    description: '6 auto-saving note pads for bank bills, credit cards, misc, and investments.',
    keywords: ['expenses', 'notes', 'bank', 'credit card', 'investments', 'misc', 'spend'],
    mode: 'native',
    Icon: ExpensesIcon,
  },
  {
    id: 'recipes',
    title: 'Recipe Book',
    categoryLabel: 'Kitchen',
    description: 'Personal recipes organized by Biryani, Air Fryer, Curries & custom categories.',
    keywords: ['recipe', 'food', 'cooking', 'biryani', 'air fryer', 'curries', 'kitchen'],
    mode: 'native',
    Icon: RecipeBookIcon,
  },
  {
    id: 'ipo-check',
    title: 'IPO Check',
    categoryLabel: 'Allotments',
    description: 'Multi-PAN IPO allotment checker across MUFG Intime, KFintech, Bigshare & SME registrars.',
    keywords: ['ipo', 'allotment', 'pan', 'check', 'status', 'mufg', 'kfintech', 'bigshare', 'shares'],
    mode: 'native',
    Icon: IpoCheckIcon,
  },
  {
    id: 'planner',
    title: 'Planner',
    categoryLabel: 'Schedule',
    description: 'Monthly calendar for multi-day events (9:00 AM alerts) and scheduled daily tasks.',
    keywords: ['planner', 'calendar', 'tasks', 'events', 'todo', 'schedule', 'month', 'reminder'],
    mode: 'native',
    Icon: PlannerIcon,
  },
] as const

export const DEFAULT_PINNED_MODULE_IDS: readonly ModuleId[] = HOME_MODULES.slice(
  0,
  MAX_PINNED_HOME_SLOTS,
).map((m) => m.id)

export function getModuleById(id: string): HomeAppModule | undefined {
  return HOME_MODULES.find((m) => m.id === id)
}

export function isValidModuleId(id: string): id is ModuleId {
  return HOME_MODULES.some((m) => m.id === id)
}
