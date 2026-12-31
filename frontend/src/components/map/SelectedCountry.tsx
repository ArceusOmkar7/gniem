import { Layer, Source } from 'react-map-gl/mapbox';

import { useStore } from '../../store/useStore';
import { useCountries } from '../../hooks/useCountries';
import { mapPalette } from '../../lib/mapStyle';

/**
 * Outlines the country whose dossier is open. Boundaries come from Mapbox's own
 * tileset, matched by English name because GDELT codes are FIPS, not ISO.
 */
export const SelectedCountry = () => {
  const { selectedCountry, isDarkTheme } = useStore();
  const { nameOf } = useCountries();
  const name = selectedCountry ? nameOf(selectedCountry).replace(/\s*\([A-Z0-9]{2,3}\)$/, '') : '';
  const { volume } = mapPalette(isDarkTheme);

  return (
    <Source id="country-boundaries" type="vector" url="mapbox://mapbox.country-boundaries-v1">
      <Layer
        id="selected-country-fill"
        type="fill"
        source-layer="country_boundaries"
        beforeId="road-label-simple"
        filter={['==', ['get', 'name_en'], name]}
        paint={{ 'fill-color': volume, 'fill-opacity': 0.08 }}
      />
      <Layer
        id="selected-country-line"
        type="line"
        source-layer="country_boundaries"
        beforeId="road-label-simple"
        filter={['==', ['get', 'name_en'], name]}
        paint={{ 'line-color': volume, 'line-width': 1.75 }}
      />
    </Source>
  );
};
