import JSZip from 'jszip';
import { saveAs } from 'file-saver';

export interface ProjectData {
  version: string;
  type: 'image' | 'audio' | 'pose' | 'text';
  name: string;
  createdAt: string;
  classes: any[];
  model?: string;
}

export async function exportProjectToZip(project: ProjectData): Promise<void> {
  const zip = new JSZip();
  
  // Add project metadata
  zip.file('project.json', JSON.stringify({
    version: project.version,
    type: project.type,
    name: project.name,
    createdAt: project.createdAt,
    exportedAt: new Date().toISOString(),
  }, null, 2));

  // Add classes data
  zip.file('classes.json', JSON.stringify(project.classes, null, 2));

  // For image projects, add images to a folder
  if (project.type === 'image') {
    const imagesFolder = zip.folder('images');
    if (imagesFolder) {
      for (let i = 0; i < project.classes.length; i++) {
        const cls = project.classes[i];
        const classFolder = imagesFolder.folder(`class_${i}_${cls.name}`);
        if (classFolder) {
          for (let j = 0; j < cls.samples.length; j++) {
            const sample = cls.samples[j];
            if (sample.startsWith('data:')) {
              // Extract base64 data
              const base64Data = sample.split(',')[1];
              const mimeType = sample.match(/data:([^;]+)/)?.[1] || 'image/jpeg';
              const ext = mimeType.split('/')[1] || 'jpg';
              classFolder.file(`sample_${j}.${ext}`, base64Data, { base64: true });
            }
          }
        }
      }
    }
  }

  // For text projects, add a CSV
  if (project.type === 'text') {
    let csv = 'text,label\n';
    for (const cls of project.classes) {
      for (const sample of cls.samples) {
        const escaped = `"${String(sample).replace(/"/g, '""')}"`;
        csv += `${escaped},${cls.name}\n`;
      }
    }
    zip.file('data.csv', csv);
  }

  // Generate and download
  const blob = await zip.generateAsync({ type: 'blob' });
  saveAs(blob, `${project.name.replace(/\s+/g, '_')}.zip`);
}

export async function importProjectFromZip(file: File): Promise<ProjectData> {
  const zip = await JSZip.loadAsync(file);
  
  const projectJson = await zip.file('project.json')?.async('string');
  if (!projectJson) {
    throw new Error('Invalid project file: missing project.json');
  }
  
  const metadata = JSON.parse(projectJson);
  const classesJson = await zip.file('classes.json')?.async('string');
  const classes = classesJson ? JSON.parse(classesJson) : [];

  return {
    version: metadata.version || '1.0',
    type: metadata.type,
    name: metadata.name || 'Imported Project',
    createdAt: metadata.createdAt,
    classes,
  };
}
