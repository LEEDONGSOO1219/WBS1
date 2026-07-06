import type { WBSTask } from '../types';

/**
 * Extracts spreadsheetId from various formats (raw ID, full URL)
 */
export function extractSpreadsheetId(input: string): string | null {
  if (!input) return null;
  const match = input.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (match && match[1]) {
    return match[1];
  }
  // If it doesn't match URL format, assume it's a raw ID if it matches alphanumeric/dash patterns
  if (/^[a-zA-Z0-9-_]{15,}$/.test(input.trim())) {
    return input.trim();
  }
  return null;
}

/**
 * Creates a brand new Google Sheet formatted with a WBS template
 */
export async function createWBSSheet(
  accessToken: string,
  title: string,
  tasks: WBSTask[]
): Promise<{ spreadsheetId: string; spreadsheetUrl: string }> {
  try {
    // 1. Create Spreadsheet
    const createRes = await fetch('https://sheets.googleapis.com/v4/spreadsheets', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        properties: {
          title: `Excel WBS - ${title || '새 프로젝트'}`,
        },
      }),
    });

    if (!createRes.ok) {
      const errData = await createRes.json().catch(() => ({}));
      throw new Error(errData.error?.message || '구글 시트를 생성하지 못했습니다.');
    }

    const sheetInfo = await createRes.json();
    const spreadsheetId = sheetInfo.spreadsheetId;
    const spreadsheetUrl = sheetInfo.spreadsheetUrl;

    // 2. Format and Populate the Sheet
    await saveWBSTasks(accessToken, spreadsheetId, tasks);

    return { spreadsheetId, spreadsheetUrl };
  } catch (error: any) {
    console.error('Create sheet error:', error);
    throw error;
  }
}

/**
 * Saves/Exports current WBS tasks to an existing Google Spreadsheet
 */
export async function saveWBSTasks(
  accessToken: string,
  spreadsheetId: string,
  tasks: WBSTask[]
): Promise<void> {
  try {
    const headers = ['ID', '레벨', '구분', '작업명', '담당자', '시작일', '종료일', '진행률(%)', '상태', '비고'];
    
    // Transform tasks to rows
    const rows = tasks.map(t => [
      t.id,
      t.level.toString(),
      t.category,
      t.name,
      t.assignee,
      t.startDate,
      t.endDate,
      t.progress.toString(),
      t.status,
      t.notes
    ]);

    const values = [headers, ...rows];

    // Clear any existing content first (to ensure we overwrite clean if number of rows decreases)
    await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Sheet1!A1:Z1000:clear`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
      }
    );

    // Write new values
    const updateRes = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Sheet1!A1?valueInputOption=USER_ENTERED`,
      {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          range: 'Sheet1!A1',
          majorDimension: 'ROWS',
          values: values,
        }),
      }
    );

    if (!updateRes.ok) {
      const errData = await updateRes.json().catch(() => ({}));
      throw new Error(errData.error?.message || '구글 시트에 데이터를 저장하지 못했습니다.');
    }

    // Apply basic formatting to headers (optional but adds a highly polished excel feel)
    // Make first row bold and give it a clean background color
    await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}:batchUpdate`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        requests: [
          {
            repeatCell: {
              range: {
                sheetId: 0,
                startRowIndex: 0,
                endRowIndex: 1,
                startColumnIndex: 0,
                endColumnIndex: 10,
              },
              cell: {
                userEnteredFormat: {
                  backgroundColor: {
                    red: 0.95,
                    green: 0.95,
                    blue: 0.95,
                  },
                  textFormat: {
                    bold: true,
                    fontSize: 10,
                  },
                  horizontalAlignment: 'CENTER',
                },
              },
              fields: 'userEnteredFormat(backgroundColor,textFormat,horizontalAlignment)',
            },
          },
          // Format gridlines
          {
            updateSheetProperties: {
              properties: {
                sheetId: 0,
                gridProperties: {
                  showGridLines: true,
                },
              },
              fields: 'gridProperties.showGridLines',
            },
          }
        ],
      }),
    }).catch(err => {
      // Non-blocking formatting fallback
      console.warn('Formatting failed, skipping:', err);
    });

  } catch (error: any) {
    console.error('Save tasks error:', error);
    throw error;
  }
}

/**
 * Loads WBS tasks from a Google Sheet
 */
export async function getWBSTasks(
  accessToken: string,
  spreadsheetId: string
): Promise<WBSTask[]> {
  try {
    const res = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Sheet1!A1:J1000`,
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      }
    );

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error?.message || '구글 시트를 가져오지 못했습니다. 스프레드시트 ID 또는 공유 설정을 확인해주세요.');
    }

    const data = await res.json();
    const rows = data.values as string[][] | undefined;

    if (!rows || rows.length <= 1) {
      return []; // Empty or only header row
    }

    // Parse headers to match index
    const headers = rows[0].map(h => h.trim());
    
    // We expect headers: ['ID', '레벨', '구분', '작업명', '담당자', '시작일', '종료일', '진행률(%)', '상태', '비고']
    // Let's locate column indices dynamically or fallback to standard ordering
    const getIndex = (name: string, defaultIdx: number) => {
      const idx = headers.findIndex(h => h.includes(name));
      return idx !== -1 ? idx : defaultIdx;
    };

    const idIdx = getIndex('ID', 0);
    const levelIdx = getIndex('레벨', 1);
    const categoryIdx = getIndex('구분', 2);
    const nameIdx = getIndex('작업명', 3);
    const assigneeIdx = getIndex('담당자', 4);
    const startDateIdx = getIndex('시작일', 5);
    const endDateIdx = getIndex('종료일', 6);
    const progressIdx = getIndex('진행률', 7);
    const statusIdx = getIndex('상태', 8);
    const notesIdx = getIndex('비고', 9);

    const loadedTasks: WBSTask[] = [];

    for (let i = 1; i < rows.length; i++) {
      const row = rows[i];
      if (!row || row.length === 0 || !row[nameIdx]) continue; // skip blank rows

      // Normalize status
      let rawStatus = row[statusIdx] || '대기';
      if (!['대기', '진행중', '완료', '지연'].includes(rawStatus)) {
        rawStatus = '대기';
      }

      loadedTasks.push({
        id: row[idIdx] || `${i}`,
        level: parseInt(row[levelIdx] || '0', 10) || 0,
        category: row[categoryIdx] || '',
        name: row[nameIdx] || '',
        assignee: row[assigneeIdx] || '',
        startDate: row[startDateIdx] || new Date().toISOString().split('T')[0],
        endDate: row[endDateIdx] || new Date().toISOString().split('T')[0],
        progress: Math.min(Math.max(parseInt(row[progressIdx] || '0', 10) || 0, 0), 100),
        status: rawStatus as '대기' | '진행중' | '완료' | '지연',
        notes: row[notesIdx] || ''
      });
    }

    return loadedTasks;
  } catch (error: any) {
    console.error('Get tasks error:', error);
    throw error;
  }
}
