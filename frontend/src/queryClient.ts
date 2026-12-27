import { QueryClient, type Query } from '@tanstack/react-query'
import { ApiError } from './lib/api'

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Une réponse du serveur est définitive ; seul un serveur injoignable mérite un second essai.
      retry: (failures, error) => failures < 1 && error instanceof ApiError && error.status === 0,
      networkMode: 'always',
    },
    mutations: { networkMode: 'always' },
  },
})

let pipelineLocks = 0

/** Pendant un glisser-déposer, le pipeline n'est pas rechargé. */
export function lockPipeline() {
  pipelineLocks += 1
  return () => {
    pipelineLocks -= 1
  }
}

/** Après chaque écriture : tout est relu, sauf le pipeline en cours de glissement. */
export function refreshAll(except?: (query: Query) => boolean) {
  void queryClient.invalidateQueries({
    predicate: (query) =>
      !(pipelineLocks > 0 && query.queryKey[0] === 'pipeline') && !except?.(query),
  })
}
