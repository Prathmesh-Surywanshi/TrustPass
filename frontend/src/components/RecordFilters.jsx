import React from 'react';

export function matchesSearch(query, ...values) {
  const needle = query.trim().toLowerCase();
  return values.some((value) => String(value ?? '').toLowerCase().includes(needle));
}

export default function RecordFilters({ query, onQuery, searchLabel, filters = [] }) {
  const active = query || filters.some((filter) => filter.value);
  return (
    <div className="record-filters" role="group" aria-label="Record filters">
      <input type="search" className="form-input" aria-label={searchLabel} placeholder={searchLabel}
        value={query} onChange={(event) => onQuery(event.target.value)} />
      {filters.map(({ label, value, onChange, options }) => (
        <select key={label} className="form-select" aria-label={label} value={value} onChange={(event) => onChange(event.target.value)}>
          <option value="">All {label.toLowerCase()}</option>
          {options.map((option) => <option key={option} value={option}>{option.replaceAll('_', ' ')}</option>)}
        </select>
      ))}
      {active ? <button type="button" className="btn btn-secondary" onClick={() => {
        onQuery('');
        filters.forEach((filter) => filter.onChange(''));
      }}>Clear filters</button> : null}
    </div>
  );
}

export function useCredentialFilters(records) {
  const [query, setQuery] = React.useState('');
  const [status, setStatus] = React.useState('');
  const [schema, setSchema] = React.useState('');
  const filters = [
    { label: 'Statuses', value: status, onChange: setStatus, options: ['active', 'revoked'] },
    { label: 'Schemas', value: schema, onChange: setSchema, options: [...new Set(records.map((r) => r.schemaType).filter(Boolean))].sort() },
  ];
  const visible = records.filter((r) => (!status || r.status === status) && (!schema || r.schemaType === schema)
    && matchesSearch(query, r.credentialId, r.holderId, r.issuerId, r.schemaType));
  return { visible, controls: { query, onQuery: setQuery, filters } };
}
