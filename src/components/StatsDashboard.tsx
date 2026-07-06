import { useMemo } from 'react';
import type { WBSTask, ProjectStats } from '../types';
import { 
  CheckCircle, 
  Hourglass, 
  AlertCircle, 
  Layers, 
  Activity,
  Award,
  CirclePlay
} from 'lucide-react';

interface StatsDashboardProps {
  tasks: WBSTask[];
}

export default function StatsDashboard({ tasks }: StatsDashboardProps) {
  
  const stats = useMemo<ProjectStats>(() => {
    const totalTasks = tasks.length;
    if (totalTasks === 0) {
      return {
        totalProgress: 0,
        totalTasks: 0,
        statusCounts: { pending: 0, ongoing: 0, completed: 0, delayed: 0 },
        categoryProgress: {}
      };
    }

    let progressSum = 0;
    const statusCounts = { pending: 0, ongoing: 0, completed: 0, delayed: 0 };
    const catProg: ProjectStats['categoryProgress'] = {};

    tasks.forEach(t => {
      // Calculate overall arithmetic average progress
      progressSum += t.progress;

      // Status counting
      if (t.status === '완료') statusCounts.completed++;
      else if (t.status === '진행중') statusCounts.ongoing++;
      else if (t.status === '지연') statusCounts.delayed++;
      else statusCounts.pending++;

      // Category calculation
      const cat = t.category || '기타';
      if (!catProg[cat]) {
        catProg[cat] = { total: 0, sum: 0, average: 0 };
      }
      catProg[cat].total++;
      catProg[cat].sum += t.progress;
    });

    // Calculate averages
    const totalProgress = Math.round(progressSum / totalTasks);
    
    Object.keys(catProg).forEach(cat => {
      catProg[cat].average = Math.round(catProg[cat].sum / catProg[cat].total);
    });

    return {
      totalProgress,
      totalTasks,
      statusCounts,
      categoryProgress: catProg
    };
  }, [tasks]);

  const { totalProgress, totalTasks, statusCounts, categoryProgress } = stats;

  // Circular SVG dashboard configs
  const radius = 55;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (totalProgress / 100) * circumference;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6" id="stats-dashboard-section">
      {/* 1. Large Project Progress Card */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm flex flex-col items-center justify-center text-center">
        <div className="flex items-center gap-2 mb-3">
          <Award className="w-5 h-5 text-indigo-500" />
          <h4 className="font-semibold text-slate-800 text-sm">전체 개발 진척률</h4>
        </div>

        {/* Circular Progress Wheel */}
        <div className="relative w-36 h-36 flex items-center justify-center">
          <svg className="w-full h-full transform -rotate-90" viewBox="0 0 120 120">
            {/* Background circle */}
            <circle
              cx="60"
              cy="60"
              r={radius}
              className="text-slate-100"
              strokeWidth="10"
              stroke="currentColor"
              fill="transparent"
            />
            {/* Foreground progress circle */}
            <circle
              cx="60"
              cy="60"
              r={radius}
              className="text-indigo-600 transition-all duration-700 ease-out-back"
              strokeWidth="10"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              strokeLinecap="round"
              stroke="currentColor"
              fill="transparent"
            />
          </svg>
          <div className="absolute text-center">
            <span className="text-3xl font-bold tracking-tight text-slate-900 font-sans">
              {totalProgress}%
            </span>
            <p className="text-[10px] text-slate-500 font-medium mt-0.5">전체 완료도</p>
          </div>
        </div>

        <div className="mt-4 text-xs text-slate-500 font-medium">
          총 <span className="font-bold text-slate-800">{totalTasks}개</span>의 작업 중{' '}
          <span className="font-bold text-indigo-600">{statusCounts.completed}개</span> 완료됨
        </div>
      </div>

      {/* 2. Status Breakdown Bento Cards */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm flex flex-col justify-between">
        <div className="flex items-center gap-2 mb-4">
          <Activity className="w-5 h-5 text-blue-500" />
          <h4 className="font-semibold text-slate-800 text-sm">작업 상태별 현황</h4>
        </div>

        <div className="grid grid-cols-2 gap-3 grow">
          {/* Completed */}
          <div className="p-3 bg-emerald-50/50 border border-emerald-100 rounded-lg flex items-center gap-2.5">
            <div className="p-2 bg-emerald-100 text-emerald-600 rounded-md shrink-0">
              <CheckCircle className="w-4 h-4" />
            </div>
            <div>
              <p className="text-[10px] text-slate-500 font-medium">완료</p>
              <h5 className="font-bold text-slate-800 text-base">
                {statusCounts.completed} <span className="text-xs font-normal text-slate-400">건</span>
              </h5>
            </div>
          </div>

          {/* Ongoing */}
          <div className="p-3 bg-blue-50/50 border border-blue-100 rounded-lg flex items-center gap-2.5">
            <div className="p-2 bg-blue-100 text-blue-600 rounded-md shrink-0">
              <CirclePlay className="w-4 h-4" />
            </div>
            <div>
              <p className="text-[10px] text-slate-500 font-medium">진행중</p>
              <h5 className="font-bold text-slate-800 text-base">
                {statusCounts.ongoing} <span className="text-xs font-normal text-slate-400">건</span>
              </h5>
            </div>
          </div>

          {/* Delayed */}
          <div className="p-3 bg-rose-50/50 border border-rose-100 rounded-lg flex items-center gap-2.5">
            <div className="p-2 bg-rose-100 text-rose-600 rounded-md shrink-0">
              <AlertCircle className="w-4 h-4" />
            </div>
            <div>
              <p className="text-[10px] text-slate-500 font-medium">지연</p>
              <h5 className="font-bold text-slate-800 text-base">
                {statusCounts.delayed} <span className="text-xs font-normal text-slate-400">건</span>
              </h5>
            </div>
          </div>

          {/* Pending */}
          <div className="p-3 bg-slate-50 border border-slate-100 rounded-lg flex items-center gap-2.5">
            <div className="p-2 bg-slate-200 text-slate-600 rounded-md shrink-0">
              <Hourglass className="w-4 h-4" />
            </div>
            <div>
              <p className="text-[10px] text-slate-500 font-medium">대기</p>
              <h5 className="font-bold text-slate-800 text-base">
                {statusCounts.pending} <span className="text-xs font-normal text-slate-400">건</span>
              </h5>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Category Progress Card */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm flex flex-col justify-between">
        <div className="flex items-center gap-2 mb-4">
          <Layers className="w-5 h-5 text-indigo-500" />
          <h4 className="font-semibold text-slate-800 text-sm">카테고리별 진행도</h4>
        </div>

        <div className="space-y-3 max-h-[160px] overflow-y-auto pr-1 grow">
          {Object.keys(categoryProgress).length === 0 ? (
            <p className="text-xs text-slate-400 text-center py-4">등록된 카테고리가 없습니다.</p>
          ) : (
            Object.entries(categoryProgress).map(([cat, rawInfo]) => {
              const info = rawInfo as { total: number; sum: number; average: number };
              // Custom color scheme based on category name
              let barColor = 'bg-indigo-600';
              if (cat === '기획') barColor = 'bg-violet-500';
              else if (cat === 'UI/UX') barColor = 'bg-pink-500';
              else if (cat === '디자인') barColor = 'bg-fuchsia-500';
              else if (cat === '퍼블리싱') barColor = 'bg-cyan-500';
              else if (cat === '프론트엔드') barColor = 'bg-sky-500';
              else if (cat === '백엔드') barColor = 'bg-blue-600';
              else if (cat === 'DB') barColor = 'bg-teal-500';
              else if (cat === '개발') barColor = 'bg-indigo-600';
              else if (cat === '테스트') barColor = 'bg-emerald-500';

              return (
                <div key={cat} className="space-y-1">
                  <div className="flex items-center justify-between text-xs font-medium">
                    <span className="text-slate-700">{cat} ({info.total}건)</span>
                    <span className="text-slate-900 font-semibold">{info.average}%</span>
                  </div>
                  <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                    <div
                      style={{ width: `${info.average}%` }}
                      className={`h-full rounded-full transition-all duration-500 ${barColor}`}
                    />
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
