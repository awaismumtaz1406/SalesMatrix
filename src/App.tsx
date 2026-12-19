import React, { useState, useMemo, useEffect } from 'react';
import { SalesRecord, DashboardFilter, DashboardView, SavedDashboard } from './types';
import { DEFAULT_SALES_DATA } from './data/defaultSalesData';
import { 
  filterRecords, 
  calculateKPISummary, 
  generateSalesCsv 
} from './utils/dataAnalytics';
import { supabase, isSupabaseConfigured, fetchUserDashboards } from './supabaseClient';
import { User } from '@supabase/supabase-js';

import { Navbar } from './components/Navbar';
import { KPICards } from './components/KPICards';
import { FilterBar } from './components/FilterBar';
import { NavigationTabs } from './components/NavigationTabs';
import { DataUploadModal } from './components/DataUploadModal';
import { AIInsightsModal } from './components/AIInsightsModal';
import { AuthModal } from './components/AuthModal';
import { SavedDashboardsModal } from './components/SavedDashboardsModal';

import { OverviewView } from './components/views/OverviewView';
import { TrendsView } from './components/views/TrendsView';
import { CategoriesView } from './components/views/CategoriesView';
import { GeographicView } from './components/views/GeographicView';
import { TeamView } from './components/views/TeamView';
import { FinancialView } from './components/views/FinancialView';
import { PivotView } from './components/views/PivotView';
import { ChartStudioView } from './components/views/ChartStudioView';
import { DataTableView } from './components/views/DataTableView';
import { Cloud, LogIn, X, Lock } from 'lucide-react';

