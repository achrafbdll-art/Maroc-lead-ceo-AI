import { useState, useEffect, useCallback } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import {
  LayoutDashboard,
  Search,
  Table2,
  Globe,
  CheckSquare,
  Settings,
  ShieldCheck,
  Menu,
  X,
} from 'lucide-react';
import type { IntegrationStatus, Prospect } from '../shared/types.ts';
import { DashboardPage, type DashboardData } from './pages/DashboardPage.tsx';
import { SearchProspectsPage } from './pages/SearchProspectsPage.tsx';
import { ProspectsTablePage } from './pages/ProspectsTablePage.tsx';
import { ProspectDetailPage } from './pages/ProspectDetailPage.tsx';
import { LocalSeoPage } from './pages/LocalSeoPage.tsx';
import { ApprovalCenterPage } from './pages/ApprovalCenterPage.tsx';
import { SettingsPage } from './pages/SettingsPage.tsx';
import { PrivacyPolicyPage } from './pages/PrivacyPolicyPage.tsx';

type NavTab = 'dashboard' | 'search' | 'prospects' | 'detail' | 'seo' | 'approvals' | 'settings' | 'privacy';

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>(() =>
    window.location.pathname === '/confidentialite' ? 'privacy' : 'dashboard'
  );
  const [selectedProspectId, setSelectedProspectId] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [dashboardData, setDashboardData] = useState<DashboardData | null>(null);
  const [prospects, setProspects] = useState<Prospect[]>([]);
  const [cities, setCities] = useState<Array<{ id: string; name: string; region: string; lat: number; lng: number }>>([]);
  const [sectors, setSectors] = useState<Array<{ id: string; name: string; highInterest: boolean; placesQueryHint: string }>>([]);
  const [integrations, setIntegrations] = useState<IntegrationStatus[]>([]);
  const [agencyName, setAgencyName] = useState('Atlas Digital Maroc');
  const [models, setModels] = useState({
    ORCHESTRATOR_MODEL: 'gemini-4-hydrogen',
    WORKER_MODEL: 'gemini-4-hydrogen',
    CHEAP_MODEL: 'gemini-3.1-flash-lite',
  });

  // Google Maps Demo Key Quota Exceeded state (Case A)
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  useEffect(() => {
    const handler = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handler);
    return () => window.removeEventListener('gmp-quota-exceeded', handler);
  }, []);

  const loadAll = useCallback(async () => {
    const [dashRes, prospRes, setRes, intRes] = await Promise.all([
      fetch('/api/dashboard'),
      fetch('/api/prospects'),
      fetch('/api/settings'),
      fetch('/api/integrations'),
    ]);

    if (dashRes.ok) {
      setDashboardData((await dashRes.json()) as DashboardData);
    }
    if (prospRes.ok) {
      const pJson = (await prospRes.json()) as { prospects: Prospect[] };
      setProspects(pJson.prospects);
    }
    if (setRes.ok) {
      const sJson = (await setRes.json()) as {
        cities: typeof cities;
        sectors: typeof sectors;
      };
      setCities(sJson.cities);
      setSectors(sJson.sectors);
    }
    if (intRes.ok) {
      const iJson = (await intRes.json()) as {
        agencyName: string;
        models: typeof models;
        integrations: IntegrationStatus[];
      };
      setAgencyName(iJson.agencyName);
      setModels(iJson.models);
      setIntegrations(iJson.integrations);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const openProspect = (id: string) => {
    setSelectedProspectId(id);
    setActiveTab('detail');
    setMobileMenuOpen(false);
  };

  const navigate = (tab: string) => {
    setActiveTab(tab as NavTab);
    setMobileMenuOpen(false);
  };

  const navItems: Array<{ id: NavTab; label: string; icon: typeof LayoutDashboard; count?: number }> = [
    { id: 'dashboard', label: 'Tableau de bord', icon: LayoutDashboard },
    { id: 'search', label: 'Recherche & Maps', icon: Search },
    { id: 'prospects', label: 'Prospects', icon: Table2, count: prospects.length },
    { id: 'seo', label: 'SEO local', icon: Globe },
    {
      id: 'approvals',
      label: 'Validations',
      icon: CheckSquare,
      count: dashboardData?.kpis.pendingApprovalsCount,
    },
    { id: 'settings', label: 'Paramètres', icon: Settings },
    { id: 'privacy', label: 'Confidentialité 09-08', icon: ShieldCheck },
  ];

  const mapsApiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';

  const content = (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {mapsQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {/* Top Bar */}
      <header className="h-14 bg-white border-b border-slate-200 px-4 lg:px-6 flex items-center justify-between gap-6 sticky top-0 z-30">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="lg:hidden p-1.5 rounded-md border border-slate-200 text-slate-700"
            aria-label="Menu"
          >
            {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => navigate('dashboard')}
            className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            Maroc Lead & Local SEO AI
          </button>
        </div>

        <div className="hidden md:flex items-center gap-4 text-xs text-slate-500">
          <span>Agence : {agencyName}</span>
          <span>·</span>
          <span>
            Maps :{' '}
            <strong className={mapsApiKey ? 'text-emerald-700' : 'text-slate-600'}>
              {mapsApiKey ? 'OK' : 'NON CONFIGURÉ'}
            </strong>
          </span>
          <span>·</span>
          <span>
            IA :{' '}
            <strong
              className={
                integrations.find((i) => i.id === 'gemini-api')?.status === 'OK'
                  ? 'text-emerald-700'
                  : 'text-amber-700'
              }
            >
              {integrations.find((i) => i.id === 'gemini-api')?.status || 'MOCK'}
            </strong>
          </span>
        </div>

        <button
          type="button"
          onClick={() => navigate('search')}
          className="px-3.5 py-1.5 text-xs font-medium bg-slate-900 text-white rounded-md hover:bg-slate-800 whitespace-nowrap shrink-0"
        >
          Nouvelle analyse
        </button>
      </header>

      <div className="flex-1 flex">
        {/* Sidebar */}
        <aside
          className={`${
            mobileMenuOpen ? 'fixed inset-y-14 left-0 z-40 block' : 'hidden'
          } lg:static lg:block w-64 shrink-0 bg-white border-r border-slate-200 p-4`}
        >
          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive =
                activeTab === item.id || (activeTab === 'detail' && item.id === 'prospects');
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigate(item.id)}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-md text-sm transition-colors ${
                    isActive
                      ? 'bg-slate-900 text-white font-medium'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5 truncate">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {typeof item.count === 'number' && item.count > 0 && (
                    <span
                      className={`text-xs font-mono tabular-nums ${
                        isActive ? 'text-slate-200' : 'text-slate-500'
                      }`}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="mt-6 pt-4 border-t border-slate-100 text-[11px] text-slate-500 space-y-1">
            <div>Conformité Loi 09-08 & SEO éthique</div>
            <div>Aucun envoi automatique</div>
          </div>
        </aside>

        {/* Main Workspace */}
        <main className="flex-1 min-w-0 p-4 md:p-6 lg:p-8 max-w-[1440px]">
          {activeTab === 'dashboard' && (
            <DashboardPage
              data={dashboardData}
              cities={cities}
              onNavigate={navigate}
              onOpenProspect={openProspect}
            />
          )}
          {activeTab === 'search' && (
            <SearchProspectsPage
              cities={cities}
              sectors={sectors}
              onProspectImported={() => void loadAll()}
            />
          )}
          {activeTab === 'prospects' && (
            <ProspectsTablePage
              prospects={prospects}
              cities={cities}
              onOpenProspect={openProspect}
              onRefresh={() => void loadAll()}
            />
          )}
          {activeTab === 'detail' && selectedProspectId && (
            <ProspectDetailPage
              prospectId={selectedProspectId}
              onBack={() => navigate('prospects')}
              onUpdated={() => void loadAll()}
            />
          )}
          {activeTab === 'seo' && (
            <LocalSeoPage cities={cities} onSubmitted={() => void loadAll()} />
          )}
          {activeTab === 'approvals' && (
            <ApprovalCenterPage
              onDecided={() => void loadAll()}
              onOpenProspect={openProspect}
            />
          )}
          {activeTab === 'settings' && (
            <SettingsPage
              integrations={integrations}
              models={models}
              agencyName={agencyName}
              onSettingsChanged={() => void loadAll()}
            />
          )}
          {activeTab === 'privacy' && <PrivacyPolicyPage agencyName={agencyName} />}
        </main>
      </div>
    </div>
  );

  if (!mapsApiKey) {
    return content;
  }

  return (
    <APIProvider apiKey={mapsApiKey} language="fr" region="MA">
      {content}
    </APIProvider>
  );
}
