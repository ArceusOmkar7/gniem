import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';

import { apiService } from '../../services/api';
import { useStore } from '../../store/useStore';
import { countryCode, countryLabel, useCountries } from '../../hooks/useCountries';
import { SearchableDropdown, type DropdownOption } from './SearchableDropdown';

/** Country, then state, then city. Each level appears once the one above is set. */
export const GeoFilterBar = () => {
  const { dateRange, dateWindowReady, geoFilter, setGeoFilter, scope, setSelectedEvent } = useStore();
  const { countryCode: country, stateName, cityName } = geoFilter;
  const { countries } = useCountries();

  const statesQuery = useQuery({
    queryKey: ['geo-drill', 'states', dateRange[0], dateRange[1], country],
    queryFn: () => apiService.getGeoDrill(dateRange[0], dateRange[1], country, null),
    enabled: !!country && dateWindowReady,
    staleTime: 60_000,
  });

  const citiesQuery = useQuery({
    queryKey: ['geo-drill', 'cities', dateRange[0], dateRange[1], country, stateName],
    queryFn: () => apiService.getGeoDrill(dateRange[0], dateRange[1], country, stateName),
    enabled: !!country && !!stateName && dateWindowReady,
    staleTime: 60_000,
  });

  const stateAvailable = statesQuery.data?.state_available ?? true;

  const countryOptions = useMemo<DropdownOption[]>(
    () => [
      { value: null, label: 'Global' },
      ...countries.map((item) => ({ value: countryCode(item), label: countryLabel(item), count: item.count })),
    ],
    [countries]
  );

  const stateOptions = useMemo<DropdownOption[]>(
    () => [
      { value: null, label: 'All states' },
      ...(statesQuery.data?.items ?? []).map((item) => ({ value: item.name, label: item.name, count: item.count })),
    ],
    [statesQuery.data]
  );

  const cityOptions = useMemo<DropdownOption[]>(
    () => [
      { value: null, label: 'All cities' },
      ...(citiesQuery.data?.items ?? []).map((item) => ({ value: item.name, label: item.name, count: item.count })),
    ],
    [citiesQuery.data]
  );

  return (
    <>
      <SearchableDropdown
        title="Country"
        // An open country narrows the lists too, so the control has to say so.
        value={country ?? scope}
        options={countryOptions}
        placeholder={country ?? scope ?? 'Global'}
        onChange={(value) => {
          setSelectedEvent(null);
          setGeoFilter({ countryCode: value, stateName: null, cityName: null });
        }}
      />
      {country && (
        <SearchableDropdown
          title="State"
          value={stateName}
          options={stateOptions}
          placeholder="All states"
          disabled={!stateAvailable}
          disabledReason={
            statesQuery.data?.state_reason || 'State filtering needs event coordinates. Refresh the recent data to add them.'
          }
          onChange={(value) => setGeoFilter({ countryCode: country, stateName: value, cityName: null })}
        />
      )}
      {country && stateName && (
        <SearchableDropdown
          title="City"
          value={cityName}
          options={cityOptions}
          placeholder="All cities"
          onChange={(value) => setGeoFilter({ countryCode: country, stateName, cityName: value })}
        />
      )}
    </>
  );
};