export default function App() {
  const [records, setRecords] = useState<SalesRecord[]>(DEFAULT_SALES_DATA);
  const [datasetName, setDatasetName] = useState<string>('Sales data - Sheet1.csv');
  const [isCustomData, setIsCustomData] = useState<boolean>(false);
  const [currentView, setCurrentView] = useState<DashboardView>('overview');

  // Supabase Auth & Cloud State
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [savedDashboardsCount, setSavedDashboardsCount] = useState<number>(0);
  const savedCountRequest = React.useRef(0);
  const [dismissBanner, setDismissBanner] = useState<boolean>(false);
  const [authPromptReason, setAuthPromptReason] = useState<string | null>(null);

  // Modals state
  const [isUploadModalOpen, setIsUploadModalOpen] = useState<boolean>(false);
  const [isAiInsightsOpen, setIsAiInsightsOpen] = useState<boolean>(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);
  const [isSavedModalOpen, setIsSavedModalOpen] = useState<boolean>(false);

  // Filters state
  const [filter, setFilter] = useState<DashboardFilter>({
    dateRange: 'all',
    regions: [],
    categories: [],
    salesReps: [],
    customerSegments: [],
    orderStatuses: [],
    searchQuery: '',
  });

  // Supabase auth subscription
  useEffect(() => {
    let active = true;
    let authEventSeen = false;
    let pending: number | undefined;
    const applySession = (user: User | null) => {
      if (!active) return;
      window.clearTimeout(pending);
      savedCountRequest.current += 1;
      setCurrentUser(user);
      setSavedDashboardsCount(0);
      if (user) {
        pending = window.setTimeout(() => {
          if (active) void updateSavedCount();
        }, 0);
      }
    };
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      authEventSeen = true;
      applySession(session?.user || null);
    });
    void supabase.auth.getSession().then(({ data: { session } }) => {
      if (!authEventSeen) applySession(session?.user || null);
    });
    return () => {
      active = false;
      window.clearTimeout(pending);
      savedCountRequest.current += 1;
      subscription.unsubscribe();
    };
  }, []);

  const updateSavedCount = async () => {
    const request = ++savedCountRequest.current;
    const { data } = await fetchUserDashboards();
    if (data && request === savedCountRequest.current) {
      setSavedDashboardsCount(data.length);
    }
  };

  const handleRequireAuth = (reason: string) => {
    setAuthPromptReason(reason);
    setIsAuthModalOpen(true);
  };

  const handleOpenAuthModal = (reason?: string) => {
    setAuthPromptReason(reason || null);
    setIsAuthModalOpen(true);
  };

  // Unique options extracted from data
  const availableRegions = useMemo(() => {
    return Array.from(new Set(records.map(r => r.region))).filter(Boolean).sort();
  }, [records]);

  const availableCategories = useMemo(() => {
    return Array.from(new Set(records.map(r => r.category))).filter(Boolean).sort();
  }, [records]);

  const availableSalesReps = useMemo(() => {
    return Array.from(new Set(records.map(r => r.salesRep))).filter(Boolean).sort();
  }, [records]);

  const availableSegments = useMemo(() => {
    return Array.from(new Set(records.map(r => r.customerSegment))).filter(Boolean).sort();
  }, [records]);

  // Filtered records
  const filteredRecords = useMemo(() => {
    return filterRecords(records, filter);
  }, [records, filter]);

  // Computed KPI Summary
  const kpiSummary = useMemo(() => {
    return calculateKPISummary(filteredRecords);
  }, [filteredRecords]);

  // Handlers
  const handleLoadNewData = (newRecords: SalesRecord[], name: string) => {
    setRecords(newRecords);
    setDatasetName(name);
    setIsCustomData(true);
    setFilter({
      dateRange: 'all',
      regions: [],
      categories: [],
      salesReps: [],
      customerSegments: [],
      orderStatuses: [],
      searchQuery: '',
    });
  };

  const handleResetData = () => {
    setRecords(DEFAULT_SALES_DATA);
    setDatasetName('Sales data - Sheet1.csv');
    setIsCustomData(false);
    setFilter({
      dateRange: 'all',
      regions: [],
      categories: [],
      salesReps: [],
      customerSegments: [],
      orderStatuses: [],
      searchQuery: '',
    });
  };

  const handleLoadSavedDashboard = (saved: SavedDashboard) => {
    if (saved.data?.records && Array.isArray(saved.data.records)) {
      setRecords(saved.data.records);
      setDatasetName(saved.data.datasetName || saved.name);
      setIsCustomData(true);
      if (saved.data.view) {
        setCurrentView(saved.data.view);
      }
      if (saved.data.filter) {
        setFilter(prev => ({
          ...prev,
          ...saved.data.filter
        }));
      }
      updateSavedCount();
    }
  };

  const handleExportFilteredCsv = () => {
    if (!currentUser) {
      handleRequireAuth('Sign in to export data');
      return;
    }
    const csvContent = new Blob([generateSalesCsv(filteredRecords)], { type: 'text/csv;charset=utf-8' });
    const encodedUri = URL.createObjectURL(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `${datasetName.replace('.csv', '')}_filtered.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(encodedUri), 1000);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 selection:bg-indigo-500 selection:text-white flex flex-col font-sans">
      
      <a href="#main-content" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-white focus:p-3">Skip to dashboard</a>
      {/* Top Application Navbar */}
      <Navbar
        currentDatasetName={datasetName}
        rowCount={records.length}
        totalSales={kpiSummary.totalSales}
        isCustomData={isCustomData}
        currentUser={currentUser}
        savedCount={savedDashboardsCount}
        onOpenUploadModal={() => {
          if (!currentUser) {
            handleRequireAuth('Sign in to import custom datasets');
          } else {
            setIsUploadModalOpen(true);
          }
        }}
        onResetData={handleResetData}
        onExportCsv={handleExportFilteredCsv}
        onOpenAiInsights={() => setIsAiInsightsOpen(true)}
        onOpenAuthModal={() => handleOpenAuthModal()}
        onOpenSavedModal={() => setIsSavedModalOpen(true)}
        onRequireAuth={handleRequireAuth}
      />

      {/* Polite Cloud Persistence & Demo Mode Notice for unauthenticated visitors */}
      {!currentUser && !dismissBanner && (
        <div className="bg-indigo-50 border-b border-indigo-200 py-2.5 px-4">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 text-slate-700">
              <Cloud className="w-4 h-4 text-indigo-700 shrink-0" />
              <span>
                <strong>Demo workspace:</strong> You are exploring analytics on sample data. Sign in to import custom datasets, export reports, ask AI questions, and save dashboard snapshots.
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={() => handleOpenAuthModal('Sign in to unlock full cloud workspace')}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-semibold transition-all shadow-sm"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Sign In / Sign Up</span>
              </button>
              <button
                onClick={() => setDismissBanner(true)}
                className="p-2 text-slate-600 hover:text-slate-900 transition-colors"
                title="Dismiss demo notice" aria-label="Dismiss demo notice"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <main id="main-content" tabIndex={-1} className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
        
        {/* Top-Level KPI Summary Cards */}
        {currentView !== 'overview' && <KPICards summary={kpiSummary} />}
        <div className="mt-4 mb-4 flex flex-wrap items-center gap-2" aria-label="Quick drilldowns">
          <span className="text-xs font-semibold text-slate-700">Explore leading segments:</span>
          {[
            { label: kpiSummary.topCategory.name, field: 'categories' as const, options: availableCategories, view: 'categories' as const },
            { label: kpiSummary.topRegion.name, field: 'regions' as const, options: availableRegions, view: 'geographic' as const },
            { label: kpiSummary.topSalesRep.name, field: 'salesReps' as const, options: availableSalesReps, view: 'team' as const },
          ].filter(item => item.options.includes(item.label)).map(item => (
            <button key={item.field} type="button"
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 hover:bg-indigo-50 focus-visible:outline-2 focus-visible:outline-indigo-600"
              onClick={() => {
                setFilter(previous => ({ ...previous, [item.field]: [item.label] }));
                setCurrentView(item.view);
              }}>
              {item.field === 'categories' ? 'Category' : item.field === 'regions' ? 'Region' : 'Sales rep'}: {item.label}
            </button>
          ))}
        </div>

        {/* Dynamic Multi-Dimension Filter Bar */}
        <FilterBar
          filter={filter}
          onChangeFilter={setFilter}
          availableRegions={availableRegions}
          availableCategories={availableCategories}
          availableSalesReps={availableSalesReps}
          availableSegments={availableSegments}
          totalRecordsCount={records.length}
          filteredRecordsCount={filteredRecords.length}
        />

        {/* View Selection Tabs */}
        <NavigationTabs
          currentView={currentView}
          onSelectView={setCurrentView}
        />

        {/* Rendered View Component */}
        <div className="transition-all duration-300">
          {filteredRecords.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-3xl p-12 text-center my-8">
              <h3 className="text-base font-bold text-slate-900 mb-2">No matching records found</h3>
              <p className="text-xs text-slate-600 max-w-md mx-auto mb-4">
                No transactions match your current search query or active filter combination.
              </p>
              <button
                onClick={() => setFilter({
                  dateRange: 'all',
                  regions: [],
                  categories: [],
                  salesReps: [],
                  customerSegments: [],
                  orderStatuses: [],
                  searchQuery: '',
                })}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold shadow-md transition-colors"
              >
                Clear All Filters
              </button>
            </div>
          ) : (
            <>
              {currentView === 'overview' && (
                <OverviewView 
                  records={filteredRecords} 
                  summary={kpiSummary}
                  onDrilldown={(field, value) => setFilter(previous => ({ ...previous, [field]: [value] }))}
                  onResetScope={() => setFilter({ dateRange: 'all', regions: [], categories: [], salesReps: [], customerSegments: [], orderStatuses: [], searchQuery: '' })}
                  currentUser={currentUser}
                  onOpenAiInsights={() => setIsAiInsightsOpen(true)}
                  onRequireAuth={handleRequireAuth}
                />
              )}
              {currentView === 'trends' && (
                <TrendsView records={filteredRecords} />
              )}
              {currentView === 'categories' && (
                <CategoriesView records={filteredRecords} />
              )}
              {currentView === 'geographic' && (
                <GeographicView records={filteredRecords} />
              )}
              {currentView === 'team' && (
                <TeamView records={filteredRecords} />
              )}
              {currentView === 'financial' && (
                <FinancialView records={filteredRecords} />
              )}
              {currentView === 'pivot' && (
                <PivotView records={filteredRecords} />
              )}
              {currentView === 'builder' && (
                <ChartStudioView records={filteredRecords} />
              )}
              {currentView === 'table' && (
                <DataTableView records={filteredRecords} />
              )}
            </>
          )}
        </div>

      </main>

      {/* CSV Import & Management Modal (Available once authenticated) */}
      <DataUploadModal
        isOpen={isUploadModalOpen}
        onClose={() => setIsUploadModalOpen(false)}
        onLoadNewData={handleLoadNewData}
        onResetToDefault={handleResetData}
        currentDatasetName={datasetName}
        currentRecords={records}
      />

      {/* AI & Statistical Intelligence Modal */}
      <AIInsightsModal
        isOpen={isAiInsightsOpen}
        onClose={() => setIsAiInsightsOpen(false)}
        records={filteredRecords}
        summary={kpiSummary}
        currentUser={currentUser}
        onRequireAuth={handleRequireAuth}
      />

      {/* Supabase Authentication Modal */}
      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => {
          setIsAuthModalOpen(false);
          setAuthPromptReason(null);
        }}
        currentUser={currentUser}
        promptReason={authPromptReason}
        onAuthSuccess={(user) => {
          setCurrentUser(user);
          setAuthPromptReason(null);
          if (user) updateSavedCount();
        }}
      />

      {/* Saved Cloud Dashboards Modal */}
      <SavedDashboardsModal
        isOpen={isSavedModalOpen}
        onClose={() => setIsSavedModalOpen(false)}
        currentUser={currentUser}
        onOpenAuth={(reason) => handleRequireAuth(reason || 'Sign in to save and access cloud dashboards')}
        currentRecords={records}
        currentDatasetName={datasetName}
        currentView={currentView}
        currentFilter={filter}
        onLoadDashboard={handleLoadSavedDashboard}
      />

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-4 text-center text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
          <div>
            SalesMatrix Studio • Interactive Data Visualization Dashboard
          </div>
          <div className="flex items-center gap-3 text-slate-600">
            <span>RFC-4180 CSV Engine</span>
            <span>•</span>
            <span>Supabase Cloud Auth & Persistence</span>
            <span>•</span>
            <span>Gemini Intelligence</span>
          </div>
        </div>
      </footer>

    </div>
  );
}
