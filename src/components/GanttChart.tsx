import { useState, useMemo } from 'react';
import type { WBSTask } from '../types';
import { Calendar, ChevronLeft, ChevronRight, Info } from 'lucide-react';

interface GanttChartProps {
  tasks: WBSTask[];
}

export default function GanttChart({ tasks }: GanttChartProps) {
  const [scale, setScale] = useState<'days' | 'weeks'>('days');
  const [scrollOffset, setScrollOffset] = useState(0);

  // Parse dates and find date range of the project
  const projectDateRange = useMemo(() => {
    if (tasks.length === 0) {
      return {
        minDate: new Date(),
        maxDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
        totalDays: 14
      };
    }

    let min = new Date('2099-12-31');
    let max = new Date('1970-01-01');
    let hasValidDate = false;

    tasks.forEach(t => {
      if (t.startDate && t.endDate) {
        const start = new Date(t.startDate);
        const end = new Date(t.endDate);
        if (!isNaN(start.getTime()) && !isNaN(end.getTime())) {
          if (start < min) min = start;
          if (end > max) max = end;
          hasValidDate = true;
        }
      }
    });

    if (!hasValidDate) {
      min = new Date();
      max = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
    } else {
      // Add padding of 2 days before and 5 days after for visual comfort
      min = new Date(min.getTime() - 2 * 24 * 60 * 60 * 1000);
      max = new Date(max.getTime() + 7 * 24 * 60 * 60 * 1000);
    }

    const totalDays = Math.ceil((max.getTime() - min.getTime()) / (1000 * 60 * 60 * 24)) + 1;

    return {
      minDate: min,
      maxDate: max,
      totalDays
    };
  }, [tasks]);

  const { minDate, totalDays } = projectDateRange;

  // Generate date columns
  const timelineDates = useMemo(() => {
    const dates: Date[] = [];
    for (let i = 0; i < totalDays; i++) {
      const d = new Date(minDate.getTime() + i * 24 * 60 * 60 * 1000);
      dates.push(d);
    }
    return dates;
  }, [minDate, totalDays]);

  // Group dates by month for month headers
  const monthGroups = useMemo(() => {
    const groups: { monthStr: string; span: number }[] = [];
    let currentMonth = '';
    let count = 0;

    timelineDates.forEach((date, idx) => {
      const monthStr = `${date.getFullYear()}년 ${date.getMonth() + 1}월`;
      if (idx === 0) {
        currentMonth = monthStr;
        count = 1;
      } else if (monthStr === currentMonth) {
        count++;
      } else {
        groups.push({ monthStr: currentMonth, span: count });
        currentMonth = monthStr;
        count = 1;
      }

      if (idx === timelineDates.length - 1) {
        groups.push({ monthStr: currentMonth, span: count });
      }
    });

    return groups;
  }, [timelineDates]);

  // Format today's date
  const todayStr = '2026-07-05'; // Anchor to current context time
  const todayDate = new Date(todayStr);

  const todayIndex = useMemo(() => {
    const diffTime = todayDate.getTime() - minDate.getTime();
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
    return diffDays >= 0 && diffDays < totalDays ? diffDays : -1;
  }, [minDate, totalDays, todayDate]);

  // Helper to get status colors for Gantt bars
  const getStatusColors = (status: WBSTask['status']) => {
    switch (status) {
      case '완료':
        return {
          bg: 'bg-emerald-100 hover:bg-emerald-200 border-emerald-300',
          progress: 'bg-emerald-500',
          text: 'text-emerald-700',
          badge: 'bg-emerald-500 text-white'
        };
      case '진행중':
        return {
          bg: 'bg-blue-100 hover:bg-blue-200 border-blue-300',
          progress: 'bg-blue-500',
          text: 'text-blue-700',
          badge: 'bg-blue-500 text-white'
        };
      case '지연':
        return {
          bg: 'bg-rose-100 hover:bg-rose-200 border-rose-300',
          progress: 'bg-rose-500',
          text: 'text-rose-700',
          badge: 'bg-rose-500 text-white'
        };
      case '대기':
      default:
        return {
          bg: 'bg-slate-100 hover:bg-slate-200 border-slate-300',
          progress: 'bg-slate-400',
          text: 'text-slate-600',
          badge: 'bg-slate-400 text-white'
        };
    }
  };

  const getDayName = (dayIdx: number) => {
    const names = ['일', '월', '화', '수', '목', '금', '토'];
    return names[dayIdx];
  };

  const getDayColor = (date: Date) => {
    const day = date.getDay();
    if (day === 0) return 'text-rose-500 bg-rose-50/50'; // Sunday
    if (day === 6) return 'text-blue-500 bg-blue-50/50'; // Saturday
    return 'text-slate-700';
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden" id="gantt-chart-section">
      {/* Gantt Header */}
      <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="p-1.5 bg-indigo-50 text-indigo-600 rounded-lg">
            <Calendar className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-semibold text-slate-900 text-sm sm:text-base">WBS 개발 간트 차트</h3>
            <p className="text-xs text-slate-500 mt-0.5">전체 개발 일정과 현재 진행도를 시각적으로 보여줍니다.</p>
          </div>
        </div>

        {/* Timeline Control */}
        <div className="flex items-center gap-2 self-end sm:self-auto">
          <div className="bg-slate-100 p-0.5 rounded-lg border border-slate-200 flex text-xs">
            <button
              onClick={() => setScale('days')}
              className={`px-3 py-1.5 rounded-md font-medium transition-all ${
                scale === 'days'
                  ? 'bg-white text-slate-800 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              일간 보기
            </button>
            <button
              onClick={() => setScale('weeks')}
              className={`px-3 py-1.5 rounded-md font-medium transition-all ${
                scale === 'weeks'
                  ? 'bg-white text-slate-800 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              주간 보기
            </button>
          </div>
        </div>
      </div>

      <div className="p-4 bg-amber-50/60 border-b border-slate-100 flex items-start gap-2 text-xs text-amber-800">
        <Info className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
        <div>
          <span className="font-semibold">오늘 날짜 기준일:</span> 2026년 07월 05일 (빨간색 점선으로 타임라인 상에 표시됩니다. 일정이 밀리지 않도록 관리하세요!)
        </div>
      </div>

      {/* Gantt Area */}
      <div className="overflow-x-auto select-none relative max-h-[500px]" style={{ contentVisibility: 'auto' }}>
        <div className="min-w-[800px] flex flex-col relative">
          
          {/* Header Row: Month & Days */}
          <div className="flex border-b border-slate-200 bg-slate-50/80 sticky top-0 z-20">
            {/* Left side spacer (matches task list column in grid) */}
            <div className="w-[220px] shrink-0 p-3 text-xs font-semibold text-slate-600 border-r border-slate-200 flex items-center justify-center bg-slate-100/70">
              작업명
            </div>

            {/* Right side Calendar Header */}
            <div className="grow flex flex-col overflow-hidden">
              {/* Months Row */}
              <div className="flex border-b border-slate-100 text-xs text-slate-500 font-semibold bg-slate-50">
                {scale === 'days' ? (
                  monthGroups.map((g, i) => (
                    <div
                      key={i}
                      style={{ width: `${(g.span / totalDays) * 100}%` }}
                      className="p-1.5 text-center truncate border-r border-slate-100 shrink-0"
                    >
                      {g.monthStr}
                    </div>
                  ))
                ) : (
                  <div className="w-full p-1.5 text-center">전체 프로젝트 개발 타임라인</div>
                )}
              </div>

              {/* Days/Weeks Sub Row */}
              <div className="flex text-[10px] font-medium text-slate-400">
                {scale === 'days' ? (
                  timelineDates.map((date, idx) => {
                    const isToday = idx === todayIndex;
                    return (
                      <div
                        key={idx}
                        style={{ width: `${100 / totalDays}%` }}
                        className={`py-1 text-center border-r border-slate-100 shrink-0 flex flex-col items-center justify-center min-w-[28px] ${getDayColor(
                          date
                        )} ${isToday ? 'bg-rose-50 font-bold text-rose-600' : ''}`}
                      >
                        <span>{date.getDate()}</span>
                        <span className="text-[8px] opacity-70">{getDayName(date.getDay())}</span>
                      </div>
                    );
                  })
                ) : (
                  // Weekly blocks
                  Array.from({ length: Math.ceil(totalDays / 7) }).map((_, idx) => {
                    const startD = new Date(minDate.getTime() + idx * 7 * 24 * 60 * 60 * 1000);
                    return (
                      <div
                        key={idx}
                        style={{ width: `${(Math.min(7, totalDays - idx * 7) / totalDays) * 100}%` }}
                        className="py-1.5 text-center border-r border-slate-100 shrink-0 truncate text-[10px] text-slate-500"
                      >
                        {startD.getMonth() + 1}/{startD.getDate()}~
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          {/* Today vertical line overlay */}
          {scale === 'days' && todayIndex !== -1 && (
            <div
              style={{
                left: `calc(220px + ${((todayIndex + 0.5) / totalDays) * 100}% - 1px)`,
              }}
              className="absolute top-0 bottom-0 w-[2px] bg-rose-400 border-l border-rose-400/50 border-dashed z-10 pointer-events-none"
            >
              <div className="bg-rose-500 text-white font-semibold text-[8px] px-1 py-0.5 rounded shadow-sm absolute -top-1 left-1/2 -translate-x-1/2 translate-y-3 z-30 whitespace-nowrap">
                오늘
              </div>
            </div>
          )}

          {/* Gantt Rows */}
          <div className="divide-y divide-slate-100">
            {tasks.map((task, taskIdx) => {
              // Calculate positioning
              const startDateTime = new Date(task.startDate).getTime();
              const endDateTime = new Date(task.endDate).getTime();
              const minDateTime = minDate.getTime();

              let leftPercent = 0;
              let widthPercent = 100;
              let isVisible = false;

              if (!isNaN(startDateTime) && !isNaN(endDateTime)) {
                const totalDuration = endDateTime - startDateTime + 24 * 60 * 60 * 1000;
                const offsetDuration = startDateTime - minDateTime;
                const projectTotalDuration = totalDays * 24 * 60 * 60 * 1000;

                leftPercent = (offsetDuration / projectTotalDuration) * 100;
                widthPercent = (totalDuration / projectTotalDuration) * 100;

                // Clamp values
                if (leftPercent < 0) {
                  widthPercent += leftPercent;
                  leftPercent = 0;
                }
                widthPercent = Math.min(widthPercent, 100 - leftPercent);
                if (widthPercent > 0) isVisible = true;
              }

              const colors = getStatusColors(task.status);

              return (
                <div key={task.id || taskIdx} className="flex hover:bg-slate-50/50 items-center transition-colors">
                  {/* Task label */}
                  <div className="w-[220px] shrink-0 p-2.5 border-r border-slate-100 flex items-center justify-between text-xs overflow-hidden">
                    <div
                      className="truncate font-medium text-slate-800"
                      style={{ paddingLeft: `${task.level * 16}px` }}
                      title={task.name}
                    >
                      {task.level > 0 && <span className="text-slate-300 mr-1">└</span>}
                      {task.name || '미기입 작업'}
                    </div>
                    <span className="text-[10px] text-slate-400 font-mono shrink-0 ml-1">
                      {task.assignee || '미정'}
                    </span>
                  </div>

                  {/* Visual Bar Area */}
                  <div className="grow p-2.5 relative flex items-center h-[42px] overflow-hidden">
                    {/* Grid line placeholders */}
                    <div className="absolute inset-0 flex pointer-events-none">
                      {scale === 'days' ? (
                        timelineDates.map((_, idx) => (
                          <div
                            key={idx}
                            style={{ width: `${100 / totalDays}%` }}
                            className="h-full border-r border-slate-100/60 shrink-0"
                          />
                        ))
                      ) : (
                        Array.from({ length: Math.ceil(totalDays / 7) }).map((_, idx) => (
                          <div
                            key={idx}
                            style={{ width: `${(Math.min(7, totalDays - idx * 7) / totalDays) * 100}%` }}
                            className="h-full border-r border-slate-100/60 shrink-0"
                          />
                        ))
                      )}
                    </div>

                    {/* Gantt Bar */}
                    {isVisible ? (
                      <div
                        style={{
                          left: `${leftPercent}%`,
                          width: `${widthPercent}%`,
                        }}
                        className={`absolute h-7 rounded-md border text-[10px] flex flex-col justify-center px-2 cursor-pointer shadow-xs transition-all ${colors.bg}`}
                        title={`${task.name} (${task.startDate} ~ ${task.endDate}, 진행률 ${task.progress}%, 담당: ${task.assignee})`}
                      >
                        {/* Completed portion overlay */}
                        <div
                          style={{ width: `${task.progress}%` }}
                          className={`absolute inset-y-0 left-0 rounded-l-md opacity-30 ${colors.progress}`}
                        />
                        
                        {/* Label on top of bar */}
                        <div className="relative z-10 flex items-center justify-between truncate font-semibold w-full">
                          <span className={`truncate text-[9px] ${colors.text}`}>{task.name}</span>
                          <span className={`font-mono text-[9px] ml-1 shrink-0 ${colors.text}`}>{task.progress}%</span>
                        </div>
                      </div>
                    ) : (
                      <span className="text-[10px] text-slate-400 italic">일정 기간 지정 필요</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Legend */}
      <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
        <div className="flex flex-wrap items-center gap-4">
          <span className="font-semibold text-slate-700">진행 상태 범례:</span>
          <div className="flex items-center gap-1.5">
            <span className="w-3.5 h-3.5 rounded bg-emerald-100 border border-emerald-300 block" />
            <span>완료</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3.5 h-3.5 rounded bg-blue-100 border border-blue-300 block" />
            <span>진행중</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3.5 h-3.5 rounded bg-rose-100 border border-rose-300 block" />
            <span>지연</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3.5 h-3.5 rounded bg-slate-100 border border-slate-200 block" />
            <span>대기</span>
          </div>
        </div>
        <div className="text-[10px] text-slate-400">
          * 바(Bar) 내부의 진한 영역은 진행률을 나타냅니다.
        </div>
      </div>
    </div>
  );
}
