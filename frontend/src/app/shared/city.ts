/**
 * City colours, the app's one use of hue. The idea comes from Morocco's petits taxis, which each
 * city paints its own colour. Casablanca (red), Rabat (blue), Marrakech (ochre) and Tanger (light
 * blue) follow the real cabs; the other cities are our own choice, picked to stay distinguishable.
 *
 * `ink` is the text colour on top (at least 4.5:1). The colour is never the only cue: the name is
 * always written next to it or on it.
 */
export interface CityColor { fill: string; ink: string }

const DARK = '#141617';
const LIGHT = '#ffffff';

const CITY_COLORS: Record<string, CityColor> = {
  Casablanca: { fill: '#c8242f', ink: LIGHT },
  Rabat: { fill: '#1f5fbf', ink: LIGHT },
  Tanger: { fill: '#1a9fb8', ink: DARK },
  Marrakech: { fill: '#d39a2a', ink: DARK },
  Oujda: { fill: '#93407f', ink: LIGHT },
  Fès: { fill: '#0f7a55', ink: LIGHT },
  Agadir: { fill: '#e06a1f', ink: DARK },
  Kénitra: { fill: '#4a6b8a', ink: LIGHT },
};

/** Any other place (or none) is neutral grey rather than a made-up hue. */
const OTHER: CityColor = { fill: '#5a5f63', ink: LIGHT };

export function cityColor(city: string | null | undefined): CityColor {
  return (city && CITY_COLORS[city]) || OTHER;
}
