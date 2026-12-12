'use server'

import { ApiError, fetchGet, fetchPost } from '@/lib/api'
import { API_ROUTES } from '@/lib/api/apiRoutes'
import { type Result, err, ok } from '@/lib/common'
import type {
  SequenceReleaseSummary,
  SequenceWatcherSummary,
  SimulatePresentationInput,
  SimulatedTaxpayer,
  SimulationResult,
  StagingSimulatorError,
  StagingSimulatorStatus,
} from './types'

const API = 'staging_simulator'
const R = API_ROUTES.STAGING_SIMULATOR

/** El backend responde 404 cuando el simulador está apagado en el ambiente (Producción, o cadena SQL con "prod"). */
const OFF_MESSAGE = 'El simulador está apagado en este ambiente (solo existe en STG).'

async function run<T>(label: string, fn: () => Promise<T>): Promise<Result<T, StagingSimulatorError>> {
  try {
    return ok(await fn())
  } catch (e) {
    if (e instanceof ApiError) {
      return err({
        statusCode: e.status,
        message: e.status === 404 && !e.errorCode ? OFF_MESSAGE : e.message,
        code: e.errorCode,
      })
    }
    console.error(`[${label}] Error:`, e)
    return err({ statusCode: 500, message: 'No pudimos completar la acción del simulador.' })
  }
}

/** Ambiente y a qué le pega de verdad (Stripe test/live, scraper, correos, interruptores de la secuencia). */
export async function getStagingSimulatorStatus(): Promise<Result<StagingSimulatorStatus, StagingSimulatorError>> {
  return run('getStagingSimulatorStatus', () => fetchGet<StagingSimulatorStatus>(R.STATUS, API))
}

/** Declaraciones mensuales de un RFC con lo que el gate de la secuencia 612 ve de cada una. */
export async function getSimulatedTaxpayer(
  rfc: string,
  year?: number,
): Promise<Result<SimulatedTaxpayer, StagingSimulatorError>> {
  return run('getSimulatedTaxpayer', () => fetchGet<SimulatedTaxpayer>(R.DECLARATIONS(rfc.trim().toUpperCase(), year), API))
}

export async function simulatePresentation(
  declarationId: number,
  input: SimulatePresentationInput,
): Promise<Result<SimulationResult, StagingSimulatorError>> {
  return run('simulatePresentation', () => fetchPost<SimulationResult>(R.PRESENT(declarationId), input, API))
}

export async function simulatePayment(declarationId: number): Promise<Result<SimulationResult, StagingSimulatorError>> {
  return run('simulatePayment', () => fetchPost<SimulationResult>(R.PAY(declarationId), {}, API))
}

export async function simulateUnpaid(
  declarationId: number,
  expireCaptureLine: boolean,
): Promise<Result<SimulationResult, StagingSimulatorError>> {
  return run('simulateUnpaid', () => fetchPost<SimulationResult>(R.UNPAID(declarationId), { expireCaptureLine }, API))
}

export async function revertSimulation(
  declarationId: number,
  toStatusId: 15 | 20,
): Promise<Result<SimulationResult, StagingSimulatorError>> {
  return run('revertSimulation', () => fetchPost<SimulationResult>(R.REVERT(declarationId), { toStatusId }, API))
}

/** Barrido 20 → 15 ya (sin esperar los 30 min del cron). `dryRun` solo dice qué liberaría. */
export async function releaseOnHold(
  taxpayerId: number | null,
  dryRun: boolean,
): Promise<Result<SequenceReleaseSummary, StagingSimulatorError>> {
  return run('releaseOnHold', () => fetchPost<SequenceReleaseSummary>(R.RELEASE, { taxpayerId, dryRun }, API))
}

/** Vigilante de cadena SOLO en dry-run: dice qué encolaría, sin encolar nada. */
export async function watcherDryRun(): Promise<Result<SequenceWatcherSummary, StagingSimulatorError>> {
  return run('watcherDryRun', () => fetchPost<SequenceWatcherSummary>(R.WATCHER_DRY_RUN, {}, API))
}
