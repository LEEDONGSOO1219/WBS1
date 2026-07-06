export interface WBSTask {
  id: string;          // e.g., "1", "1.1", "1.1.1", "2"
  level: number;       // Depth level (0 = Main Task, 1 = Sub Task, 2 = Detail Task)
  category: string;    // 구분 (기획, 디자인, 개발, 퍼블리싱, 테스트 등)
  name: string;        // 작업명
  assignee: string;    // 담당자
  startDate: string;   // 시작일 (YYYY-MM-DD)
  endDate: string;     // 종료일 (YYYY-MM-DD)
  progress: number;    // 진행률 (0 - 100)
  status: '대기' | '진행중' | '완료' | '지연'; // 상태
  notes: string;       // 비고
}

export interface ProjectStats {
  totalProgress: number;     // 전체 가중평균 또는 산술평균 진행률
  totalTasks: number;        // 전체 작업 수
  statusCounts: {
    pending: number;         // 대기
    ongoing: number;         // 진행중
    completed: number;       // 완료
    delayed: number;         // 지연
  };
  categoryProgress: {        // 구분별 평균 진행률
    [category: string]: {
      total: number;
      sum: number;
      average: number;
    }
  };
}
