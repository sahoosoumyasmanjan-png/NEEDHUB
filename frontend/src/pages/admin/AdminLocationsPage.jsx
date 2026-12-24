import { useCallback, useEffect, useState } from 'react';
import { Building2, MapPin, Package, RefreshCw, Search, ShieldCheck, Wrench } from 'lucide-react';
import api from '../../api';
import {
  AdminEmptyState,
  AdminErrorState,
  AdminLoadingState,
  AdminPageHeader,
  AdminStatCard,
} from '../../components/admin/AdminUI';

export default function AdminLocationsPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [districtFilter, setDistrictFilter] = useState('');

  const fetchLocations = useCallback(async () => {
    try {
      const response = await api.get('/admin/locations/summary');
      setData(response.data.data);
      setError('');
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to load location coverage data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchLocations();
  }, [fetchLocations]);

  if (loading) return <AdminLoadingState message="Loading Odisha locations and activity counts…" />;
  if (error) return <AdminErrorState message={error} onRetry={() => { setLoading(true); fetchLocations(); }} />;

  const cities = data?.cities || [];
  const districts = data?.districts || [];
  const totals = data?.totals || {};

  const filtered = cities.filter((city) => {
    const matchesSearch = !search.trim()
      || `${city.name} ${city.district}`.toLowerCase().includes(search.toLowerCase());
    const matchesDistrict = !districtFilter || city.district === districtFilter;
    return matchesSearch && matchesDistrict;
  });

  return (
    <div>
      <AdminPageHeader
        kicker="Regional Coverage"
        title="Locations"
        subtitle="Supported Odisha districts and towns with live marketplace counts from MongoDB."
        actions={(
          <button type="button" className="adm-btn adm-btn-soft" onClick={() => { setLoading(true); fetchLocations(); }}>
            <RefreshCw size={15} /> Refresh
          </button>
        )}
      />

      <section className="adm-stats-grid">
        <AdminStatCard label="Districts Covered" value={totals.districts ?? 0} hint="Across Odisha" icon={Building2} accent="blue" />
        <AdminStatCard label="Cities & Towns" value={totals.cities ?? 0} hint="Active service zones" icon={MapPin} accent="purple" />
        <AdminStatCard label="Verified Providers" value={totals.verifiedProviders ?? 0} hint="Mapped to cities" icon={ShieldCheck} accent="green" />
        <AdminStatCard label="Active Services" value={totals.activeServices ?? 0} hint="Published locally" icon={Wrench} accent="cyan" />
        <AdminStatCard label="Active Listings" value={totals.activeListings ?? 0} hint="Products available" icon={Package} accent="amber" />
      </section>

      <section className="adm-card">
        <div className="adm-toolbar">
          <div className="adm-search-box">
            <Search size={16} aria-hidden="true" />
            <input
              type="search"
              placeholder="Search city or district…"
              aria-label="Search locations"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
          <select
            className="adm-select"
            aria-label="Filter by district"
            value={districtFilter}
            onChange={(event) => setDistrictFilter(event.target.value)}
          >
            <option value="">All districts</option>
            {districts.map((dist) => <option key={dist.name} value={dist.name}>{dist.name}</option>)}
          </select>
          <span style={{ fontSize: 12.5, color: '#6b7893', fontWeight: 600 }}>
            {filtered.length} cities shown
          </span>
        </div>

        {!filtered.length ? (
          <AdminEmptyState icon={MapPin} title="No locations found" message="Try another city or district name." />
        ) : (
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>City / Town</th>
                  <th>District</th>
                  <th>State</th>
                  <th>Verified Providers</th>
                  <th>Active Services</th>
                  <th>Active Listings</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((city) => (
                  <tr key={`${city.district}-${city.name}`}>
                    <td><strong>{city.name}</strong></td>
                    <td>{city.district}</td>
                    <td>Odisha</td>
                    <td><strong>{city.providers}</strong></td>
                    <td><strong>{city.services}</strong></td>
                    <td><strong>{city.listings}</strong></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
