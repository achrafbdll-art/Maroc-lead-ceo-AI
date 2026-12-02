import { useState, useMemo } from 'react';
import { Download, Upload, RefreshCw, ArrowUpDown, ExternalLink, Search } from 'lucide-react';
import { PROSPECT_STATUSES } from '../../shared/schemas.ts';
import type { Prospect, ProspectStatus } from '../../shared/types.ts';

export function ProspectsTablePage({
  prospects,
  cities,
  onOpenProspect,
  onRefresh,
}: {
  prospects: Prospect[];
  cities: Array<{ name: string }>;
  onOpenProspect: (id: string) => void;
  onRefresh: () => void;
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [cityFilter, setCityFilter] = useState('Toutes');
  const [statusFilter, setStatusFilter] = useState('Tous');
  const [demoFilter, setDemoFilter] = useState<'all' | 'real' | 'demo'>('all');
  const [sortBy, setSortBy] = useState<'score' | 'confidence' | 'date'>('score');
  const [sortDir, setSortDir] = useState<'desc' | 'asc'>('desc');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [showCsvModal, setShowCsvModal] = useState(false);
  const [csvInput, setCsvInput] = useState(
    'Entreprise,Secteur,Ville,Site web,Téléphone,Email,Source\nClinique Exemple,Clinique & Cabinet médical,Casablanca,,0522123456,,https://annuaire.ma/clinique-exemple'
  );
  const [feedback, setFeedback] = useState<string | null>(null);
  const [reanalyzingId, setReanalyzingId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return prospects
      .filter((p) => {
        if (cityFilter !== 'Toutes' && p.city !== cityFilter) return false;
        if (statusFilter !== 'Tous' && p.status !== statusFilter) return false;
        if (demoFilter === 'real' && p.is_demo) return false;
        if (demoFilter === 'demo' && !p.is_demo) return false;
        if (!q) return true;
        return (
          p.company_name.toLowerCase().includes(q) ||
          p.sector.toLowerCase().includes(q) ||
          p.city.toLowerCase().includes(q) ||
          (p.website || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        let diff = 0;
        if (sortBy === 'score') diff = a.commercial_score - b.commercial_score;
        else if (sortBy === 'confidence') diff = a.confidence_score - b.confidence_score;
        else diff = a.collection_date.localeCompare(b.collection_date);
        return sortDir === 'desc' ? -diff : diff;
      });
  }, [prospects, searchQuery, cityFilter, statusFilter, demoFilter, sortBy, sortDir]);

  const toggleSort = (col: 'score' | 'confidence' | 'date') => {
    if (sortBy === col) {
      setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortBy(col);
      setSortDir('desc');
    }
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === filtered.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filtered.map((p) => p.id));
    }
  };

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleBulkStatus = async (status: ProspectStatus) => {
    if (selectedIds.length === 0) return;
    await Promise.all(
      selectedIds.map((id) =>
        fetch(`/api/prospects/${id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status, note: 'Action groupée depuis le tableau' }),
        })
      )
    );
    setSelectedIds([]);
    setFeedback(`${selectedIds.length} prospect(s) mis à jour (${status}).`);
    onRefresh();
  };

  const handleReanalyze = async (id: string) => {
    setReanalyzingId(id);
    try {
      await fetch(`/api/prospects/${id}/reanalyze`, { method: 'POST' });
      onRefresh();
    } finally {
      setReanalyzingId(null);
    }
  };

  const handleExportCsv = () => {
    const query = selectedIds.length > 0 ? `?ids=${encodeURIComponent(selectedIds.join(','))}` : '';
    window.location.href = `/api/prospects/export.csv${query}`;
  };

  const handleImportCsv = async () => {
    const res = await fetch('/api/prospects/import-csv', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ csvText: csvInput }),
    });
    const json = (await res.json()) as { imported?: number; skipped?: number; error?: string };
    if (res.ok) {
      setFeedback(`${json.imported ?? 0} prospect(s) importé(s), ${json.skipped ?? 0} doublon(s)/exclu(s) ignoré(s).`);
      setShowCsvModal(false);
      onRefresh();
    } else {
      setFeedback(json.error || 'Erreur import CSV');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Tableau des prospects</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            {filtered.length} fiche(s) affichée(s) · Exclut automatiquement « ne plus contacter » à l’export CSV.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowCsvModal(true)}
            className="px-3 py-2 text-xs font-medium border border-slate-200 bg-white text-slate-700 rounded-md hover:bg-slate-50 inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" /> Importer CSV
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="px-3.5 py-2 text-xs font-medium bg-slate-900 text-white rounded-md hover:bg-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" /> Exporter CSV {selectedIds.length > 0 ? `(${selectedIds.length})` : ''}
          </button>
        </div>
      </div>

      {feedback && (
        <div className="p-3 rounded-md border border-slate-200 bg-white text-xs text-slate-800 flex items-center justify-between">
          <span>{feedback}</span>
          <button type="button" onClick={() => setFeedback(null)} className="text-slate-500 hover:text-slate-900">
            Fermer
          </button>
        </div>
      )}

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Rechercher entreprise, secteur, ville, site..."
            className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-md"
          />
        </div>

        <select
          value={cityFilter}
          onChange={(e) => setCityFilter(e.target.value)}
          className="text-xs border border-slate-200 rounded-md px-2.5 py-2 bg-white"
        >
          <option value="Toutes">Toutes les villes</option>
          {cities.map((c) => (
            <option key={c.name} value={c.name}>
              {c.name}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="text-xs border border-slate-200 rounded-md px-2.5 py-2 bg-white"
        >
          <option value="Tous">Tous les statuts</option>
          {PROSPECT_STATUSES.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
          {(['all', 'real', 'demo'] as const).map((val) => (
            <button
              key={val}
              type="button"
              onClick={() => setDemoFilter(val)}
              className={`px-2.5 py-1 text-xs rounded transition-colors whitespace-nowrap ${
                demoFilter === val ? 'bg-white text-slate-900 font-medium shadow-sm' : 'text-slate-600'
              }`}
            >
              {val === 'all' ? 'Tous' : val === 'real' ? 'Réels' : 'DÉMO'}
            </button>
          ))}
        </div>
      </div>

      {/* Bulk action bar */}
      {selectedIds.length > 0 && (
        <div className="bg-slate-900 text-white rounded-lg px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <span className="font-medium">{selectedIds.length} prospect(s) sélectionné(s)</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handleBulkStatus('validé')}
              className="px-2.5 py-1 bg-emerald-600 rounded hover:bg-emerald-500"
            >
              Accepter / Valider
            </button>
            <button
              type="button"
              onClick={() => void handleBulkStatus('non intéressé')}
              className="px-2.5 py-1 bg-slate-700 rounded hover:bg-slate-600"
            >
              Rejeter
            </button>
            <button
              type="button"
              onClick={() => void handleBulkStatus('ne plus contacter')}
              className="px-2.5 py-1 bg-red-600 rounded hover:bg-red-500"
            >
              Ne plus contacter
            </button>
          </div>
        </div>
      )}

      {/* Data table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <th className="p-3 w-8">
                  <input
                    type="checkbox"
                    checked={filtered.length > 0 && selectedIds.length === filtered.length}
                    onChange={toggleSelectAll}
                  />
                </th>
                <th className="p-3 font-semibold">Entreprise</th>
                <th className="p-3 font-semibold">Secteur</th>
                <th className="p-3 font-semibold">Ville</th>
                <th className="p-3 font-semibold">Site web</th>
                <th className="p-3 font-semibold">Tél pro</th>
                <th className="p-3 font-semibold">Email public</th>
                <th className="p-3 font-semibold text-right">
                  <button
                    type="button"
                    onClick={() => toggleSort('score')}
                    className="inline-flex items-center gap-1 hover:text-slate-900"
                  >
                    Score <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="p-3 font-semibold">
                  <button
                    type="button"
                    onClick={() => toggleSort('confidence')}
                    className="inline-flex items-center gap-1 hover:text-slate-900"
                  >
                    Confiance <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="p-3 font-semibold">Problème principal</th>
                <th className="p-3 font-semibold">Source</th>
                <th className="p-3 font-semibold">
                  <button
                    type="button"
                    onClick={() => toggleSort('date')}
                    className="inline-flex items-center gap-1 hover:text-slate-900"
                  >
                    Date <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="p-3 font-semibold">Statut</th>
                <th className="p-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="p-3">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(p.id)}
                      onChange={() => toggleSelectOne(p.id)}
                    />
                  </td>
                  <td className="p-3 font-medium text-slate-900 max-w-[200px]">
                    <button
                      type="button"
                      onClick={() => onOpenProspect(p.id)}
                      className="text-left hover:text-blue-700 hover:underline font-medium"
                    >
                      {p.company_name}
                    </button>
                    {p.is_demo && <div className="text-[10px] font-mono text-amber-700">DÉMO</div>}
                  </td>
                  <td className="p-3 text-slate-600">{p.sector}</td>
                  <td className="p-3 text-slate-700 whitespace-nowrap">{p.city}</td>
                  <td className="p-3 max-w-[160px] truncate">
                    {p.website ? (
                      <a
                        href={p.website}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-700 hover:underline"
                      >
                        {p.website.replace(/^https?:\/\//, '')}
                      </a>
                    ) : (
                      <span className="text-red-700 font-medium">Absent (null)</span>
                    )}
                  </td>
                  <td className="p-3 font-mono tabular-nums whitespace-nowrap text-slate-700">
                    {p.professional_phone || <span className="text-slate-400">null</span>}
                  </td>
                  <td className="p-3 max-w-[150px] truncate text-slate-600">
                    {p.professional_email || <span className="text-slate-400">null</span>}
                  </td>
                  <td className="p-3 text-right font-mono tabular-nums font-semibold">
                    <span
                      className={
                        p.commercial_score >= 65
                          ? 'text-blue-700'
                          : p.commercial_score >= 45
                          ? 'text-slate-900'
                          : 'text-slate-500'
                      }
                    >
                      {p.commercial_score}/100
                    </span>
                  </td>
                  <td className="p-3 whitespace-nowrap">
                    <span
                      className={
                        p.confidence_level === 'élevé'
                          ? 'text-emerald-700'
                          : p.confidence_level === 'moyen'
                          ? 'text-amber-700'
                          : 'text-red-700'
                      }
                    >
                      {p.confidence_level} ({p.confidence_score}%)
                    </span>
                  </td>
                  <td className="p-3 max-w-[190px] truncate text-slate-600">
                    {p.detected_needs[0] || p.recommended_service}
                  </td>
                  <td className="p-3 whitespace-nowrap">
                    <a
                      href={p.public_source_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-blue-700 hover:underline"
                    >
                      Lien <ExternalLink className="w-3 h-3" />
                    </a>
                  </td>
                  <td className="p-3 font-mono tabular-nums text-slate-500 whitespace-nowrap">
                    {p.collection_date.slice(0, 10)}
                  </td>
                  <td className="p-3 whitespace-nowrap font-medium text-slate-800">{p.status}</td>
                  <td className="p-3 text-right whitespace-nowrap space-x-2">
                    <button
                      type="button"
                      onClick={() => onOpenProspect(p.id)}
                      className="text-blue-700 hover:underline font-medium"
                    >
                      Fiche
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleReanalyze(p.id)}
                      disabled={reanalyzingId === p.id}
                      title="Ré-analyser"
                      className="text-slate-500 hover:text-slate-900 inline-flex items-center"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${reanalyzingId === p.id ? 'animate-spin' : ''}`} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* CSV Import Modal */}
      {showCsvModal && (
        <div className="fixed inset-0 bg-slate-950/40 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg border border-slate-200 max-w-xl w-full p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">Import CSV manuel de prospects</h3>
              <button
                type="button"
                onClick={() => setShowCsvModal(false)}
                className="text-xs text-slate-500 hover:text-slate-900"
              >
                Fermer
              </button>
            </div>
            <p className="text-xs text-slate-600">
              Colonnes attendues : Entreprise, Secteur, Ville, Site web, Téléphone, Email, Source publique. Les doublons et entreprises sur liste de suppression sont ignorés automatiquement.
            </p>
            <textarea
              rows={7}
              value={csvInput}
              onChange={(e) => setCsvInput(e.target.value)}
              className="w-full text-xs font-mono border border-slate-200 rounded-md p-3"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCsvModal(false)}
                className="px-3 py-1.5 text-xs border border-slate-200 rounded-md"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={() => void handleImportCsv()}
                className="px-4 py-1.5 text-xs bg-slate-900 text-white rounded-md hover:bg-slate-800"
              >
                Importer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
