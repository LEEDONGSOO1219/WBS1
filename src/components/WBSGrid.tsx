import React, { useId } from 'react';
import type { WBSTask } from '../types';
import { 
  Plus, 
  Trash2, 
  ArrowUp, 
  ArrowDown, 
  ChevronRight, 
  ChevronLeft, 
  RefreshCw,
  Sparkles,
  ClipboardList
} from 'lucide-react';

interface WBSGridProps {
  tasks: WBSTask[];
  setTasks: React.Dispatch<React.SetStateAction<WBSTask[]>>;
  onReset: () => void;
}

export default function WBSGrid({ tasks, setTasks, onReset }: WBSGridProps) {
  const selectId = useId();
  // Standard categories for dropdown
  const categories = ['기획', 'UI/UX', '디자인', '퍼블리싱', '프론트엔드', '백엔드', 'DB', '개발', '테스트', '배포', '마케팅', '기타'];

  // Handle cell edit
  const handleCellChange = (index: number, field: keyof WBSTask, value: any) => {
    setTasks(prev => {
      const updated = [...prev];
      let val = value;

      // Handle type conversions
      if (field === 'progress') {
        const num = parseInt(value, 10);
        val = isNaN(num) ? 0 : Math.min(Math.max(num, 0), 100);
      }

      updated[index] = {
        ...updated[index],
        [field]: val
      };

      // Smart automations:
      // 1. If progress becomes 100%, set status to '완료'
      if (field === 'progress' && val === 100) {
        updated[index].status = '완료';
      }
      // 2. If progress is between 1% and 99%, set status to '진행중'
      else if (field === 'progress' && val > 0 && val < 100 && updated[index].status === '대기') {
        updated[index].status = '진행중';
      }
      // 3. If progress becomes 0%, set status to '대기'
      else if (field === 'progress' && val === 0 && updated[index].status === '완료') {
        updated[index].status = '대기';
      }
      // 4. If status is updated to '완료', force progress to 100%
      else if (field === 'status' && val === '완료') {
        updated[index].progress = 100;
      }
      // 5. If status is updated to '대기', force progress to 0%
      else if (field === 'status' && val === '대기') {
        updated[index].progress = 0;
      }

      return updated;
    });
  };

  // Add a new row below the specified index
  const addRow = (index: number) => {
    setTasks(prev => {
      const newId = generateNextId(prev, index);
      const parentTask = prev[index];
      const level = parentTask ? parentTask.level : 0;
      const category = parentTask ? parentTask.category : '개발';

      const newTask: WBSTask = {
        id: newId,
        level,
        category,
        name: '',
        assignee: '',
        startDate: new Date().toISOString().split('T')[0],
        endDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        progress: 0,
        status: '대기',
        notes: ''
      };

      const copy = [...prev];
      copy.splice(index + 1, 0, newTask);
      return cleanAndReorderIds(copy);
    });
  };

  // Delete a row
  const deleteRow = (index: number) => {
    if (tasks.length <= 1) {
      alert('최소 1개 이상의 작업이 존재해야 합니다.');
      return;
    }
    const confirmed = window.confirm(`선택한 "${tasks[index].name || '미기입 작업'}" 행을 삭제하시겠습니까?`);
    if (!confirmed) return;

    setTasks(prev => {
      const copy = prev.filter((_, idx) => idx !== index);
      return cleanAndReorderIds(copy);
    });
  };

  // Move a row up
  const moveUp = (index: number) => {
    if (index === 0) return;
    setTasks(prev => {
      const copy = [...prev];
      const temp = copy[index];
      copy[index] = copy[index - 1];
      copy[index - 1] = temp;
      return cleanAndReorderIds(copy);
    });
  };

  // Move a row down
  const moveDown = (index: number) => {
    if (index === tasks.length - 1) return;
    setTasks(prev => {
      const copy = [...prev];
      const temp = copy[index];
      copy[index] = copy[index + 1];
      copy[index + 1] = temp;
      return cleanAndReorderIds(copy);
    });
  };

  // Increase indentation (level)
  const indentRow = (index: number) => {
    setTasks(prev => {
      const copy = [...prev];
      if (copy[index].level < 2) {
        copy[index].level += 1;
      }
      return cleanAndReorderIds(copy);
    });
  };

  // Decrease indentation (level)
  const outdentRow = (index: number) => {
    setTasks(prev => {
      const copy = [...prev];
      if (copy[index].level > 0) {
        copy[index].level -= 1;
      }
      return cleanAndReorderIds(copy);
    });
  };

  // Simple ID generator and clean reordering helper
  const generateNextId = (list: WBSTask[], currentIndex: number): string => {
    if (currentIndex < 0 || list.length === 0) return '1';
    const currentTask = list[currentIndex];
    return `${currentTask.id}.1`; // temporary placeholder, will be normalized
  };

  // Clean IDs based on levels and rows like hierarchical WBS index in excel
  const cleanAndReorderIds = (list: WBSTask[]): WBSTask[] => {
    const counts = [0, 0, 0]; // Counts for level 0, 1, 2
    let lastLevel0Id = '';
    let lastLevel1Id = '';

    return list.map(task => {
      const lvl = task.level;
      if (lvl === 0) {
        counts[0]++;
        counts[1] = 0; // reset sub-counts
        counts[2] = 0;
        const newId = `${counts[0]}`;
        lastLevel0Id = newId;
        return { ...task, id: newId };
      } else if (lvl === 1) {
        counts[1]++;
        counts[2] = 0; // reset sub-count
        const newId = `${lastLevel0Id || '1'}.${counts[1]}`;
        lastLevel1Id = newId;
        return { ...task, id: newId };
      } else {
        counts[2]++;
        const newId = `${lastLevel1Id || '1.1'}.${counts[2]}`;
        return { ...task, id: newId };
      }
    });
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden" id="wbs-grid-section">
      {/* Grid Header Controls */}
      <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="p-1.5 bg-blue-50 text-blue-600 rounded-lg">
            <ClipboardList className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-semibold text-slate-900 text-sm sm:text-base">WBS 개발 일정 등록 및 편집</h3>
            <p className="text-xs text-slate-500 mt-0.5">실제 엑셀처럼 자유롭게 행 추가/수정/레벨 조정을 통해 구조화된 개발 계획을 세웁니다.</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => addRow(tasks.length - 1)}
            className="inline-flex items-center gap-1 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            맨 아래 행 추가
          </button>
          <button
            onClick={onReset}
            className="inline-flex items-center gap-1 px-3 py-1.5 border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-medium rounded-lg transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            샘플 데이터 리셋
          </button>
        </div>
      </div>

      {/* Grid instructions */}
      <div className="px-5 py-2.5 bg-indigo-50/50 border-b border-slate-100 flex items-center justify-between text-xs text-indigo-800">
        <div className="flex items-center gap-1.5">
          <Sparkles className="w-4 h-4 text-indigo-500 animate-pulse shrink-0" />
          <span>팁: <b>레벨 조절 (◀ / ▶)</b> 버튼을 통해 부모-자식 관계를 설정하여 엑셀처럼 인덴트(들여쓰기)를 줄 수 있습니다.</span>
        </div>
      </div>

      {/* Grid Table Container */}
      <div className="overflow-x-auto" style={{ contentVisibility: 'auto' }}>
        <table className="w-full text-left border-collapse min-w-[1000px]">
          {/* Column indicator row (Excel feel) */}
          <thead className="bg-slate-100/80 text-[10px] text-slate-400 font-mono select-none border-b border-slate-200">
            <tr>
              <th className="w-12 text-center py-1 border-r border-slate-200"></th>
              <th className="w-16 text-center py-1 border-r border-slate-200">A</th>
              <th className="w-20 text-center py-1 border-r border-slate-200">B</th>
              <th className="w-32 text-center py-1 border-r border-slate-200">C</th>
              <th className="w-[280px] py-1 px-2 border-r border-slate-200">D</th>
              <th className="w-24 py-1 px-2 border-r border-slate-200">E</th>
              <th className="w-32 py-1 px-2 border-r border-slate-200">F</th>
              <th className="w-32 py-1 px-2 border-r border-slate-200">G</th>
              <th className="w-20 py-1 px-2 border-r border-slate-200">H</th>
              <th className="w-28 py-1 px-2 border-r border-slate-200">I</th>
              <th className="py-1 px-2">J</th>
            </tr>
          </thead>

          {/* Actual column header names */}
          <thead className="bg-slate-50 text-xs font-semibold text-slate-700 uppercase border-b border-slate-200 sticky top-0 z-10">
            <tr>
              <th className="w-12 text-center py-3 border-r border-slate-200">순번</th>
              <th className="w-16 text-center py-3 border-r border-slate-200">ID</th>
              <th className="w-20 text-center py-3 border-r border-slate-200">레벨 조절</th>
              <th className="w-32 py-3 px-3 border-r border-slate-200">구분 (카테고리)</th>
              <th className="w-[280px] py-3 px-3 border-r border-slate-200">작업명 (Task)</th>
              <th className="w-24 py-3 px-3 border-r border-slate-200">담당자</th>
              <th className="w-32 py-3 px-3 border-r border-slate-200">시작일</th>
              <th className="w-32 py-3 px-3 border-r border-slate-200">종료일</th>
              <th className="w-20 py-3 px-3 border-r border-slate-200 text-center">진행률</th>
              <th className="w-28 py-3 px-3 border-r border-slate-200 text-center">진행상태</th>
              <th className="py-3 px-3">비고 (Notes)</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-200 text-slate-800 text-xs">
            {tasks.map((task, index) => {
              // Get level indent spacing
              const indentClass = task.level === 0 
                ? 'font-bold text-slate-900 bg-slate-50/50' 
                : task.level === 1 
                  ? 'pl-6 text-slate-800' 
                  : 'pl-10 text-slate-600 italic';

              return (
                <tr 
                  key={index} 
                  className={`hover:bg-slate-50/70 transition-all group ${
                    task.level === 0 ? 'border-t-2 border-slate-200/80 bg-slate-50/20' : ''
                  }`}
                >
                  {/* Operations Column */}
                  <td className="w-12 text-center py-2.5 bg-slate-50/40 border-r border-slate-200 select-none">
                    <div className="flex flex-col items-center gap-1 opacity-20 group-hover:opacity-100 transition-opacity">
                      <div className="flex items-center gap-0.5">
                        <button
                          onClick={() => moveUp(index)}
                          disabled={index === 0}
                          title="위로 이동"
                          className="p-1 hover:bg-slate-200 rounded text-slate-500 disabled:opacity-20 cursor-pointer"
                        >
                          <ArrowUp className="w-3 h-3" />
                        </button>
                        <button
                          onClick={() => moveDown(index)}
                          disabled={index === tasks.length - 1}
                          title="아래로 이동"
                          className="p-1 hover:bg-slate-200 rounded text-slate-500 disabled:opacity-20 cursor-pointer"
                        >
                          <ArrowDown className="w-3 h-3" />
                        </button>
                      </div>
                      <div className="flex items-center gap-0.5">
                        <button
                          onClick={() => addRow(index)}
                          title="행 추가"
                          className="p-1 hover:bg-emerald-50 hover:text-emerald-600 rounded text-slate-500 cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                        <button
                          onClick={() => deleteRow(index)}
                          title="행 삭제"
                          className="p-1 hover:bg-rose-50 hover:text-rose-600 rounded text-slate-500 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </td>

                  {/* ID Column */}
                  <td className="w-16 text-center border-r border-slate-200 font-mono text-slate-500 py-2.5">
                    {task.id}
                  </td>

                  {/* Indentation Level Buttons */}
                  <td className="w-20 text-center border-r border-slate-200 py-2.5">
                    <div className="flex items-center justify-center gap-0.5">
                      <button
                        onClick={() => outdentRow(index)}
                        disabled={task.level === 0}
                        title="레벨 낮추기 (왼쪽 정렬)"
                        className="p-1.5 border border-slate-200 hover:bg-slate-100 rounded-md disabled:opacity-30 disabled:hover:bg-transparent cursor-pointer"
                      >
                        <ChevronLeft className="w-3.5 h-3.5 text-slate-600" />
                      </button>
                      <button
                        onClick={() => indentRow(index)}
                        disabled={task.level === 2}
                        title="레벨 높이기 (들여쓰기)"
                        className="p-1.5 border border-slate-200 hover:bg-slate-100 rounded-md disabled:opacity-30 disabled:hover:bg-transparent cursor-pointer"
                      >
                        <ChevronRight className="w-3.5 h-3.5 text-slate-600" />
                      </button>
                    </div>
                  </td>

                  {/* Category Column */}
                  <td className="w-32 border-r border-slate-200 py-2.5 px-1.5">
                    <select
                      id={`${selectId}-category-${index}`}
                      value={categories.includes(task.category) ? task.category : '기타'}
                      onChange={(e) => handleCellChange(index, 'category', e.target.value)}
                      className="w-full bg-transparent focus:bg-white border-0 focus:ring-2 focus:ring-blue-500 py-1.5 px-2 rounded transition-colors text-slate-800"
                    >
                      {categories.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </td>

                  {/* Task Name Column */}
                  <td className={`w-[280px] border-r border-slate-200 py-2.5 px-2 ${indentClass}`}>
                    <div className="flex items-center gap-1.5 w-full">
                      {task.level > 0 && (
                        <span className="text-slate-300 font-mono select-none">
                          {task.level === 1 ? '├─' : '└──'}
                        </span>
                      )}
                      <input
                        type="text"
                        value={task.name}
                        onChange={(e) => handleCellChange(index, 'name', e.target.value)}
                        placeholder={task.level === 0 ? '대분류 작업명 입력' : '작업명 입력'}
                        className="w-full bg-transparent focus:bg-white border-0 focus:ring-2 focus:ring-blue-500 py-1.5 px-2 rounded text-xs transition-colors font-medium text-slate-800"
                      />
                    </div>
                  </td>

                  {/* Assignee Column */}
                  <td className="w-24 border-r border-slate-200 py-2.5 px-1.5">
                    <input
                      type="text"
                      value={task.assignee}
                      onChange={(e) => handleCellChange(index, 'assignee', e.target.value)}
                      placeholder="담당자명"
                      className="w-full bg-transparent focus:bg-white border-0 focus:ring-2 focus:ring-blue-500 py-1.5 px-2 rounded text-center transition-colors text-slate-800"
                    />
                  </td>

                  {/* Start Date Column */}
                  <td className="w-32 border-r border-slate-200 py-2.5 px-1.5">
                    <input
                      type="date"
                      value={task.startDate}
                      onChange={(e) => handleCellChange(index, 'startDate', e.target.value)}
                      className="w-full bg-transparent focus:bg-white border border-transparent focus:border-slate-300 focus:ring-2 focus:ring-blue-500 py-1 px-1.5 rounded text-center font-mono text-slate-700 text-xs"
                    />
                  </td>

                  {/* End Date Column */}
                  <td className="w-32 border-r border-slate-200 py-2.5 px-1.5">
                    <input
                      type="date"
                      value={task.endDate}
                      onChange={(e) => handleCellChange(index, 'endDate', e.target.value)}
                      className="w-full bg-transparent focus:bg-white border border-transparent focus:border-slate-300 focus:ring-2 focus:ring-blue-500 py-1 px-1.5 rounded text-center font-mono text-slate-700 text-xs"
                    />
                  </td>

                  {/* Progress Column */}
                  <td className="w-20 border-r border-slate-200 py-2.5 px-1.5 text-center">
                    <div className="flex items-center justify-center gap-1">
                      <input
                        type="number"
                        min="0"
                        max="100"
                        value={task.progress}
                        onChange={(e) => handleCellChange(index, 'progress', e.target.value)}
                        className="w-12 bg-transparent focus:bg-white border-0 focus:ring-2 focus:ring-blue-500 py-1 text-center font-bold font-mono text-slate-800 rounded transition-colors"
                      />
                      <span className="text-slate-400 font-mono">%</span>
                    </div>
                  </td>

                  {/* Status Column */}
                  <td className="w-28 border-r border-slate-200 py-2.5 px-1.5 text-center select-none">
                    <select
                      id={`${selectId}-status-${index}`}
                      value={task.status}
                      onChange={(e) => handleCellChange(index, 'status', e.target.value)}
                      className={`w-full py-1 px-2 rounded-lg font-bold text-center border-0 focus:ring-2 focus:ring-blue-500 text-[11px] ${
                        task.status === '완료' 
                          ? 'bg-emerald-100 text-emerald-800' 
                          : task.status === '진행중' 
                            ? 'bg-blue-100 text-blue-800' 
                            : task.status === '지연' 
                              ? 'bg-rose-100 text-rose-800' 
                              : 'bg-slate-100 text-slate-800'
                      }`}
                    >
                      <option value="대기">대기 ⚪</option>
                      <option value="진행중">진행중 🔵</option>
                      <option value="완료">완료 🟢</option>
                      <option value="지연">지연 🔴</option>
                    </select>
                  </td>

                  {/* Notes Column */}
                  <td className="py-2.5 px-2">
                    <input
                      type="text"
                      value={task.notes}
                      onChange={(e) => handleCellChange(index, 'notes', e.target.value)}
                      placeholder="비고 입력..."
                      className="w-full bg-transparent focus:bg-white border-0 focus:ring-2 focus:ring-blue-500 py-1.5 px-2 rounded text-xs transition-colors text-slate-600"
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
