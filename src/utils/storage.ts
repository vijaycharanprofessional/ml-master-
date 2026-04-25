// ============================================
// Project Save/Load to localStorage
// ============================================

export interface SavedProject {
  id: string;
  name: string;
  type: 'image' | 'audio' | 'pose' | 'text';
  classes: any[];
  createdAt: string;
  updatedAt: string;
}

const STORAGE_KEY = 'teachable-machine-projects';

export function saveProject(type: string, classes: any[]): void {
  try {
    const existing = loadProjects();
    const project: SavedProject = {
      id: `${type}-${Date.now()}`,
      name: `${type.charAt(0).toUpperCase() + type.slice(1)} Project`,
      type: type as any,
      classes: classes.map((c) => ({
        id: c.id,
        name: c.name,
        samples: c.samples,
      })),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    existing.push(project);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(existing.slice(-20))); // Keep last 20
  } catch (e) {
    console.error('Failed to save project:', e);
  }
}

export function loadProjects(): SavedProject[] {
  try {
    const data = localStorage.getItem(STORAGE_KEY);
    return data ? JSON.parse(data) : [];
  } catch (e) {
    return [];
  }
}

export function deleteProject(id: string): void {
  try {
    const existing = loadProjects();
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(existing.filter((p) => p.id !== id))
    );
  } catch (e) {
    console.error('Failed to delete project:', e);
  }
}

export function exportProjectJSON(type: string, classes: any[]): string {
  return JSON.stringify(
    {
      version: '1.0',
      type,
      classes: classes.map((c) => ({
        id: c.id,
        name: c.name,
        sampleCount: c.samples.length,
        samples: c.samples.slice(0, 5), // First 5 samples for preview
      })),
      exportedAt: new Date().toISOString(),
    },
    null,
    2
  );
}

export function downloadFile(content: string, filename: string, type: string = 'application/json') {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
