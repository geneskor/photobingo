import type { City } from '../types/game'

const cities = {
  moscow: 'Москва, Царицыно',
  vyksa: 'Выкса',
} as const satisfies Record<City, string>

export const EVENT = {
  title: 'Фотобинго',
  cities,
  citiesLabel: `${cities.moscow} — ${cities.vyksa}`,
  date: '05.12.2026',
} as const

const searchCity = {
  moscow: 'Выксы',
  vyksa: 'Москвы',
} satisfies Record<City, string>

export function getTaskHeading(city: City): string {
  return `Найди человека из ${searchCity[city]}, который…`
}
