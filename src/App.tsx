import React, { useState, useEffect, useRef } from 'react';
import { utils, writeFile } from 'xlsx';
import type { WBSTask } from './types';
import { defaultTasks } from './data/defaultTasks';
import { initAuth, googleSignIn, logout } from './lib/firebaseAuth';
import { createWBSSheet, getWBSTasks, saveWBSTasks, extractSpreadsheetId } from './lib/googleSheets';
import StatsDashboard from './components/StatsDashboard';
import WBSGrid from './components/WBSGrid';
import GanttChart from './components/GanttChart';
import { 
  FileSpreadsheet, 
  Download, 
  Upload, 
  Github, 
  LogOut, 
  Check, 
  ExternalLink,
  Plus,
  Trash2,
  FolderOpen,
  Save,
  AlertCircle,
  Clock,
  Sparkles
} from 'lucide-react';
import type { User } from 'firebase/auth';

export default function App() {
  const [tasks, setTasks] = useState<WBSTask[]>([]);
  const [projectName, setProjectName] = useState('스마트 웹앱 개발 WBS');
  
  // Auth & Token States
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  // Sync / Sheet States
  const [spreadsheetInput, setSpreadsheetInput] = useState('');
  const [activeSpreadsheetId, setActiveSpreadsheetId] = useState<string | null>(null);
  const [activeSpreadsheetUrl, setActiveSpreadsheetUrl] = useState<string | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);

  // Notification / Toast State
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);
  const toastTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Load from LocalStorage on mount
  useEffect(() => {
    const savedTasks = localStorage.getItem('excel_wbs_tasks');
    const savedProjectName = localStorage.getItem('excel_wbs_project_name');
    const savedSheetId = localStorage.getItem('excel_wbs_active_sheet_id');
    const savedSheetUrl = localStorage.getItem('excel_wbs_active_sheet_url');

    if (savedTasks) {
      try {
        setTasks(JSON.parse(savedTasks));
      } catch (e) {
        setTasks(defaultTasks);
      }
    } else {
      setTasks(defaultTasks);
    }

    if (savedProjectName) setProjectName(savedProjectName);
    if (savedSheetId) {
      setActiveSpreadsheetId(savedSheetId);
      setSpreadsheetInput(savedSheetId);
    }
    if (savedSheetUrl) setActiveSpreadsheetUrl(savedSheetUrl);

    // Initialize Auth Listener
    const unsubscribe = initAuth(
      (loadedUser, loadedToken) => {
        setUser(loadedUser);
        setToken(loadedToken);
        setNeedsAuth(false);
      },
      () => {
        setUser(null);
        setToken(null);
        setNeedsAuth(true);
      }
    );

    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, []);

  // Auto-save tasks and project name to LocalStorage on changes
  useEffect(() => {
    if (tasks.length > 0) {
      localStorage.setItem('excel_wbs_tasks', JSON.stringify(tasks));
    }
  }, [tasks]);

  useEffect(() => {
    localStorage.setItem('excel_wbs_project_name', projectName);
  }, [projectName]);

  // Toast notification helper
  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'success') => {
    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    setToast({ message, type });
    toastTimeoutRef.current = setTimeout(() => {
      setToast(null);
    }, 4000);
  };

  // Google Sign-In Handler
  const handleGoogleLogin = async () => {
    setIsLoggingIn(true);
    try {
      const result = await googleSignIn();
      if (result) {
        setUser(result.user);
        setToken(result.accessToken);
        setNeedsAuth(false);
        showToast(`Google 로그인 성공: ${result.user.displayName || result.user.email}님 환영합니다!`, 'success');
      }
    } catch (err: any) {
      console.error('Google 로그인 오류:', err);
      showToast(err.message || 'Google 로그인에 실패했습니다. 다시 시도해 주세요.', 'error');
    } finally {
      setIsLoggingIn(false);
    }
  };

  // Logout Handler
  const handleLogout = async () => {
    try {
      await logout();
      setUser(null);
      setToken(null);
      setNeedsAuth(true);
      showToast('성공적으로 로그아웃되었습니다.', 'info');
    } catch (err: any) {
      showToast('로그아웃 중 문제가 발생했습니다.', 'error');
    }
  };

  // Reset to default sample template
  const handleReset = () => {
    const confirmed = window.confirm('정말 WBS 데이터를 초기 샘플 템플릿으로 리셋하시겠습니까?\n작성 중이던 데이터는 덮어씌워집니다.');
    if (confirmed) {
      setTasks(defaultTasks);
      setProjectName('스마트 웹앱 개발 WBS');
      showToast('샘플 WBS로 초기화되었습니다.', 'info');
    }
  };

  // Create new WBS spreadsheet on Google Drive
  const handleCreateNewSheet = async () => {
    if (!token) {
      showToast('먼저 구글 계정으로 로그인해 주세요.', 'error');
      return;
    }

    setIsSyncing(true);
    try {
      showToast('구글 드라이브에 새 스프레드시트를 생성하고 있습니다...', 'info');
      const { spreadsheetId, spreadsheetUrl } = await createWBSSheet(token, projectName, tasks);
      
      setActiveSpreadsheetId(spreadsheetId);
      setActiveSpreadsheetUrl(spreadsheetUrl);
      setSpreadsheetInput(spreadsheetId);
      
      localStorage.setItem('excel_wbs_active_sheet_id', spreadsheetId);
      localStorage.setItem('excel_wbs_active_sheet_url', spreadsheetUrl);

      showToast('새 구글 시트 WBS 템플릿이 성공적으로 생성되었습니다!', 'success');
    } catch (error: any) {
      console.error('Create sheet error:', error);
      showToast(error.message || '시트 생성 중 오류가 발생했습니다. 권한을 확인해주세요.', 'error');
    } finally {
      setIsSyncing(false);
    }
  };

  // Import tasks from an existing Google Sheet
  const handleImportFromSheet = async () => {
    if (!token) {
      showToast('로그인이 필요합니다.', 'error');
      return;
    }

    const targetId = extractSpreadsheetId(spreadsheetInput);
    if (!targetId) {
      showToast('올바른 구글 시트 URL 또는 스프레드시트 ID를 입력해주세요.', 'error');
      return;
    }

    setIsSyncing(true);
    try {
      showToast('구글 시트에서 WBS 데이터를 불러오는 중...', 'info');
      const loadedTasks = await getWBSTasks(token, targetId);
      
      if (loadedTasks.length === 0) {
        showToast('가져온 시트가 비어 있거나 올바른 WBS 형식이 아닙니다.', 'error');
        return;
      }

      setTasks(loadedTasks);
      setActiveSpreadsheetId(targetId);
      
      const fullUrl = `https://docs.google.com/spreadsheets/d/${targetId}/edit`;
      setActiveSpreadsheetUrl(fullUrl);
      localStorage.setItem('excel_wbs_active_sheet_id', targetId);
      localStorage.setItem('excel_wbs_active_sheet_url', fullUrl);

      showToast('구글 시트에서 WBS를 성공적으로 가져왔습니다!', 'success');
    } catch (error: any) {
      console.error('Import error:', error);
      showToast(error.message || '데이터를 가져오지 못했습니다. 스프레드시트 공유 권한을 확인해 주세요.', 'error');
    } finally {
      setIsSyncing(false);
    }
  };

  // Save/Export tasks back to Google Sheet
  const handleSaveToSheet = async () => {
    if (!token) {
      showToast('로그인이 필요합니다.', 'error');
      return;
    }

    const targetId = activeSpreadsheetId || extractSpreadsheetId(spreadsheetInput);
    if (!targetId) {
      showToast('저장할 구글 시트 ID 또는 URL을 입력한 후 동기화하거나 새 시트를 만들어주세요.', 'error');
      return;
    }

    const confirmed = window.confirm('연동된 구글 시트의 데이터가 현재 앱의 WBS로 완전히 덮어씌워집니다.\n정말 진행하시겠습니까?');
    if (!confirmed) return;

    setIsSyncing(true);
    try {
      showToast('연동된 구글 시트에 실시간 저장 중...', 'info');
      await saveWBSTasks(token, targetId, tasks);
      showToast('구글 스프레드시트에 저장 완료!', 'success');
    } catch (error: any) {
      console.error('Save error:', error);
      showToast(error.message || '구글 시트에 데이터를 저장하지 못했습니다.', 'error');
    } finally {
      setIsSyncing(false);
    }
  };

  // Local JSON File Export
  const handleLocalExportJSON = () => {
    try {
      const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify({
        projectName,
        tasks
      }, null, 2));
      const downloadAnchor = document.createElement('a');
      downloadAnchor.setAttribute("href", dataStr);
      
      const cleanFileName = projectName.replace(/[^a-zA-Z0-9가-힣]/g, '_');
      downloadAnchor.setAttribute("download", `WBS_${cleanFileName}_2026.json`);
      document.body.appendChild(downloadAnchor);
      downloadAnchor.click();
      downloadAnchor.remove();
      showToast('WBS 설정 파일(.json)이 로컬 컴퓨터에 저장되었습니다.', 'success');
    } catch (e) {
      showToast('로컬 파일 저장 중 오류가 발생했습니다.', 'error');
    }
  };

  // Local Excel File Export
  const handleExportExcel = () => {
    try {
      // 1. Prepare sheet data
      const headers = ['WBS ID', '구분 (레벨)', '카테고리', '작업명', '담당자', '시작일', '종료일', '진행률 (%)', '상태', '비고'];
      const rows = tasks.map(t => [
        t.id,
        t.level === 0 ? '대분류' : t.level === 1 ? '중분류' : '소분류',
        t.category || '',
        t.level > 0 ? '  '.repeat(t.level) + '└─ ' + t.name : t.name,
        t.assignee || '',
        t.startDate || '',
        t.endDate || '',
        t.progress !== undefined ? `${t.progress}%` : '0%',
        t.status || '',
        t.notes || ''
      ]);

      const worksheetData = [headers, ...rows];

      // Create Worksheet
      const worksheet = utils.aoa_to_sheet(worksheetData);

      // Auto-fit column widths (basic sizing)
      const maxColWidths = worksheetData[0].map((_, colIdx) => {
        return Math.max(
          ...worksheetData.map(row => {
            const val = row[colIdx];
            if (val === undefined || val === null) return 5;
            const str = val.toString();
            // Estimate length: Korean characters count as 2, others as 1
            let len = 0;
            for (let i = 0; i < str.length; i++) {
              if (str.charCodeAt(i) > 127) {
                len += 2;
              } else {
                len += 1;
              }
            }
            return Math.min(Math.max(len + 3, 8), 45); // clamp between 8 and 45
          })
        );
      });

      worksheet['!cols'] = maxColWidths.map(w => ({ wch: w }));

      // Create Workbook
      const workbook = utils.book_new();
      utils.book_append_sheet(workbook, worksheet, 'WBS 일정');

      // Save Workbook
      const cleanFileName = projectName.replace(/[^a-zA-Z0-9가-힣]/g, '_');
      writeFile(workbook, `WBS_${cleanFileName}_2026.xlsx`);

      showToast('엑셀 파일(.xlsx)이 다운로드되었습니다.', 'success');
    } catch (e: any) {
      console.error('Excel export error:', e);
      showToast('엑셀 WBS 변환 중 오류가 발생했습니다.', 'error');
    }
  };

  // Local JSON File Import
  const handleLocalImportJSON = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target?.result as string);
        if (parsed && Array.isArray(parsed.tasks)) {
          setTasks(parsed.tasks);
          if (parsed.projectName) {
            setProjectName(parsed.projectName);
          }
          showToast('로컬 JSON 파일로부터 WBS를 성공적으로 불러왔습니다!', 'success');
        } else {
          showToast('올바른 WBS 백업 JSON 파일 형식이 아닙니다.', 'error');
        }
      } catch (err) {
        showToast('파일을 읽는 도중 오류가 발생했습니다. 올바른 JSON 파일인지 확인하세요.', 'error');
      }
    };
    reader.readAsText(file);
    e.target.value = ''; // Reset input
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans pb-16 antialiased">
      {/* Dynamic Toast Notification */}
      {toast && (
        <div 
          className={`fixed top-5 right-5 z-50 flex items-center gap-2.5 px-4 py-3 rounded-xl shadow-lg border animate-fade-in text-xs font-semibold max-w-sm transition-all duration-300 ${
            toast.type === 'success' 
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200' 
              : toast.type === 'error' 
                ? 'bg-rose-50 text-rose-800 border-rose-200' 
                : 'bg-indigo-50 text-indigo-800 border-indigo-200'
          }`}
        >
          {toast.type === 'success' && <Check className="w-4 h-4 text-emerald-600 shrink-0" />}
          {toast.type === 'error' && <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />}
          {toast.type === 'info' && <Clock className="w-4 h-4 text-indigo-600 shrink-0" />}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Main Brand Navigation Bar */}
      <nav className="bg-white border-b border-slate-200 sticky top-0 z-30 shadow-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16 items-center">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-emerald-600 text-white rounded-xl shadow-sm shadow-emerald-200">
                <FileSpreadsheet className="w-6 h-6" />
              </div>
              <div>
                <h1 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight flex items-center gap-1.5">
                  Excel WBS Tracker
                  <span className="text-[10px] bg-slate-100 text-slate-600 font-medium px-2 py-0.5 rounded-full border border-slate-200">
                    Pro v1.2
                  </span>
                </h1>
                <p className="text-[10px] text-slate-500 font-medium">스마트 엑셀-구글 시트 연동형 웹 WBS 관리기</p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="hidden sm:flex items-center gap-1.5 text-xs text-slate-500 font-medium bg-emerald-50 text-emerald-800 px-3 py-1.5 rounded-full border border-emerald-100">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                로컬 실시간 자동 저장 💾
              </div>
              <a 
                href="https://github.com" 
                target="_blank" 
                rel="noreferrer" 
                className="p-2 hover:bg-slate-100 rounded-lg text-slate-500 transition-colors"
                title="Github"
              >
                <Github className="w-5 h-5" />
              </a>
            </div>
          </div>
        </div>
      </nav>

      {/* Sub header layout */}
      <header className="bg-white border-b border-slate-200 py-6 mb-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
            {/* Project Name editable */}
            <div className="space-y-1 w-full md:max-w-md">
              <p className="text-[10px] font-bold text-indigo-600 uppercase tracking-wider">PROJECT SETTING</p>
              <input
                type="text"
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                placeholder="프로젝트 명을 입력해주세요"
                className="text-lg sm:text-xl font-bold text-slate-950 bg-transparent border-b-2 border-transparent hover:border-slate-300 focus:border-indigo-600 focus:outline-hidden py-0.5 w-full transition-colors"
              />
            </div>

            {/* Local Backup Import / Export */}
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 px-3 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-lg transition-all cursor-pointer">
                <Upload className="w-4 h-4" />
                백업 불러오기 (JSON)
                <input
                  type="file"
                  accept=".json"
                  onChange={handleLocalImportJSON}
                  className="hidden"
                />
              </label>
              <button
                onClick={handleLocalExportJSON}
                className="inline-flex items-center gap-1.5 px-3 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-lg transition-all cursor-pointer"
              >
                <Download className="w-4 h-4" />
                WBS 백업 파일 저장 (JSON)
              </button>
              <button
                onClick={handleExportExcel}
                className="inline-flex items-center gap-1.5 px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg transition-all shadow-sm shadow-emerald-100 cursor-pointer border border-transparent"
              >
                <FileSpreadsheet className="w-4 h-4" />
                엑셀 파일 다운로드 (.xlsx)
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Body Content Container */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        
        {/* Google Sheets Sync Integration Card */}
        <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-xs flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-6">
          <div className="space-y-2 lg:max-w-xl">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-1.5">
              <FileSpreadsheet className="w-5 h-5 text-emerald-600" />
              구글 스프레드시트 동기화 (Google Sheets Sync)
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 leading-relaxed">
              작성한 WBS 개발 일정을 실제 구글 시트와 실시간 연동하세요. 
              구글 드라이브에 시트를 생성하거나, 기존 시트 링크를 붙여넣어 완벽하게 동기화(Import / Export) 할 수 있습니다.
            </p>
          </div>

          <div className="shrink-0 flex items-center justify-center min-w-[280px]">
            {needsAuth ? (
              // Sign-in Button Styled correctly according to guidelines
              <button 
                onClick={handleGoogleLogin} 
                disabled={isLoggingIn}
                className="gsi-material-button w-full sm:w-auto"
                style={{ cursor: 'pointer' }}
              >
                <div className="gsi-material-button-state"></div>
                <div className="gsi-material-button-content-wrapper">
                  <div className="gsi-material-button-icon">
                    <svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" style={{ display: 'block' }}>
                      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"></path>
                      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"></path>
                      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"></path>
                      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"></path>
                      <path fill="none" d="M0 0h48v48H0z"></path>
                    </svg>
                  </div>
                  <span className="gsi-material-button-contents">Google 계정으로 WBS 연동</span>
                </div>
              </button>
            ) : (
              // Connected State
              <div className="w-full bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3.5 shadow-xs">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    {user?.photoURL ? (
                      <img 
                        src={user.photoURL} 
                        alt="Profile" 
                        referrerPolicy="no-referrer"
                        className="w-8 h-8 rounded-full border border-slate-200" 
                      />
                    ) : (
                      <div className="w-8 h-8 rounded-full bg-indigo-600 text-white flex items-center justify-center font-bold text-xs">
                        {user?.displayName?.[0] || 'U'}
                      </div>
                    )}
                    <div className="text-left">
                      <p className="font-bold text-slate-800 text-xs leading-none">{user?.displayName || '구글 연동 사용자'}</p>
                      <p className="text-[10px] text-slate-400 mt-0.5">{user?.email}</p>
                    </div>
                  </div>
                  <button 
                    onClick={handleLogout}
                    className="p-1.5 hover:bg-rose-50 hover:text-rose-600 rounded-lg text-slate-400 transition-colors"
                    title="로그아웃"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                </div>

                {/* Input for spreadsheet link */}
                <div className="space-y-1.5 text-left">
                  <label className="text-[10px] font-bold text-slate-500 uppercase">구글 시트 URL 또는 ID</label>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      placeholder="구글 시트 주소 또는 ID를 붙여넣으세요"
                      value={spreadsheetInput}
                      onChange={(e) => setSpreadsheetInput(e.target.value)}
                      className="grow bg-white border border-slate-200 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>

                {/* Integration control buttons */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={handleImportFromSheet}
                    disabled={isSyncing || !spreadsheetInput}
                    className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 bg-slate-800 hover:bg-slate-900 text-white font-semibold text-xs rounded-lg transition-all disabled:opacity-40 cursor-pointer"
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                    시트 불러오기
                  </button>
                  <button
                    onClick={handleSaveToSheet}
                    disabled={isSyncing || (!activeSpreadsheetId && !spreadsheetInput)}
                    className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs rounded-lg transition-all disabled:opacity-40 cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    시트에 덮어쓰기
                  </button>
                </div>

                {/* Template generator */}
                <button
                  onClick={handleCreateNewSheet}
                  disabled={isSyncing}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-2 border border-dashed border-indigo-300 hover:border-indigo-500 hover:bg-indigo-50/50 text-indigo-700 font-bold text-xs rounded-lg transition-all cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  새 WBS 구글 시트 생성하기
                </button>

                {/* Active link */}
                {activeSpreadsheetUrl && (
                  <div className="text-center pt-1 border-t border-slate-100">
                    <a
                      href={activeSpreadsheetUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[10px] text-indigo-600 font-semibold hover:underline"
                    >
                      실시간 구글 시트 새 탭으로 열기
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                )}
              </div>
            )}
          </div>
        </section>

        {/* Dashboard Statistics Widget */}
        <section className="space-y-3">
          <div className="flex items-center gap-1.5">
            <span className="w-1.5 h-5 bg-indigo-600 rounded-full" />
            <h3 className="text-base sm:text-lg font-bold text-slate-900">프로젝트 개발 진행 현황 대시보드</h3>
          </div>
          <StatsDashboard tasks={tasks} />
        </section>

        {/* Excel WBS Grid Block */}
        <section className="space-y-3">
          <div className="flex items-center gap-1.5">
            <span className="w-1.5 h-5 bg-blue-600 rounded-full" />
            <h3 className="text-base sm:text-lg font-bold text-slate-900">구조화된 WBS 스프레드시트</h3>
          </div>
          <WBSGrid 
            tasks={tasks} 
            setTasks={setTasks} 
            onReset={handleReset} 
          />
        </section>

        {/* Gantt Chart Timeline Block */}
        <section className="space-y-3">
          <div className="flex items-center gap-1.5">
            <span className="w-1.5 h-5 bg-indigo-600 rounded-full" />
            <h3 className="text-base sm:text-lg font-bold text-slate-900">개발 진행 일정 타임라인 (간트 차트)</h3>
          </div>
          <GanttChart tasks={tasks} />
        </section>

        {/* Description card */}
        <section className="bg-slate-100 border border-slate-200 rounded-xl p-5 text-xs text-slate-500 leading-relaxed space-y-2">
          <h4 className="font-bold text-slate-700 flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-slate-500" />
            Excel WBS Tracker 가이드 및 활용 팁
          </h4>
          <ul className="list-disc list-inside space-y-1">
            <li><b>ID 체계 자동화</b>: 행을 위/아래로 정렬하거나 인덴트(레벨 조정)를 조절하면 트리 관계 ID(예: 1, 1.1, 1.1.1)가 실시간으로 자동 재계산됩니다.</li>
            <li><b>상태/진행률 자동 변동</b>: 진행률을 100%로 입력하면 상태가 자동으로 <b>완료</b>로 변하며, 진행률이 1% 이상이 되면 자동으로 <b>진행중</b> 상태로 전환됩니다.</li>
            <li><b>간트 차트 실시간 렌더링</b>: 시작일과 종료일을 지정하면 우측 간트 차트에 날짜 블록이 실시간 생성됩니다. 완료도에 따라 바(Bar) 안쪽의 어두운 영역이 채워집니다.</li>
            <li><b>구글 시트 동기화 권한</b>: 구글 시트 연동 후 <b>시트에 덮어쓰기</b>를 누르면 기재한 일정이 템플릿과 함께 원클릭으로 백업 및 동기화됩니다.</li>
          </ul>
        </section>
      </main>
    </div>
  );
}
