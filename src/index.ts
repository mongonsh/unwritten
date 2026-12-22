import Resolver from '@forge/resolver'
import { workspace } from './service'
import { parseRequest } from './validation'
import { actionHandler } from './agent'
import { UserError } from './core/model'
import { needsConsent } from './live/http'
const resolver = new Resolver()
resolver.define('workspace', async ({ payload, context }) => {
  try {
    return { data: await workspace(context.accountId, parseRequest(payload)) }
  } catch (e) {
    if (needsConsent(e)) throw e
    return {
      error:
        e instanceof UserError
          ? e.message
          : 'Workspace unavailable. Check your Atlassian connection and consent.',
    }
  }
})
export const handler = resolver.getDefinitions()
export const searchMaintenanceIssues = actionHandler('searchMaintenanceIssues')
export const getProcedure = actionHandler('getProcedure')
export const getKnowledgeFindings = actionHandler('getKnowledgeFindings')
export const getRecurringFailures = actionHandler('getRecurringFailures')
export const getFindingEvidence = actionHandler('getFindingEvidence')
export const draftProcedureAmendment = actionHandler('draftProcedureAmendment')
export const createReviewTask = actionHandler('createReviewTask')
