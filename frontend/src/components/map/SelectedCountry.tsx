import { Layer, Source } from 'react-map-gl/mapbox';

import { useStore } from '../../store/useStore';
import { useCountries } from '../../hooks/useCountries';
import { mapPalette } from '../../lib/mapStyle';

/**
 * Outlines the country whose dossier is open and tints the one under the pointer. Boundaries come from Mapbox's own
 * tileset, matched by English name because GDELT codes are FIPS, not ISO.
 */
export const SelectedCountry = () => {
  const { selectedCountry, hoveredCountry, isDarkTheme } = useStore();
  const { nameOf } = useCountries();
  const plainName = (code: string | null) => (code ? nameOf(code).replace(/\s*\([A-Z0-9]{2,3}\)$/, '') : '');
  const name = plainName(selectedCountry);
  const lit = [name, plainName(hoveredCountry)];
  const { ink } = mapPalette(isDarkTheme);

  return (
    <Source id="country-boundaries" type="vector" url="mapbox://mapbox.country-boundaries-v1">
      <Layer
        id="selected-country-fill"
        type="fill"
        source-layer="country_boundaries"
        beforeId="road-label-simple"
        filter={['in', ['get', 'name_en'], ['literal', lit]]}
        paint={{ 'fill-color': ink, 'fill-opacity': 0.12 }}
      />
      <Layer
        id="selected-country-line"
        type="line"
        source-layer="country_boundaries"
        beforeId="road-label-simple"
        filter={['==', ['get', 'name_en'], name]}
        paint={{ 'line-color': ink, 'line-width': 1.25 }}
      />
    </Source>
  );
};
