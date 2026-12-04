import { useCallback, useEffect, useRef, useState } from 'react'
import type { TaskId } from '../types/game'

export type GameRoute =
  | { screen: 'welcome' | 'city' | 'board' | 'reset' }
  | { screen: 'task'; taskId: TaskId }
  | { screen: 'finish'; celebrate: boolean }
  | { screen: 'collage'; fromFinish: boolean }

type Entry = { route: GameRoute; session: string; round: number; depth: number }

export function useGameNavigation() {
  const [session] = useState(() => `${Date.now()}-${Math.random()}`)
  const [entry, setEntry] = useState<Entry>({ route: { screen: 'welcome' }, session, round: -1, depth: 0 })
  const current = useRef(entry)
  const backing = useRef(false)

  const show = useCallback((next: Entry) => {
    backing.current = false
    current.current = next
    setEntry(next)
  }, [])

  const navigate = useCallback((route: GameRoute, round: number, mode: 'push' | 'replace' | 'root' = 'push') => {
    const depth = mode === 'root' ? 0 : current.current.depth + (mode === 'push' ? 1 : 0)
    const next = { route, session, round, depth }
    if (mode === 'push') history.pushState({ photobingo: next }, '')
    else history.replaceState({ photobingo: next }, '')
    show(next)
  }, [session, show])

  const back = useCallback((fallback: GameRoute, round: number, steps = 1) => {
    if (backing.current) return
    if (current.current.round === round && current.current.depth >= steps) {
      backing.current = true
      history.go(-steps)
    } else {
      navigate(fallback, round, 'root')
    }
  }, [navigate])

  useEffect(() => {
    function restore(event: PopStateEvent) {
      const next = event.state?.photobingo as Entry | undefined
      if (next?.session !== session) {
        show({ route: { screen: 'welcome' }, session, round: -1, depth: 0 })
        return
      }

      const route = next.route.screen === 'finish' ? { ...next.route, celebrate: false } : next.route
      show({ ...next, route })
    }

    window.addEventListener('popstate', restore)
    return () => window.removeEventListener('popstate', restore)
  }, [session, show])

  return { entry, current, navigate, back }
}
